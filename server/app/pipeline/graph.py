"""
CacheCourse — LangGraph pipeline (vectorless RAG variant).

Retrieval is structural, not semantic:
  - Gemini already indexed page_start / page_end for every node.
  - The summariser node sends that exact page range as grounded context
    to the Groq LLM — no embedding, no top-k, no similarity search.
  - MongoDB stores the generated summary alongside the node so subsequent
    requests for the same section are a pure cache hit with no LLM call.
"""

import asyncio
import json
import re
import logging
from typing import TypedDict, List, Optional, Any

from langgraph.graph import StateGraph, END
from langgraph.types import RetryPolicy
from langchain_groq import ChatGroq
from langchain_core.messages import HumanMessage
from google import genai

from app.database import get_documents_collection
from app.config import get_settings
from bson import ObjectId

logger = logging.getLogger(__name__)


# ── State schema ─────────────────────────────────────────────────────────────

class PipelineState(TypedDict):
    document_id: str
    nodes_queue: List[dict]
    processed_count: int
    total_count: int
    error: Optional[str]


# ── Tree helpers ──────────────────────────────────────────────────────────────

def _flatten_tree(nodes: List[dict]) -> List[dict]:
    """Return all leaf nodes (no children) that are exam-relevant."""
    leaves: List[dict] = []
    for node in nodes:
        children = node.get("children", [])
        if not children and node.get("is_exam_relevant", False):
            leaves.append(node)
        elif children:
            leaves.extend(_flatten_tree(children))
    return leaves


def _update_node_in_tree(tree: List[dict], node_id: str, update: dict) -> List[dict]:
    """Apply *update* dict to the node whose id == node_id (depth-first)."""
    for node in tree:
        if node.get("id") == node_id:
            node.update(update)
            return tree
        if node.get("children"):
            node["children"] = _update_node_in_tree(node["children"], node_id, update)
    return tree


def _find_summary_in_tree(nodes: List[dict], title: str, level: int) -> Optional[dict]:
    """Walk a tree looking for a hit-status node with the given title + level."""
    for node in nodes:
        if (
            node.get("title") == title
            and node.get("level") == level
            and node.get("cache_status") == "hit"
            and node.get("summary")
        ):
            return node["summary"]
        children = node.get("children", [])
        if children:
            res = _find_summary_in_tree(children, title, level)
            if res:
                return res
    return None


# ── Global cache check ────────────────────────────────────────────────────────

async def find_cached_summary(title: str, level: int) -> Optional[dict]:
    """
    Cross-document cache check: if another document already has a hit-status
    summary for the same section title + level, return it rather than calling
    the LLM again.
    """
    collection = get_documents_collection()
    query = {
        "$or": [
            {
                "tree_data": {
                    "$elemMatch": {
                        "title": title,
                        "level": level,
                        "cache_status": "hit",
                        "summary": {"$ne": None},
                    }
                }
            },
            {
                "tree_data.children": {
                    "$elemMatch": {
                        "title": title,
                        "level": level,
                        "cache_status": "hit",
                        "summary": {"$ne": None},
                    }
                }
            },
            {
                "tree_data.children.children": {
                    "$elemMatch": {
                        "title": title,
                        "level": level,
                        "cache_status": "hit",
                        "summary": {"$ne": None},
                    }
                }
            },
        ]
    }
    try:
        async for doc in collection.find(query, {"tree_data": 1}):
            summary = _find_summary_in_tree(doc.get("tree_data", []), title, level)
            if summary:
                return summary
    except Exception as exc:
        logger.warning("Global cache check failed for '%s': %s", title, exc)
    return None


# ── Vectorless page-range validation ─────────────────────────────────────────

def _validate_node_range(node: dict) -> tuple[int, int, bool]:
    """
    Returns (page_start, page_end, is_valid).
    A range is valid when page_start > 0, page_end >= page_start.
    Logs a warning (rather than silently dropping) for degenerate ranges.
    """
    ps = node.get("page_start", 0)
    pe = node.get("page_end", 0)
    try:
        ps, pe = int(ps), int(pe)
    except (TypeError, ValueError):
        logger.warning(
            "Node '%s' ('%s') has non-integer page range (%s, %s).",
            node.get("id"), node.get("title"), ps, pe,
        )
        return 0, 0, False

    if ps <= 0 or pe <= 0 or ps > pe:
        logger.warning(
            "Node '%s' ('%s') has degenerate page range (%d, %d) — "
            "will generate summary from title context only.",
            node.get("id"), node.get("title"), ps, pe,
        )
        return ps, pe, False

    return ps, pe, True


# ── LLM gateway (Groq primary, Gemini fallback) ───────────────────────────────

