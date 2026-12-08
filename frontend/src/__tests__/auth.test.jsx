import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ForgotPasswordPage from "@/app/forgot-password/page";
import LoginPage from "@/app/login/page";
import { forgotPassword, getStoredUser, login, resetPassword } from "@/lib/auth";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/login",
  useSearchParams: () => new URLSearchParams(),
}));

describe("auth client & pages", () => {
  afterEach(() => {
    window.localStorage.clear();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("logs in, stores session, and performs forgot/reset password calls", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8000");
    vi.spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_token: "tok-123",
            token_type: "bearer",
            expires_in_minutes: 1440,
            user: {
              id: "usr-1",
              name: "Alex Morgan",
              email: "alex@example.com",
              created_at: "2026-12-08T00:00:00Z",
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            message: "Reset token generated.",
            reset_token: "reset-abc-123456",
            expires_in_minutes: 30,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ message: "Password updated." }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const auth = await login({ email: "alex@example.com", password: "StrongPassword123" });
    expect(auth.access_token).toBe("tok-123");
    expect(getStoredUser()?.email).toBe("alex@example.com");

    const forgot = await forgotPassword("alex@example.com");
    expect(forgot.reset_token).toBe("reset-abc-123456");

    const reset = await resetPassword({
      token: "reset-abc-123456",
      new_password: "NewPassword123",
    });
    expect(reset.message).toBe("Password updated.");
  });

  it("renders LoginPage with Forgot password and Sign up links", () => {
    render(<LoginPage />);
    expect(screen.getByText("Welcome back")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Forgot password\?/i })).toHaveAttribute(
      "href",
      "/forgot-password"
    );
    expect(screen.getByRole("link", { name: /Create an account/i })).toHaveAttribute(
      "href",
      "/signup"
    );
  });

  it("renders ForgotPasswordPage and displays dev reset token on submit", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8000");
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          message: "Password reset token generated.",
          reset_token: "token-xyz-987654",
          expires_in_minutes: 30,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    render(<ForgotPasswordPage />);
    fireEvent.change(screen.getByLabelText(/Account Email/i), {
      target: { value: "alex@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Send Reset Link/i }));

    await waitFor(() => {
      expect(screen.getByText("token-xyz-987654")).toBeInTheDocument();
    });
  });
});
