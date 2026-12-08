from fastapi import APIRouter, Depends, Header

from app.core.exceptions import AuthenticationError
from app.core.rate_limit import enforce_rate_limit
from app.models.auth_schemas import (
    AuthMessageResponse,
    AuthResponse,
    AuthUser,
    ChangePasswordRequest,
    ForgotPasswordRequest,
    ForgotPasswordResponse,
    LoginRequest,
    ResetPasswordRequest,
    SignUpRequest,
)
from app.services.auth_service import AuthService, get_auth_service

router = APIRouter(prefix="/auth", tags=["Authentication"])


def get_current_user(
    authorization: str | None = Header(default=None),
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthUser:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise AuthenticationError("Missing Bearer authentication token.")
    token = authorization.split(" ", 1)[1].strip()
    return auth_service.verify_access_token(token)


@router.post(
    "/signup",
    response_model=AuthResponse,
    summary="Register a new ScopeWise AI user account",
    dependencies=[Depends(enforce_rate_limit)],
)
async def signup(
    payload: SignUpRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    return auth_service.signup(payload.name, payload.email, payload.password)


@router.post(
    "/login",
    response_model=AuthResponse,
    summary="Sign in with email and password",
    dependencies=[Depends(enforce_rate_limit)],
)
async def login(
    payload: LoginRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthResponse:
    return auth_service.login(payload.email, payload.password)


@router.post(
    "/forgot-password",
    response_model=ForgotPasswordResponse,
    summary="Request a one-time password reset token",
    dependencies=[Depends(enforce_rate_limit)],
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> ForgotPasswordResponse:
    return auth_service.forgot_password(payload.email)


@router.post(
    "/reset-password",
    response_model=AuthMessageResponse,
    summary="Reset password using a one-time reset token",
    dependencies=[Depends(enforce_rate_limit)],
)
async def reset_password(
    payload: ResetPasswordRequest,
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthMessageResponse:
    auth_service.reset_password(payload.token, payload.new_password)
    return AuthMessageResponse(message="Password has been reset successfully. You can now log in.")


@router.get(
    "/me",
    response_model=AuthUser,
    summary="Get the currently authenticated user profile",
)
async def me(current_user: AuthUser = Depends(get_current_user)) -> AuthUser:
    return current_user


@router.post(
    "/change-password",
    response_model=AuthMessageResponse,
    summary="Change password for the signed-in user",
)
async def change_password(
    payload: ChangePasswordRequest,
    current_user: AuthUser = Depends(get_current_user),
    auth_service: AuthService = Depends(get_auth_service),
) -> AuthMessageResponse:
    auth_service.change_password(
        current_user.id, payload.current_password, payload.new_password
    )
    return AuthMessageResponse(message="Password updated successfully.")


@router.post(
    "/logout",
    response_model=AuthMessageResponse,
    summary="Log out current client session",
)
async def logout() -> AuthMessageResponse:
    return AuthMessageResponse(message="Logged out successfully.")