def _build_summary_prompt(
    node: dict,
    ps: int,
    pe: int,
    range_valid: bool,
    sliced_text: str,
) -> str:
    """
    Build the exam-prep prompt for the Groq (or Gemini fallback) call.

    This is the vectorless retrieval mechanism: the node's page_start / page_end
    (identified once by Gemini during structure extraction) are used to slice the
    exact page range from the textbook, and that sliced page content is sent
    directly as grounded context to the model.
    """
    if range_valid and sliced_text:
        location_line = (
            f"This section spans pages {ps}–{pe} of the source document.\n\n"
            f"--- START SOURCE TEXT FOR PAGES {ps}-{pe} ---\n"
            f"{sliced_text}\n"
            f"--- END SOURCE TEXT ---"
        )
    elif range_valid:
        location_line = (
            f"This section spans pages {ps}–{pe} of the source document, but the page content could not be retrieved.\n"
            f"Generate the summary from the section title '{node['title']}'."
        )
    else:
        location_line = (
            "The page range for this section could not be determined from the "
            "document structure. Generate the summary from the section title and "
            "its hierarchical context alone."
        )

    return f"""You are a warm, highly encouraging, and empathetic expert academic summarizer preparing a student for a rigorous final exam on this material. Your goal is to make the student feel extremely supported, comforted, and confident while providing deep academic value.

Section title: {node['title']}
Hierarchy level: {node['level']} (1=Chapter, 2=Subtopic, 3=Leaf/Section)
Exam relevant: {node.get('is_exam_relevant', True)}

[SOURCE CONTEXT]
{location_line}

Based strictly on the source context provided above, generate an extremely comprehensive, in-depth academic summary and study guide. Ensure your tone is highly supportive, warm, reassuring, and comforting (e.g., using terms of encouragement to alleviate exam stress).

Return a single valid JSON object with exactly this schema (no markdown fences or formatting other than raw JSON):
{{
  "core_concept": "Start with a brief, highly warm, positive, and encouraging message to motivate the student (e.g. 'You are doing amazing, let's conquer this section together!' or 'Take a deep breath, you've got this! Let's simplify this concept.'). Then write a deeply detailed, multi-paragraph academic breakdown of the core concept. The entire field MUST be at least 450-650 words long. Discuss the underlying theoretical principles, mechanics, logical steps of the concept, any edge cases or exceptions, and real-world practical applications. Break it into paragraphs using escaped newline sequences \\n (do not output actual carriage returns or literal line breaks inside the JSON string, only the escaped two-character sequence \\\\n).",
  "key_definitions": [
    {{
      "term": "First term name",
      "definition": "Detailed, thorough definition with intuitive, comforting explanations to make the term easy to understand and remember."
    }}
  ],
  "critical_formulas": [
    "List every single equation, theorem, law, or critical rule. Write them in detailed text form, e.g., 'Formula name: Variable1 = Variable2 * Variable3 (where Variable1 represents...)' and explain the concept intuitively to reassure the student."
  ],
  "exam_question": {{
    "question": "A challenging, multi-step high-yield exam question that tests deep understanding of this specific section (e.g. calculation, scenario, or logical deduction).",
    "answer": "A highly detailed, step-by-step explanatory model answer that guides the student through the logic in a supportive and encouraging manner, demonstrating that they can master these calculations. Break it into paragraphs using escaped newline sequences \\n if needed (do not output actual carriage returns or literal line breaks, only escaped \\\\n)."
  }}
}}

Return only the JSON object."""


def _parse_summary_json(raw: str, node_title: str, source: str) -> dict:
    """Strip markdown fences and parse the JSON; raise ValueError on failure."""
    raw = raw.strip()
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ValueError(f"[{source}] Non-JSON response for '{node_title}': {exc}") from exc

    required = {"core_concept", "key_definitions", "critical_formulas", "exam_question"}
    missing = required - set(data.keys())
    if missing:
        raise ValueError(f"[{source}] Response missing keys {missing} for '{node_title}'")
    return data


