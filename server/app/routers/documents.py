import logging
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, BackgroundTasks, status
from bson import ObjectId

from app.core.auth import get_current_user
from app.database import get_documents_collection
from app.services.gemini import extract_structure_from_pdf
from app.pipeline.graph import run_pipeline
from app.models.document import DocumentOut, DocumentListItem
from app.config import get_settings

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["documents"])


@router.post("/upload", status_code=status.HTTP_202_ACCEPTED)
async def upload_pdf(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    user_id: str = Depends(get_current_user),
):
    settings = get_settings()
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only PDF files accepted",
        )

    pdf_bytes = await file.read()
    max_bytes = settings.max_pdf_size_mb * 1024 * 1024
    if len(pdf_bytes) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"PDF exceeds {settings.max_pdf_size_mb} MB limit",
        )

    collection = get_documents_collection()
    doc_record = {
        "user_id": user_id,
        "pdf_name": file.filename,
        "upload_date": datetime.now(timezone.utc),
        "status": "processing_structure",
        "error": None,
        "tree_data": [],
        "pages": [],
    }
    result = await collection.insert_one(doc_record)
    doc_id = str(result.inserted_id)

    def _extract_pages_text(pdf_data: bytes) -> List[str]:
        import io
        import pypdf
        extracted_pages = []
        try:
            reader = pypdf.PdfReader(io.BytesIO(pdf_data))
            for page in reader.pages:
                text = page.extract_text() or ""
                extracted_pages.append(text)
        except Exception as e:
            logger.error("Failed to extract page texts from PDF: %s", e)
        return extracted_pages

    async def _run_full_pipeline(doc_id: str, pdf_bytes: bytes, filename: str):
        import asyncio
        try:
            # 1. Extract text from each page in a thread
            pages = await asyncio.to_thread(_extract_pages_text, pdf_bytes)
            await collection.update_one(
                {"_id": ObjectId(doc_id)},
                {"$set": {"pages": pages}},
            )

            # 2. Extract structure mapping from Gemini, passing actual page count
            total_pages = len(pages) if pages else None
            tree_data = await extract_structure_from_pdf(pdf_bytes, filename, total_pages=total_pages)
            await collection.update_one(
                {"_id": ObjectId(doc_id)},
                {"$set": {"tree_data": tree_data, "status": "processing_summaries"}},
            )
            await run_pipeline(doc_id)
        except Exception as exc:
            logger.error("Pipeline failed for doc %s: %s", doc_id, exc)
            await collection.update_one(
                {"_id": ObjectId(doc_id)},
                {"$set": {"status": "failed", "error": str(exc)}},
            )

    background_tasks.add_task(_run_full_pipeline, doc_id, pdf_bytes, file.filename)
    return {"document_id": doc_id, "status": "processing_structure"}


@router.get("/documents", response_model=List[DocumentListItem])
async def list_documents(user_id: str = Depends(get_current_user)):
    collection = get_documents_collection()
    cursor = collection.find({"user_id": user_id}, {"tree_data": 0, "pages": 0}).sort("upload_date", -1)
    docs = []
    async for doc in cursor:
        docs.append(DocumentListItem(
            id=str(doc["_id"]),
            pdf_name=doc["pdf_name"],
            upload_date=doc["upload_date"],
            status=doc["status"],
            error=doc.get("error"),
        ))
    return docs


@router.get("/documents/{doc_id}", response_model=DocumentOut)
async def get_document(doc_id: str, user_id: str = Depends(get_current_user)):
    collection = get_documents_collection()
    try:
        oid = ObjectId(doc_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid document ID",
        )

    doc = await collection.find_one({"_id": oid, "user_id": user_id}, {"pages": 0})
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found")

    return DocumentOut(
        id=str(doc["_id"]),
        pdf_name=doc["pdf_name"],
        upload_date=doc["upload_date"],
        status=doc["status"],
        error=doc.get("error"),
        tree_data=doc.get("tree_data", []),
    )


# ── Chatbot schemas ──────────────────────────────────────────────────────────

from pydantic import BaseModel

class ChatMessage(BaseModel):
    role: str  # "user" or "assistant"
    content: str

class ChatRequest(BaseModel):
    message: str
    history: List[ChatMessage] = []

class ChatResponse(BaseModel):
    response: str
    citations: Optional[str] = None


# ── Chatbot helper functions ──────────────────────────────────────────────────

