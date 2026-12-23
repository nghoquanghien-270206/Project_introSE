"""Backward-compatibility shim for legacy imports.

Core types and dependencies have been modularized into:
- `schemas.auth`
- `dependencies.auth`
"""
from dependencies.auth import (
    AuthContext,
    Authenticated,
    CurrentAccount,
    bearer,
    get_auth_context,
    get_current_user,
    profile_columns,
    unavailable,
    unauthorized,
)
from schemas.auth import (
    CurrentUser,
    ProviderUser,
    UpdateProfileRequest,
    UpdateRoleRequest,
)

__all__ = [
    "CurrentUser",
    "AuthContext",
    "ProviderUser",
    "UpdateRoleRequest",
    "UpdateProfileRequest",
    "unauthorized",
    "unavailable",
    "get_auth_context",
    "Authenticated",
    "get_current_user",
    "CurrentAccount",
    "bearer",
    "profile_columns",
]