async def generate_summary_gateway(node: dict, sliced_text: str, settings) -> dict:
    """
    Attempt summary generation via Groq; fall back to Gemini on any failure.

    The RetryPolicy on the LangGraph summariser node handles transient 429s
    automatically — this gateway is the last-resort manual fallback between
    providers.
    """
    ps, pe, range_valid = _validate_node_range(node)
    prompt = _build_summary_prompt(node, ps, pe, range_valid, sliced_text)

    # ── 1. Groq (primary) ─────────────────────────────────────────────────────
    try:
        logger.info("Groq: requesting summary for '%s' (pages %d–%d).", node["title"], ps, pe)
        llm = ChatGroq(
            api_key=settings.groq_api_key,
            model="llama-3.3-70b-versatile",
            temperature=0.2,
            max_tokens=2048,
        )
        response = await asyncio.wait_for(
            llm.ainvoke([HumanMessage(content=prompt)]),
            timeout=30.0,
        )
        data = _parse_summary_json(response.content, node["title"], "Groq")
        logger.info("Groq: summary generated for '%s'.", node["title"])
        return data

    except Exception as exc:
        logger.warning(
            "Groq failed for '%s' (%s). Falling back to Gemini…",
            node["title"], exc,
        )

    # ── 2. Gemini (fallback) ──────────────────────────────────────────────────
    try:
        logger.info("Gemini fallback: requesting summary for '%s'.", node["title"])
        client = genai.Client(api_key=settings.gemini_api_key)
        response = await asyncio.to_thread(
            client.models.generate_content,
            model="gemini-2.5-flash",
            contents=prompt,
        )
        data = _parse_summary_json(response.text, node["title"], "Gemini")
        logger.info("Gemini fallback: summary generated for '%s'.", node["title"])
        return data

    except Exception as gemini_exc:
        logger.error(
            "Both Groq and Gemini failed for '%s': %s",
            node["title"], gemini_exc,
        )
        raise


# ── LangGraph nodes ───────────────────────────────────────────────────────────

async def iterator_node(state: PipelineState) -> PipelineState:
    """
    Load the document tree from MongoDB and queue every exam-relevant leaf.
    Updates the document status to 'processing_summaries'.
    """
    doc_id = state["document_id"]
    collection = get_documents_collection()
    doc = await collection.find_one({"_id": ObjectId(doc_id)})
    if not doc:
        return {**state, "error": f"Document {doc_id} not found in database"}

    tree_data = doc.get("tree_data", [])
    if not tree_data:
        logger.warning("Document %s has an empty tree — nothing to summarise.", doc_id)
        return {**state, "error": "Document has no structure tree; re-upload the PDF."}

    leaves = _flatten_tree(tree_data)
    if not leaves:
        logger.warning("Document %s has no exam-relevant leaf nodes.", doc_id)

    await collection.update_one(
        {"_id": ObjectId(doc_id)},
        {"$set": {"status": "processing_summaries"}},
    )

    return {
        **state,
        "nodes_queue": leaves,
        "total_count": len(leaves),
        "processed_count": 0,
    }


async def summarizer_node(state: PipelineState) -> PipelineState:
    """
    Process one leaf node per invocation (LangGraph loops back while the queue
    is non-empty via should_continue).

    Cache-check order:
      1. Local hit  — node already has cache_status == "hit" in this document
      2. Global hit — another document has a matching cached summary
      3. Cache miss — call the LLM gateway and persist the result

    Degenerate page ranges are flagged and logged; the node is still processed
    (from title context alone) rather than silently dropped.
    """
    if not state["nodes_queue"]:
        return state

    settings = get_settings()
    queue = list(state["nodes_queue"])
    node = queue.pop(0)
    doc_id = state["document_id"]
    collection = get_documents_collection()

    # ── 1. Local cache hit ────────────────────────────────────────────────────
    if node.get("cache_status") == "hit" and node.get("summary"):
        logger.info("Cache hit (local): '%s' already summarised.", node["title"])
        return {
            **state,
            "nodes_queue": queue,
            "processed_count": state["processed_count"] + 1,
        }

    # ── 2. Global cache hit ───────────────────────────────────────────────────
    cached = await find_cached_summary(node["title"], node["level"])
    if cached:
        logger.info("Cache hit (global): '%s' found in another document.", node["title"])
        doc = await collection.find_one({"_id": ObjectId(doc_id)})
        if doc:
            updated = _update_node_in_tree(
                doc.get("tree_data", []),
                node["id"],
                {"cache_status": "hit", "summary": cached},
            )
            await collection.update_one(
                {"_id": ObjectId(doc_id)},
                {"$set": {"tree_data": updated}},
            )
        return {
            **state,
            "nodes_queue": queue,
            "processed_count": state["processed_count"] + 1,
        }

    # ── 3. Cache miss — flag degenerate range before calling LLM ─────────────
    ps, pe, range_valid = _validate_node_range(node)

    # Retrieve page-by-page text from MongoDB for slicing
    doc = await collection.find_one({"_id": ObjectId(doc_id)}, {"pages": 1})
    pages = (doc.get("pages") or []) if doc else []

    sliced_text = ""
    if pages and range_valid:
        start_idx = max(0, ps - 1)
        end_idx = min(len(pages), pe)
        sliced_pages = pages[start_idx:end_idx]
        sliced_text = "\n".join(sliced_pages).strip()

    if not sliced_text:
        logger.warning(
            "FLAGGED: Node '%s' (id=%s) has an empty page slice text for page range (%d, %d). "
            "Proceeding with title-context-only summarisation.",
            node.get("title"), node.get("id"), ps, pe,
        )

    # Transition to 'warming'
    doc = await collection.find_one({"_id": ObjectId(doc_id)})
    if doc:
        updated = _update_node_in_tree(
            doc.get("tree_data", []),
            node["id"],
            {"cache_status": "warming"},
        )
        await collection.update_one(
            {"_id": ObjectId(doc_id)},
            {"$set": {"tree_data": updated}},
        )
    logger.info("Cache miss: warming '%s' (pages %d–%d).", node["title"], ps, pe)

    try:
        summary_data = await generate_summary_gateway(node, sliced_text, settings)
    except Exception as exc:
        logger.error(
            "Summariser failed permanently for '%s' (id=%s): %s — "
            "marking cold with error flag.",
            node.get("title"), node.get("id"), exc,
        )
        # Mark cold with an error annotation — visible in the UI as a cold node
        doc = await collection.find_one({"_id": ObjectId(doc_id)})
        if doc:
            updated = _update_node_in_tree(
                doc.get("tree_data", []),
                node["id"],
                {"cache_status": "cold", "error": str(exc)[:200]},
            )
            await collection.update_one(
                {"_id": ObjectId(doc_id)},
                {"$set": {"tree_data": updated}},
            )
        raise  # re-raise so LangGraph RetryPolicy can attempt again

    # ── 4. Persist cache hit ──────────────────────────────────────────────────
    doc = await collection.find_one({"_id": ObjectId(doc_id)})
    if doc:
        updated = _update_node_in_tree(
            doc.get("tree_data", []),
            node["id"],
            {"cache_status": "hit", "summary": summary_data},
        )
        await collection.update_one(
            {"_id": ObjectId(doc_id)},
            {"$set": {"tree_data": updated}},
        )
    logger.info("Cache hit written for '%s'.", node["title"])

    return {
        **state,
        "nodes_queue": queue,
        "processed_count": state["processed_count"] + 1,
    }


