from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from app.core.config import get_settings


class ScopeWiseError(Exception):
    """Base domain exception for ScopeWise AI."""

    def __init__(
        self,
        message: str,
        code: str = "INTERNAL_ERROR",
        status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR,
        details: dict | None = None,
    ) -> None:
        super().__init__(message)
        self.message = message
        self.code = code
        self.status_code = status_code
        self.details = details or {}


class AIConfigurationError(ScopeWiseError):
    def __init__(self, message: str = "AI service is not configured. Please set GROQ_API_KEY.") -> None:
        super().__init__(
            message=message,
            code="AI_NOT_CONFIGURED",
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        )


class AIServiceError(ScopeWiseError):
    def __init__(self, message: str, details: dict | None = None) -> None:
        super().__init__(
            message=message,
            code="AI_SERVICE_ERROR",
            status_code=status.HTTP_502_BAD_GATEWAY,
            details=details,
        )


class RateLimitExceededError(ScopeWiseError):
    def __init__(self, retry_after: int) -> None:
        super().__init__(
            message=f"Rate limit exceeded. Please retry in {retry_after} seconds.",
            code="RATE_LIMIT_EXCEEDED",
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            details={"retry_after_seconds": retry_after},
        )


class AuthenticationError(ScopeWiseError):
    def __init__(self, message: str = "Invalid credentials or expired session.") -> None:
        super().__init__(
            message=message,
            code="UNAUTHORIZED",
            status_code=status.HTTP_401_UNAUTHORIZED,
        )


class ConflictError(ScopeWiseError):
    def __init__(self, message: str = "Resource already exists.") -> None:
        super().__init__(
            message=message,
            code="CONFLICT",
            status_code=status.HTTP_409_CONFLICT,
        )


class BadRequestError(ScopeWiseError):
    def __init__(self, message: str = "Invalid request.") -> None:
        super().__init__(
            message=message,
            code="BAD_REQUEST",
            status_code=status.HTTP_400_BAD_REQUEST,
        )


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(ScopeWiseError)
    async def scopewise_error_handler(_: Request, exc: ScopeWiseError) -> JSONResponse:
        headers = {}
        if isinstance(exc, RateLimitExceededError):
            headers["Retry-After"] = str(exc.details.get("retry_after_seconds", 60))
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "error": {
                    "code": exc.code,
                    "message": exc.message,
                    "details": exc.details,
                }
            },
            headers=headers,
        )

    @app.exception_handler(RequestValidationError)
    async def validation_error_handler(_: Request, exc: RequestValidationError) -> JSONResponse:
        formatted_errors = [
            {
                "field": ".".join(str(part) for part in err.get("loc", [])),
                "message": err.get("msg", "Invalid value"),
            }
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "error": {
                    "code": "VALIDATION_ERROR",
                    "message": "Invalid request payload.",
                    "details": {"fields": formatted_errors},
                }
            },
        )

    @app.exception_handler(Exception)
    async def unexpected_error_handler(request: Request, __: Exception) -> JSONResponse:
        headers: dict[str, str] = {}
        origin = request.headers.get("origin")
        if origin:
            allowed = get_settings().allowed_origins
            if "*" in allowed or origin.rstrip("/") in allowed:
                headers["Access-Control-Allow-Origin"] = origin
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "error": {
                    "code": "INTERNAL_SERVER_ERROR",
                    "message": "An unexpected server error occurred.",
                    "details": {},
                }
            },
            headers=headers,
        )
