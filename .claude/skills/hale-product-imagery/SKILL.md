---
name: hale-product-imagery
description: Use when showing, uploading or generating product, treatment or hero imagery for the Hale Cosmetics site, including product frames and plates, stock stand-in photographs, crops and image upload fields.
---

# Hale product imagery (v2)

The rules are in `docs/04-design-and-brand.md` section 3; the pictures are in `design/claude-design-v2/DS-v2-Pictures.dc.html`; file names, sources and photographers are in `design/claude-design-v2/photo-credits.md`. This replaces the first round's white square frame, `object-fit: contain` and "no faces" rules.

In code: `ProductFrame` (the picture and its crops, thumbnails and states), `ProductPlate` (the plate), `Photo` (a stock photograph in a slot) and `lib/photos.ts` (the stock photographs, their alt text, focal points and credits), all in `frontend/src/components/ui/`.

## Why this exists
The owner's old product pictures are AI-generated posters with baked-in text and a different colour theme per product: do not use them. Her first sample (Alpha Arbutin Serum on white) is withdrawn. The standard is her Vitamin C Serum photograph: a styled cream set, not a packshot.

## The standard
1. **Every product photograph is shot the same way:** portrait 3:4 (about 896 x 1200 px, at least 1500 x 2000 for new ones), cream wall and floor, soft window light, a pale stone plinth, bottle on the left and box on the right, centred in the lower half, ingredient props at the base. Only the packaging colours and props change.
2. **The frame is the photograph.** A 3:4 frame filled edge to edge (`object-fit: cover`), clipped by the card's 8 px radius. No white mat, no padding, no hairline. The name, size and price sit below on white.
3. **Crops stay inside the safe box** (x 25 to 75 percent, y 35 to 85 percent; the product group fills about x 29 to 72, y 38 to 82). 3:4 shows everything; 4:5 trims only the top; 1:1 trims top and bottom, centred about 62 percent down; at 64, 48 and 40 px (drawer, cart lines, order summaries, round thumbnails, dashboard tables) crop to the product group (about 1.7 times zoom centred 50 percent across, 60 percent down). Wide frames never hold these photographs.
4. **No photograph yet: `ProductPlate`.** Redrawn on the same cream set, same 3:4 frame, bottle and box at the same place and scale as the photograph, no props. Packaging types: `DROPPER`, `JAR`, `TUBE`, `SOAP`, `OIL_BOTTLE`, each with its box. The name is real text on the label. A mixed grid (some photographs, some plates) is normal.
5. **States:** cream shimmer while loading; a broken picture falls back to the plate; "Out of stock" is a glass chip on the corner and the photograph keeps its colour; hover zooms 1.03 inside the clip and the "Shop now" bar covers at most the bottom 12 percent.
6. **The interface stays neutral.** Oranges or blues in a photograph never tint buttons, chips or accents.
7. **Sizes and prices come from the product record,** never from the picture (the Vitamin C bottle says 15 ml, its box 18 ml).

## Stock stand-ins
Until the owner sends her own salon photographs, the landing page, consultation and treatment pages and the sign-in pages use the stock photographs in `photo-credits.md` (free Pexels and Unsplash pages only; licences are checked before launch). They share one tone (`--photo-tone`); **the owner's product photographs are never graded** (`--photo-tone-owner: none`). People are allowed in them, calm and unspecific, never captioned or described as a customer, a team member, a result or the salon's own room, and never before and after. The hero is a photograph only: no drawn or 3D product in it. Every photograph has alt text; glass captions over photographs keep text at 4.5 to 1 against the worst pixel.

## Owner's shooting guide (put beside the upload field and in the handover)
Portrait 3:4; the same cream wall, light and plinth every time; bottle left and box right, centred with space above; props at the base but never across the label; at least 1500 x 2000 px; JPG, PNG or WebP; nothing added over the picture.

## Dashboard upload field
Accept JPG, PNG or WebP up to the size limit; store the URL only. The preview shows the 3:4 frame the shop uses with the round and square crops beside it. The photo description (alt) is required; the API already rejects a blank one (`@NotBlank`, at most 200 characters). A photograph that is not 3:4 gets the advisory "This photograph is not 3:4. The shop will cut its edges. Crop it to 3:4 before uploading."; the owner may still save.