def should_continue(state: PipelineState) -> str:
    if state.get("error"):
        return "complete"
    if state["nodes_queue"]:
        return "summarizer"
    return "complete"


async def complete_node(state: PipelineState) -> PipelineState:
    """Mark the document as complete or failed and write a final status."""
    doc_id = state["document_id"]
    collection = get_documents_collection()
    final_status = "failed" if state.get("error") else "complete"
    update_doc: dict[str, Any] = {"status": final_status}
    if state.get("error"):
        update_doc["error"] = state["error"]
    await collection.update_one(
        {"_id": ObjectId(doc_id)},
        {"$set": update_doc},
    )
    processed = state.get("processed_count", 0)
    total = state.get("total_count", 0)
    logger.info(
        "Pipeline %s for doc %s — %d/%d nodes processed.",
        final_status, doc_id, processed, total,
    )
    return state


# ── Graph factory ─────────────────────────────────────────────────────────────

def build_graph() -> Any:
    """
    Build and compile the LangGraph state machine.

    RetryPolicy on the summariser node:
      - max 5 attempts per node
      - exponential backoff starting at 2 s, doubling each time, capped at 60 s
      - retries on any Exception (covers Groq 429s, network timeouts, etc.)
    """
    retry_policy = RetryPolicy(
        max_attempts=5,
        initial_interval=2.0,
        backoff_factor=2.0,
        max_interval=60.0,
        retry_on=Exception,
    )

    builder = StateGraph(PipelineState)
    builder.add_node("iterator", iterator_node)
    builder.add_node("summarizer", summarizer_node, retry=retry_policy)
    builder.add_node("complete", complete_node)

    builder.set_entry_point("iterator")
    builder.add_edge("iterator", "summarizer")
    builder.add_conditional_edges(
        "summarizer",
        should_continue,
        {"summarizer": "summarizer", "complete": "complete"},
    )
    builder.add_edge("complete", END)

    return builder.compile()


async def run_pipeline(document_id: str) -> None:
    """
    Entry point for the background task.  Builds the graph, seeds the initial
    state, and invokes the compiled graph.  Any crash is caught, logged, and
    written to MongoDB so the UI can surface it.
    """
    graph = build_graph()
    initial_state: PipelineState = {
        "document_id": document_id,
        "nodes_queue": [],
        "processed_count": 0,
        "total_count": 0,
        "error": None,
    }
    try:
        await graph.ainvoke(initial_state)
    except Exception as exc:
        logger.error("Pipeline crashed for doc %s: %s", document_id, exc)
        collection = get_documents_collection()
        await collection.update_one(
            {"_id": ObjectId(document_id)},
            {"$set": {"status": "failed", "error": str(exc)[:500]}},
        )
