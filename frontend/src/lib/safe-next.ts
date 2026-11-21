// Only a path on this site is followed after login: one "/" and then anything but another "/" or a "\", with no
// control characters (a newline or tab could be used to smuggle in a header or hide a second address).
const SAFE_PATH = /^\/(?![/\\])[^\u0000-\u001f\u007f]*$/;

// The ?next=/somewhere on a login page, checked. Anything else becomes the fallback.
export function safeNext(value: string | string[] | undefined, fallback: string): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && SAFE_PATH.test(candidate) ? candidate : fallback;
}
