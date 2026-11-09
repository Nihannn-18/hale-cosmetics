// Settings the browser needs. Next.js puts NEXT_PUBLIC_* values into the page when the site is built, and
// nothing secret may go here. (API_BASE_URL, without NEXT_PUBLIC_, is for the server only.)
export const publicApiBaseUrl: string = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080";
