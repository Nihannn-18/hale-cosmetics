export type ApiHealth = "UP" | "DOWN" | "UNREACHABLE";

const DEFAULT_API_BASE_URL = "http://localhost:8080";
const TIMEOUT_MS = 3000;

// Server-side only: the browser never calls the API for this check.
export async function getApiHealth(): Promise<ApiHealth> {
  const baseUrl = process.env.API_BASE_URL ?? DEFAULT_API_BASE_URL;

  try {
    const response = await fetch(`${baseUrl}/actuator/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const body: unknown = await response.json();
    const status =
      typeof body === "object" && body !== null && "status" in body ? body.status : undefined;

    if (status === "UP") return "UP";
    if (status === "DOWN" || status === "OUT_OF_SERVICE") return "DOWN";
    return "UNREACHABLE";
  } catch {
    return "UNREACHABLE";
  }
}
