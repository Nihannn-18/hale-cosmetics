export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"];

// A first check in the browser, so a wrong file is turned down before it is sent. The API reads the file's real
// bytes and has the last word. Returns a message, or null when the file looks fine.
export function checkImageFile(file: { type: string; size: number }): string | null {
  if (file.size === 0) return "Choose an image file.";
  if (!ALLOWED_TYPES.includes(file.type)) return "Use a JPG, PNG or WebP image.";
  if (file.size > MAX_IMAGE_BYTES) return "The image must be 5 MB or smaller.";
  return null;
}
