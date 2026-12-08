import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeProjectRequest, ApiClientError, getApiBaseUrl } from "@/lib/api";

describe("api client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("uses NEXT_PUBLIC_API_BASE_URL when configured and strips trailing slash", () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://scopewise-api.onrender.com/");
    expect(getApiBaseUrl()).toBe("https://scopewise-api.onrender.com");
  });

  it("throws in production if NEXT_PUBLIC_API_BASE_URL is missing", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "");
    expect(() => getApiBaseUrl()).toThrowError(ApiClientError);
  });

  it("surfaces structured backend error messages", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://localhost:8000");
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: "AI_NOT_CONFIGURED",
            message: "AI service is not configured. Please set GROQ_API_KEY.",
          },
        }),
        { status: 503, headers: { "Content-Type": "application/json" } }
      )
    );

    await expect(
      analyzeProjectRequest({ project_request: "We need a web portal for monthly PDF reports." })
    ).rejects.toThrow("AI service is not configured. Please set GROQ_API_KEY.");
  });
});
