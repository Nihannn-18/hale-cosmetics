"use client";

import { useEffect, useRef, useState, type ComponentProps, type DragEvent } from "react";

import { FormCard } from "@/components/form-card";
import { ProductFrame } from "@/components/ui/product-frame";
import { Chip } from "@/components/ui/status-chip";
import { TextField } from "@/components/ui/fields";
import { isThreeByFour, notThreeByFour, photoStateChip, type PhotoState } from "@/lib/admin-catalogue";
import type { PackagingType } from "@/lib/catalogue";
import { checkImageFile } from "@/lib/image-file";

// What the owner has chosen to upload, and what the card should show: the chosen file's preview, or the photograph the product already has.
export type PhotoSize = { width: number; height: number };

export function usePhotoChoice(savedUrl: string | null) {
  // The file and a preview address the browser makes for it. The address is released when another file replaces it and when the form closes, or
  // it would stay in memory.
  const [chosen, setChosen] = useState<{ file: File; url: string } | null>(null);
  const [error, setError] = useState<string>();
  const [measured, setMeasured] = useState<(PhotoSize & { url: string }) | null>(null);
  const previewUrl = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    },
    [],
  );

  const shown = chosen?.url ?? savedUrl;

  // How big the picture is, read from the picture itself once it has loaded: the advisory about the shape needs it, and the server sends no size.
  useEffect(() => {
    if (!shown) return;
    let current = true;
    const probe = new Image();
    probe.onload = () => {
      if (current) setMeasured({ url: shown, width: probe.naturalWidth, height: probe.naturalHeight });
    };
    probe.src = shown;
    return () => {
      current = false;
    };
  }, [shown]);

  function choose(file: File | undefined) {
    if (!file) return;
    const problem = checkImageFile(file);
    setError(problem ?? undefined);
    if (problem) return;
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = URL.createObjectURL(file);
    setChosen({ file, url: previewUrl.current });
  }

  const size = measured && measured.url === shown ? { width: measured.width, height: measured.height } : null;
  const state: PhotoState = !shown ? "none" : size && !isThreeByFour(size.width, size.height) ? "odd" : "ok";

  return { file: chosen?.file ?? null, shown, size, state, error, setError, choose };
}

type CardProps = {
  // The picture to show, or null when the product has none yet.
  imageUrl: string | null;
  size: PhotoSize | null;
  state: PhotoState;
  name: string;
  sizeLabel: string | null;
  packaging: PackagingType;
  // The description of the picture: the form's own field, as the form registers it, and what it holds now (it is the picture's alt text here).
  alt: Omit<ComponentProps<typeof TextField>, "label" | "boxed">;
  altText: string;
  // The description is saved with the file, so it can only change when a new file is chosen.
  altLocked: boolean;
  altError?: string;
  fileError?: string;
  onFile: (file: File | undefined) => void;
};

const CAPTION = "mt-[7px] font-ref text-[11px] text-ink-3";

// The photograph card of the product form (Admin-v2-Catalogue). With no photograph yet it is a dashed box to drop one on, with the shape and size
// asked for. With one it shows the picture the way the shop uses it: the 3:4 frame (ringed in amber when the picture is another shape), the round
// and square crops and the 40 px crop of the product group; then, when the picture is not 3:4, what that will do, the description (required, and
// read aloud), and Replace the photograph. The part without hooks beyond the drop highlight, so its markup can be tested.
export function PhotoCard({ imageUrl, size, state, name, sizeLabel, packaging, alt, altText, altLocked, altError, fileError, onFile }: CardProps) {
  const input = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const chip = photoStateChip(state);
  const advisory = size && state === "odd" ? notThreeByFour(size.width, size.height) : null;

  function drop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    onFile(event.dataTransfer.files[0]);
  }

  const crop = { name, size: sizeLabel, packaging, imageUrl, imageAlt: altText || name, decorative: true } as const;

  return (
    <FormCard
      title="The photograph"
      aside={
        <Chip tone={chip.tone} size="sm">
          {chip.word}
        </Chip>
      }
    >
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-label="Photograph file"
        onChange={(event) => {
          onFile(event.target.files?.[0]);
          event.target.value = "";
        }}
      />

      {imageUrl ? (
        <>
          <div className="mt-3.5 flex flex-wrap items-end gap-x-3.5 gap-y-4">
            <div>
              <div className="relative w-[168px]">
                <ProductFrame {...crop} decorative={false} ratio="3:4" />
                {state === "odd" ? <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-card shadow-[inset_0_0_0_2px_var(--color-amber)]" /> : null}
              </div>
              <div className={CAPTION}>3:4 — the shop frame</div>
            </div>
            <div>
              <div className="size-[84px] overflow-hidden rounded-pill">
                <ProductFrame {...crop} ratio="1:1" chips={false} />
              </div>
              <div className={CAPTION}>round</div>
            </div>
            <div>
              <div className="size-[84px] overflow-hidden rounded-card">
                <ProductFrame {...crop} ratio="1:1" chips={false} />
              </div>
              <div className={CAPTION}>square</div>
            </div>
            <div>
              <ProductFrame {...crop} thumb={40} />
              <div className={CAPTION}>40 px</div>
            </div>
          </div>

          {advisory ? (
            <div className="mt-3.5 flex items-start gap-2.5 rounded-card bg-amber-tint px-[15px] py-[13px]">
              <svg className="mt-0.5 flex-none text-amber" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="M12 7.5v5" />
                <path d="M12 16.4h.01" />
              </svg>
              <div className="text-[14px] leading-[21px] text-ink-2">
                <strong className="font-semibold text-amber">{advisory.lead}</strong> {advisory.rest}
              </div>
            </div>
          ) : null}

          <div className="mt-4">
            <TextField
              boxed
              label={
                <>
                  Photo description <span className="text-clay">· required</span>
                </>
              }
              placeholder="What is in the picture, for someone who cannot see it"
              hint={
                altLocked
                  ? "To change the description, replace the photograph: the two are saved together."
                  : "Plain words: “An amber dropper bottle and its printed box on a stone ledge.” Not the product name again."
              }
              error={altError}
              readOnly={altLocked}
              {...alt}
            />
          </div>

          <button
            type="button"
            onClick={() => input.current?.click()}
            className="press mt-3.5 inline-flex h-9 items-center rounded-pill border border-line-1 bg-paper px-4 text-[13px] font-medium text-ink transition-colors duration-(--t-state) ease-linear hover:border-ink focus-visible:focus-ring pointer-coarse:min-h-11"
          >
            Replace the photograph
          </button>
        </>
      ) : (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={drop}
          className={`mt-3.5 rounded-card border-2 border-dashed px-5 py-9 text-center transition-colors duration-(--t-state) ease-linear ${dragging ? "border-ink bg-paper-2" : "border-line-2"}`}
        >
          <div className="text-[15px] font-medium">Drop a photograph here, or choose a file</div>
          <div className="mt-1.5 text-[13px] leading-5 text-ink-3">
            JPG, PNG or WebP, up to 5 MB. Portrait, 3 wide to 4 tall. At least 1200 px on the short side.
          </div>
          <button
            type="button"
            onClick={() => input.current?.click()}
            className="press mt-3.5 inline-flex h-quiet items-center rounded-pill border border-ink bg-paper px-[18px] text-[14px] font-medium text-ink focus-visible:focus-ring pointer-coarse:min-h-11"
          >
            Choose a file
          </button>
        </div>
      )}

      {fileError ? (
        <p role="alert" className="mt-3 text-[13px] leading-5 text-clay">
          {fileError}
        </p>
      ) : null}
    </FormCard>
  );
}
