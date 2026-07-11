from pydantic import BaseModel
from typing import Optional, List, Any
from datetime import datetime


class TreeNode(BaseModel):
    id: str
    title: str
    level: int
    page_start: int
    page_end: int
    is_exam_relevant: bool
    cache_status: str = "cold"
    summary: Optional[dict] = None
    children: List["TreeNode"] = []

    model_config = {"populate_by_name": True}


TreeNode.model_rebuild()


class DocumentOut(BaseModel):
    id: str
    pdf_name: str
    upload_date: datetime
    status: str
    error: Optional[str] = None
    tree_data: List[Any] = []


class DocumentListItem(BaseModel):
    id: str
    pdf_name: str
    upload_date: datetime
    status: str
    error: Optional[str] = None
