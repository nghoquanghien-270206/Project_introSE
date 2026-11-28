from typing import Literal
from pydantic import BaseModel, Field


class TutorSearchChatRequest(BaseModel):
    message: str = Field(min_length=8, max_length=500, description="Mô tả nhu cầu tìm gia sư bằng ngôn ngữ tự nhiên")


class TutorMatchCard(BaseModel):
    id: str
    name: str
    subject: str
    area: str
    price_display: str
    description: str
    profile_href: str


class TutorSearchChatResponse(BaseModel):
    status: Literal["matched", "clarify", "no_results"]
    reply: str
    criteria: list[str]
    tutors: list[TutorMatchCard]


class TutorBioDraftRequest(BaseModel):
    major: str = Field(default="", max_length=120, description="Ngành học hoặc chuyên môn")
    subjects: str = Field(default="", max_length=120, description="Môn và khối lớp muốn dạy")
    notes: str = Field(min_length=20, max_length=1200, description="Ghi chú kinh nghiệm, phương pháp, điểm mạnh")


class TutorBioDraftResponse(BaseModel):
    status: Literal["ready", "rejected"]
    draft_text: str
    notice: str
