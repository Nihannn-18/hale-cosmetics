import { describe, expect, it } from "vitest";

import { checkImageFile, MAX_IMAGE_BYTES } from "@/lib/image-file";

// A first check in the browser so a wrong file is turned down before it is sent. The API checks the file's real
// bytes again and has the last word.
describe("checkImageFile", () => {
  it.each(["image/jpeg", "image/png", "image/webp"])("accepts %s", (type) => {
    expect(checkImageFile({ type, size: 1000 })).toBeNull();
  });

  it.each(["image/gif", "image/svg+xml", "application/pdf", "text/plain", ""])("refuses %j", (type) => {
    expect(checkImageFile({ type, size: 1000 })).toBe("Use a JPG, PNG or WebP image.");
  });

  it("accepts exactly 5 MB and refuses one byte more", () => {
    expect(MAX_IMAGE_BYTES).toBe(5 * 1024 * 1024);
    expect(checkImageFile({ type: "image/png", size: MAX_IMAGE_BYTES })).toBeNull();
    expect(checkImageFile({ type: "image/png", size: MAX_IMAGE_BYTES + 1 })).toBe("The image must be 5 MB or smaller.");
  });

  it("refuses an empty file", () => {
    expect(checkImageFile({ type: "image/png", size: 0 })).toBe("Choose an image file.");
  });
});
