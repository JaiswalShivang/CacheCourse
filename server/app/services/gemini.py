import asyncio
import io
import json
import re
import logging
from typing import List, Optional

from google import genai
from google.genai import types as genai_types
from app.config import get_settings

logger = logging.getLogger(__name__)

STRUCTURE_PROMPT = (
    "Analyze the entire document and extract its complete hierarchical structure. "
    "Return strictly a JSON array with no markdown fences, no explanation — only raw JSON. "
    "Each element must follow this exact schema: "
    '{"id": "unique_string", "title": "string", "level": integer_1_to_3, '
    '"page_start": integer, "page_end": integer, "is_exam_relevant": boolean, "children": []}. '
    "Level 1 = Chapter, Level 2 = Subtopic, Level 3 = Leaf/Section. "
    "Mark is_exam_relevant true for any section containing definitions, formulas, theorems, or core concepts. "
    "Nest children inside their parents. Do not omit any section. Return only the JSON array."
)


def _validate_page_range(
    node: dict,
    total_pages: Optional[int] = None,
) -> dict:
    """
    Validates and clamps the page_start / page_end fields of a single node.

    Rules:
      - Both values must be positive integers.
      - page_start must be <= page_end.
      - If total_pages is known, values are clamped to [1, total_pages].
      - Degenerate ranges (start > end, or both zero) are flagged and corrected
        rather than silently passed through.
    """
    try:
        ps = int(node.get("page_start", 1))
        pe = int(node.get("page_end", 1))
    except (TypeError, ValueError):
        logger.warning(
            "Node '%s' has non-integer page range (%s, %s) — resetting to (1, 1).",
            node.get("id", "?"),
            node.get("page_start"),
            node.get("page_end"),
        )
        ps, pe = 1, 1

    # Ensure positive
    ps = max(ps, 1)
    pe = max(pe, 1)

    # Clamp to document length when known
    if total_pages and total_pages > 0:
        ps = min(ps, total_pages)
        pe = min(pe, total_pages)

    # Fix inverted range
    if ps > pe:
        logger.warning(
            "Node '%s' has inverted page range (%d > %d) — swapping.",
            node.get("id", "?"),
            ps,
            pe,
        )
        ps, pe = pe, ps

    node["page_start"] = ps
    node["page_end"] = pe
    return node


def _ensure_unique_ids(
    nodes: List[dict],
    seen: Optional[set] = None,
    prefix: str = "",
    total_pages: Optional[int] = None,
) -> List[dict]:
    """
    Walk the tree recursively to:
      1. Guarantee unique node IDs.
      2. Set default cache_status and summary fields.
      3. Validate / clamp page ranges.
    """
    if seen is None:
        seen = set()
    result = []
    for i, node in enumerate(nodes):
        candidate = node.get("id") or f"{prefix}{i}"
        if candidate in seen:
            candidate = f"{candidate}_{prefix}{i}"
        seen.add(candidate)
        node["id"] = candidate
        node.setdefault("cache_status", "cold")
        node.setdefault("summary", None)
        node = _validate_page_range(node, total_pages=total_pages)
        children = node.get("children", [])
        node["children"] = _ensure_unique_ids(
            children,
            seen,
            prefix=f"{candidate}_",
            total_pages=total_pages,
        )
        result.append(node)
    return result


def _strip_json_fences(raw: str) -> str:
    """Remove leading/trailing markdown code fences from an LLM response."""
    raw = raw.strip()
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)
    return raw.strip()


async def extract_structure_from_pdf(
    pdf_bytes: bytes,
    filename: str,
    total_pages: Optional[int] = None,
) -> List[dict]:
    """
    Send the PDF to Gemini and parse the hierarchical structure JSON.

    All calls to the blocking google-genai SDK are wrapped in asyncio.to_thread
    so the FastAPI event loop is never blocked — even on large PDFs.

    Page ranges are validated and clamped after parsing.
    """
    settings = get_settings()
    client = genai.Client(api_key=settings.gemini_api_key)

    pdf_buffer = io.BytesIO(pdf_bytes)
    pdf_buffer.name = filename

    # ── 1. Upload the file (blocking I/O → thread pool) ──────────────────────
    logger.info("Uploading '%s' (%d bytes) to Gemini Files API…", filename, len(pdf_bytes))
    uploaded_file = await asyncio.to_thread(
        client.files.upload,
        file=pdf_buffer,
        config=genai_types.UploadFileConfig(
            mime_type="application/pdf",
            display_name=filename,
        ),
    )
    logger.info("Upload complete — file URI: %s", uploaded_file.uri)

    # ── 2. Request structure extraction (blocking LLM call → thread pool) ────
    response = await asyncio.to_thread(
        client.models.generate_content,
        model="gemini-2.5-flash",
        contents=[
            genai_types.Part(
                file_data=genai_types.FileData(
                    file_uri=uploaded_file.uri,
                    mime_type="application/pdf",
                )
            ),
            genai_types.Part(text=STRUCTURE_PROMPT),
        ],
    )

    raw = _strip_json_fences(response.text)

    # ── 3. Parse JSON ─────────────────────────────────────────────────────────
    try:
        tree = json.loads(raw)
    except json.JSONDecodeError as exc:
        logger.error(
            "Gemini returned non-JSON for '%s'. First 300 chars: %s … error: %s",
            filename,
            raw[:300],
            exc,
        )
        raise ValueError(f"Gemini response is not valid JSON: {exc}") from exc

    if not isinstance(tree, list):
        raise ValueError("Gemini response root must be a JSON array")

    if len(tree) == 0:
        raise ValueError("Gemini returned an empty structure array — cannot proceed")

    # ── 4. Validate/clamp page ranges and enforce unique IDs ──────────────────
    # We don't know the total page count from the Gemini response if not provided,
    # so we derive a reasonable upper bound from the maximum page_end value.
    if total_pages is None:
        def _max_page(nodes: List[dict]) -> int:
            m = 0
            for n in nodes:
                m = max(m, int(n.get("page_end", 0) or 0))
                if n.get("children"):
                    m = max(m, _max_page(n["children"]))
            return m
        observed_max = _max_page(tree)
        total_pages = observed_max if observed_max > 0 else None

    tree = _ensure_unique_ids(tree, total_pages=total_pages)
    logger.info(
        "Structure extracted for '%s': %d top-level nodes, actual max page %s.",
        filename,
        len(tree),
        total_pages,
    )
    return tree