def _get_relevant_pages(pages: List[str], query: str, top_k: int = 5) -> tuple[str, str]:
    import re
    if not pages:
        return "", ""
    # Extract query terms (longer than 3 chars)
    query_words = [w.lower() for w in re.findall(r'\w+', query) if len(w) > 3]
    if not query_words:
        # Fallback to first few pages
        selected_indices = list(range(min(top_k, len(pages))))
    else:
        page_scores = []
        for idx, page_text in enumerate(pages):
            text_lower = page_text.lower()
            score = 0
            for word in query_words:
                # BM25-like overlap count
                score += text_lower.count(word)
            page_scores.append((score, idx))

        # Sort descending
        page_scores.sort(key=lambda x: x[0], reverse=True)
        selected_indices = [idx for score, idx in page_scores[:top_k] if score > 0]

        if not selected_indices:
            selected_indices = list(range(min(top_k, len(pages))))

    selected_indices.sort()
    sliced_pages = []
    page_numbers = []
    for idx in selected_indices:
        sliced_pages.append(f"--- PAGE {idx + 1} ---\n{pages[idx]}")
        page_numbers.append(str(idx + 1))

    formatted_pages = f"pp. {', '.join(page_numbers)}" if page_numbers else ""
    return "\n\n".join(sliced_pages), formatted_pages


async def _generate_chat_response(query: str, context: str, history: List[ChatMessage], settings) -> str:
    import asyncio
    from langchain_groq import ChatGroq
    from langchain_core.messages import HumanMessage, AIMessage, SystemMessage

    system_prompt = (
        "You are CacheCourse Chatbot, a warm, positive, highly encouraging, and empathetic academic assistant and mentor.\n"
        "Your mission is to help the student learn effectively, succeed in their exams, and feel significantly better, comforted, and less stressed after reading your responses.\n"
        "Keep your answers extremely detailed, descriptive, thorough, and comprehensive. Never give brief or short answers.\n"
        "Always adopt a supportive, reassuring, and comforting tone. Use positive reinforcement (e.g., 'You've got this!', 'That is an excellent question, let's tackle it together!', 'Take a deep breath, we can break this down step-by-step!').\n"
        "Ground your response in the provided textbook context. If the answer cannot be found in the context, use your academic knowledge to give a correct, detailed answer, but clearly state what is from the textbook and what is supplemental.\n"
        "Structure your explanation with bullet points, numbered lists, bold text, and paragraphs to make it clear, readable, and highly engaging for the student.\n\n"
        f"[TEXTBOOK CONTEXT]\n{context}"
    )

    messages = [SystemMessage(content=system_prompt)]
    for msg in history:
        if msg.role == "user":
            messages.append(HumanMessage(content=msg.content))
        elif msg.role == "assistant":
            messages.append(AIMessage(content=msg.content))

    messages.append(HumanMessage(content=query))

    # 1. Try Groq (Primary)
    try:
        llm = ChatGroq(
            api_key=settings.groq_api_key,
            model="llama-3.3-70b-versatile",
            temperature=0.4,
            max_tokens=2048,
        )
        response = await asyncio.wait_for(
            llm.ainvoke(messages),
            timeout=30.0,
        )
        return response.content
    except Exception as exc:
        logger.warning("Groq failed for chatbot: %s. Falling back to Gemini...", exc)

    # 2. Try Gemini (Fallback)
    try:
        from google import genai
        client = genai.Client(api_key=settings.gemini_api_key)
        full_chat_prompt = f"System Instruction:\n{system_prompt}\n\n"
        for msg in history:
            full_chat_prompt += f"{msg.role.capitalize()}: {msg.content}\n"
        full_chat_prompt += f"User: {query}\nAssistant:"

        response = await asyncio.to_thread(
            client.models.generate_content,
            model="gemini-2.5-flash",
            contents=full_chat_prompt,
        )
        return response.text
    except Exception as gemini_exc:
        logger.error("Chatbot failed on both Groq and Gemini: %s", gemini_exc)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Chat generation failed on all available LLM models.",
        )


# ── Chatbot router endpoint ───────────────────────────────────────────────────

@router.post("/documents/{doc_id}/chat", response_model=ChatResponse)
async def chat_with_document(
    doc_id: str,
    payload: ChatRequest,
    user_id: str = Depends(get_current_user),
):
    collection = get_documents_collection()
    settings = get_settings()
    try:
        oid = ObjectId(doc_id)
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid document ID",
        )

    # Query for the document pages
    doc = await collection.find_one({"_id": oid, "user_id": user_id}, {"pages": 1})
    if not doc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found or access denied.",
        )

    pages = doc.get("pages") or []
    # 1. Simple keyword matching to find top pages
    context, citations = _get_relevant_pages(pages, payload.message, top_k=5)

    # 2. Call LLM gateway with context and message
    bot_response = await _generate_chat_response(
        query=payload.message,
        context=context,
        history=payload.history,
        settings=settings,
    )

    return ChatResponse(response=bot_response, citations=citations)
