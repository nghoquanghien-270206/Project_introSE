from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, Field


class CurrentUser(BaseModel):
    id: UUID
    email: str
    display_name: str
    contact_phone: str
    avatar_url: str
    is_parent: bool
    is_tutor: bool
    is_admin: bool
    active_role: Literal["learner", "tutor"]


class ProviderUser(BaseModel):
    id: UUID
    email: str | None = None
    email_confirmed_at: str | None = None


class UpdateRoleRequest(BaseModel):
    active_role: Literal["learner", "tutor"]


class UpdateProfileRequest(BaseModel):
    display_name: Annotated[str | None, Field(max_length=100)] = None
    contact_phone: Annotated[str | None, Field(max_length=32)] = None
    avatar_url: Annotated[str | None, Field(max_length=2048)] = None
