---
name: hale-product-imagery
description: Use when showing, uploading or generating product, treatment or hero imagery for the Hale Cosmetics site, including product tiles, product detail galleries, the 3D bottle and image upload fields.
---

# Hale product imagery

## Why this exists
The owner's current product pictures are AI-generated posters with baked-in text, faces, busy backgrounds and a different colour scheme per product. They look inconsistent and cannot be read by screen readers. Do not use those posters as product images on the site.

## Approach
1. **Every product has an optional `image_url`** (object storage; see the images row of the stack table). The product tile and gallery must look finished with or without a photo.
2. **No photo yet: render a "product plate".** A shared `ProductPlate` component draws a clean, consistently lit packaging render from three inputs: packaging type, category tint and product name. Packaging types: amber dropper bottle with gold collar and white bulb (serums), jar (creams and butters), soap bar with box, hair-oil bottle, sunscreen tube or jar. Same light direction, same plinth and soft shadow for all. The product name is real text laid over the label area, not part of an image.
3. **Photo exists: swap it in** with no layout change. Tile and gallery use a fixed square (1:1) or 4:5 frame with `object-fit: contain` on a plain tonal background.
4. **Static output:** plates may be rendered once to WebP at build time for the shop grid (fast) and used as live 3D only on the hero and the product detail page.
5. **No human faces anywhere** until the owner supplies real photographs. Lifestyle visuals use macro texture, water, botanical shapes and light, built in code or gradients.

## Photo guide for the owner (put in the handover pack)
Product only, front label sharp and readable, plain white or sand background, soft window light from one side, 2000 px square or larger, shot straight on plus one 45 degree angle, no hands, no props, no filters. Phone photos are fine with a light box.

## Dashboard upload field
Accept JPG, PNG or WebP up to a set size; show a crop to square; store the URL only; require alt text; show the guidance above beside the field.
