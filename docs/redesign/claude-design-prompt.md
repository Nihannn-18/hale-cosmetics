# Claude Design brief: Hale Cosmetics frontend redesign (v2)

Paste everything below the line into Claude Design, with these attachments:

1. The five template screenshots (hero, intro with two tiles, product carousel, mosaic of tiles, call-to-action band).
2. The owner's logo files: `logo.png` (dark) and `logo-white.png`.
3. `ProductPlate.dc.html` (the code-drawn product packshot the site shows for a product that has no photograph yet).
4. **The owner's first real product photograph** (Alpha Arbutin Serum: a box and an amber dropper bottle with blueberries, on white). The rest of the product photographs are still being taken, so the design must work with photographs like this one and also with the products that do not have one yet.

Files for these live in `design/claude-design/Landing page with 3D splash/` (the logos are in its `uploads/` folder).

**Revision 1 (2026-11-21) supersedes the product photograph rules in this brief.** The owner's real photographs are styled cream scenes in portrait 3:4 (Vitamin C Serum), not white-background packshots, and the headline capsule was dropped. Sections 8a, 8b (hero, plates, capsule) and every mention of a white frame, a contained picture or the capsule are replaced by `claude-design-revision-1.md` in this folder. If the brief is ever run again from scratch, apply that file's section C first.

---

## 1. The job

You are redesigning every screen of an existing website for **Hale Cosmetics**, a cosmetics and aesthetic salon in Sri Lanka. The site is finished, tested and working: a public website (online shop, consultation and treatment requests, order tracking, customer accounts) and a login-protected owner dashboard. **The redesign changes how it looks and how it moves. It never changes what it does.** Every screen, state, field, button and rule listed in sections 9 and 10 must survive.

The new look comes from a template I am attaching as five screenshots. **Match it as closely as you can in composition, proportions, spacing rhythm, type character, component shapes and motion feel**, so that someone comparing the two side by side sees the same design language and the same section structure. Then add two things the template does not have: **liquid glass components** (section 6) and **considered animation and smooth transitions on every screen** (section 7).

Design every screen on desktop (1440 px) and on a phone (390 px). The owner's dashboard also needs a tablet width (768 px).

The site must feel like a **modern, minimal shop that sells real, photographed products**: not generated posters, not illustrations of products. Real product photography has started to arrive (attachment 4 and section 8), so every place a product picture appears must be designed around photographs like it.

## 2. The reference: read the five screenshots like this

The screenshots are about 2000 px wide and the content column is about 86 percent of that, which matches a 1440 px browser with a 1240 px column. Sizes below are my estimates at 1440 px. **Check every number against the screenshots and correct me where I am wrong.**

**Screenshot 1, the hero.** A full-bleed dark photograph with soft diagonal window-blind shadows on the left. A **floating frosted-glass navigation pill** sits inset from the edges (about 22 px from the top, the full 1240 px column wide, about 70 px tall, fully rounded): the logo on the left, four centred links (the current one underlined), and on the right a Cart link with a bag icon and a count badge. Below it, at the left, a small frosted **eyebrow chip** ("Discover your Glow"), then a very large white headline, three lines, medium weight (about 500), tight tracking, 72 to 80 px, with an **inline capsule image** sitting between words (a fully rounded white capsule holding a cropped product picture). At the bottom right, a light-weight paragraph (about 20 px, weight 300, 360 px wide) and a **white pill button with a dark circular arrow** at its right end. At the bottom left, an overlapping stack of three small round pictures with a "+" circle and a two-line caption.

**Screenshot 2, the introduction.** White background. A tall portrait photograph with softly rounded corners on the left. On the right a large statement paragraph (about 36 px, weight 500, line height about 1.25, first line indented), and below it two tiles side by side: a light-grey rounded tile (small title, short paragraph, a **dark pill button with a white circular arrow**) and a photograph tile.

**Screenshot 3, the product carousel.** Light-grey background (about `#F5F5F5`). A centred small eyebrow line, then a large centred heading (about 56 px, weight 500). Three **white rounded cards** (radius about 16 px) in a carousel: a square product picture on a cool-grey studio backdrop, the product name in regular weight, the price below. On hover a **dark rounded bar** ("Shop Now") slides up over the bottom of the picture. **Round white arrow buttons** with a soft shadow sit at the far left and right.

**Screenshot 4, the mosaic.** White background, four tiles on a grid with equal gaps: a large photograph tile with a **frosted-glass caption panel** along its bottom edge and a round dark icon badge sitting on the panel's top edge; a **dark charcoal tile** with a white round icon, a title and a sentence; a photograph tile under it; a tall light-grey tile with a dark round icon, a very large thin numeral and a short paragraph.

**Screenshot 5, the call-to-action band.** A full-bleed photograph with a dark gradient. On the left a small eyebrow line, a large headline in two lines and the white pill button with its circular arrow. On the right three stacked rows, each a **white round icon badge** with a title and a one-line description in white.

**The system under it:** a geometric grotesque sans (it looks like Manrope) used at medium weight for headlines and light weight for body, in **sentence case with no tracked-out capitals**; a neutral palette of near-black, charcoal (about `#3A3A3A`), light grey (about `#F5F5F5`) and white, with no coloured accent; generous whitespace; large corner radii (cards about 16 to 20 px, photographs about 12 to 16 px, buttons and chips fully rounded); **pill buttons that end in a circular arrow icon**; soft shadows only on floating things.

## 3. How close, and what must not be copied

- **Match** the composition of each section, the proportions, the spacing rhythm, the type scale and character, the radii, the button and chip shapes, the glass navigation pill, the carousel and the mosaic, and the animation feel.
- **Do not reuse anything that belongs to the template:** its photographs, its text, its icons, its logo or script wordmark, its product names, its "Made in Webflow" badge. Everything on screen is Hale's own: the owner's logo, our copy, our product plates, our icons.
- Use **Hale's own sections and content** (sections 8 and 9). The template is a style, not a content source. Where the template shows something we cannot truthfully say or do, replace it as section 10 says.

## 4. The client, the audience, the tone

- **Business:** Hale Cosmetics and Aesthetics. Skincare products sold online (serums, sun care, whitening, blemish care, soaps, hair, body) and aesthetic treatments by request (Hydra Facial, Facials, Lip Blushing, and a consultation). Treatments are branded "Hale Aesthetic".
- **Audience:** women and men in Sri Lanka, mostly on phones, mostly first-time visitors from social media. The owner runs the dashboard on a laptop or a tablet and is not a technical person.
- **Tone:** calm, natural, premium, warm. Short, plain, benefit-led sentences in sentence case. English only. Prices are in rupees, written like "Rs. 2,000" or "Rs. 1,750.50". Times are Sri Lanka time, written like "11.00". Dates are written like "14 Nov 2026".
- **The one memorable thing:** the hero, a huge headline with the inline capsule picture over a dark full-bleed image slot, under a glass navigation pill. Keep everything else quiet and disciplined so that this carries.

## 5. The design system to produce

Deliver one **Design System v2** page that holds every token and component once, so that the code can be checked against it. Use clear tables of **name and value**.

- **Colour.** Neutrals sampled from the screenshots: ink (headings), charcoal (dark buttons and dark tiles), graphite (dark sections and the footer), light grey (section grounds and light tiles), a hairline grey, white. A muted text grey that is **at least 4.5 to 1 on white and on the light grey**. Three muted **semantic colours** used only for status: green (confirmed, paid, completed), amber (requested, unpaid, partially paid, waiting) and clay red (cancelled, void, errors). Each must be readable as text on white and on light grey. No other accent colour. (Product photographs and plates carry their own saturated colours, such as a blue, white and gold box: that is product, not interface. A neutral interface is what lets any packaging colour look right beside any other.)
- **Type.** One family. Use Manrope from Google Fonts, or a different geometric grotesque if it matches the screenshots better; say which and why. A monospaced face only for reference numbers (`ORD-000123`, `BKG-000045`, `HC-0007`). No serif, no script. A scale with sizes and line heights at 1440 px and at 390 px: hero display, h1, h2, h3, statement paragraph, lead, body, small, label, button, numeral, mono.
- **Spacing and layout.** A spacing scale, the 1240 px content column, section padding at both widths, grid gaps, breakpoints (390, 768, 1024, 1440).
- **Radius.** Small, medium, large, extra large, full.
- **Elevation.** None for flat surfaces; one soft shadow for floating things (drawer, dialog, toast, carousel arrows, glass).
- **Glass.** The tokens in section 6.
- **Motion.** The tokens and catalogue in section 7.
- **Icons.** One consistent thin-line set (about 1.5 px stroke, round caps) in round badges: bag, person, arrow, heart, leaf, check, search, close, menu, chevrons, calendar, clock, phone, WhatsApp, truck, hand and box. Say where each comes from.
- **Components, every state (default, hover, focus, active, disabled, loading, error):** primary pill button with circular arrow (white on dark, dark on light), secondary glass pill, text link with underline-draw, round arrow button, eyebrow chip, filter chips and pill tabs, text field, textarea, select, quantity stepper, switch, date grid and time buttons, search field, product card (with the real photograph; with the plate; loading; broken-image fallback; out of stock), service row, tiles (light, dark, photo, glass caption), status badges, order and booking stepper, table, dialog, cart drawer, toast, skeleton, empty state, error state with retry, tick, pager.

## 6. Liquid glass

Liquid glass means a translucent surface that blurs and brightens what is behind it, with a thin bright specular edge and a soft inner highlight, that reacts to the pointer and changes shape smoothly instead of snapping.

**Recipes to define as tokens** (tune the numbers by eye against the screenshots, and record the final values):

- `glass-dark` (over dark images): background `rgba(40,40,40,0.38)`, `backdrop-filter: blur(24px) saturate(160%)`, 1 px border `rgba(255,255,255,0.18)`, inset top highlight `rgba(255,255,255,0.25)`, soft outer shadow. The template's navigation pill is this.
- `glass-light` (over light grounds and photographs): background `rgba(255,255,255,0.55)`, `blur(24px) saturate(180%)`, border `rgba(255,255,255,0.6)`, inset highlight `rgba(255,255,255,0.8)`, soft shadow.
- A **specular edge**: a 1 px gradient border that is brightest at the top left and fades toward the bottom right.
- **Liquid behaviour:** a slow light sheen that follows the pointer across a glass surface on hover; the **active item in a glass pill or tab bar is a glass "lens" that glides to the item chosen** instead of jumping; a button squeezes slightly on press (scale about 0.97 on one axis, no bounce).

**Where glass is used:** the navigation pill, the eyebrow chip, the secondary hero button, the carousel arrow buttons, the caption panel on photographs, the icon badges over the call-to-action band, the cart drawer panel, dialogs, the "Added to cart" notice, the phone menu sheet, popovers, and, in the dashboard, only the top bar when the page has scrolled under it, dialogs, popovers and the notice.

**Where glass is never used:** body text areas, tables, form fields, invoice or order totals, and anything on a flat white ground where glass would be invisible. The dashboard is dense and quiet, so it gets the same pill buttons, radii and type but flat surfaces.

**Rules that keep it usable:**

1. **Text on glass must be at least 4.5 to 1 against the worst-case picture behind it.** Prove it: show each glass component over a very light and a very dark version of its image slot, and keep the tint high enough that both pass.
2. **Fallbacks, designed and shown:** a solid surface (about 92 percent opaque) when the browser has no `backdrop-filter`, and when the person asks for reduced transparency (`prefers-reduced-transparency: reduce`); the system colours in forced-colours mode.
3. **Performance:** at most three glass layers on screen at once, blur at most 28 px, and none inside a long scrolling list or table.
4. The focus ring must work on any background: a 2 px white ring with a 4 px dark ring outside it.

## 7. Motion and transitions on every screen

Give every screen a motion design, and write it down in one **motion catalogue** (what, trigger, duration, easing, what happens with reduced motion). Rules for all of it:

- **Easing** `cubic-bezier(0.22, 1, 0.36, 1)` for almost everything; a symmetrical `cubic-bezier(0.65, 0, 0.35, 1)` for things that slide in and then out. **No bounce, no spring overshoot, no decorative spin, no looping ornaments.**
- **Durations:** micro 160 to 200 ms, components 320 to 450 ms, drawers and dialogs 450 ms, section reveals 800 ms, hero sequence up to 1.2 s.
- **Reduced motion:** every movement becomes a 200 ms fade, nothing is hidden waiting to be revealed, the hero image and the splash do not move. Say what the still version looks like.
- Say for each effect whether it needs only CSS (transitions, keyframes, scroll-driven animation, the View Transitions API) or also JavaScript (an `IntersectionObserver`, pointer tracking). The site is Next.js with Tailwind; there is no animation library, so prefer CSS.
- Prototype the motion so I can play it.

**The catalogue must cover at least:**

- **Page load (landing):** the glass navigation pill drops in (12 px, fade, 600 ms); the hero image settles from a 1.08 zoom over 1.8 s; the eyebrow chip fades up; each headline line slides up out of its own mask (900 ms, 110 ms apart); the inline capsule opens from nothing to full width; the paragraph, the buttons and the bottom-left caption follow, 100 to 200 ms apart.
- **Scroll:** every section after the hero fades and rises 24 px the first time it is 8 percent inside the screen (800 ms); photographs reveal with a rounded clip wipe and a slight 1.06 to 1 zoom; children of a grid stagger 70 ms apart; the hero image drifts a few percent slower than the page (subtle parallax); numerals count up; the mosaic tiles arrive in sequence.
- **Scroll effects (modern and restrained: native scrolling, never scroll-jacking):**
  - a thin progress line along the bottom edge of the navigation pill; the pill hides when scrolling down and returns when scrolling up;
  - the hero image scales down and dims a little as it scrolls out of view;
  - **the statement paragraph in the introduction lights up word by word as it passes through the screen** (each word goes from 30 to 100 percent as it crosses the middle of the viewport);
  - sections **stack**: the call-to-action band slides up over the section above it, which settles back slightly;
  - photographs move a few percent inside their clipped frames (parallax) and the page ground eases from light to dark as the dark band arrives;
  - the product carousel is scroll-linked as well as draggable;
  - optional, shown as a **variant** with your recommendation on whether to keep it: a **pinned showcase** after the carousel, where one featured product's photograph stays in place and swaps as the copy beside it changes with the scroll (real catalogue products only);
  - a glass back-to-top button appears after two screens of scrolling.
  Prefer CSS scroll-driven animation (`animation-timeline: view()` and `scroll()`) with an `IntersectionObserver` fallback. Reduced motion turns all of it off, and nothing stays hidden without scripts.
- **Navigation pill:** it condenses when the page scrolls (shorter, stronger blur, a little more opaque) and the active link's glass lens glides between links. Show the open and closed phone menu: a full-height glass sheet whose links stagger in.
- **Buttons:** on hover the circular arrow badge turns 45 degrees while the arrow slides out at the top right and a second arrow slides in from the bottom left (400 ms); the primary hero button leans a few pixels toward the pointer (at most 3.5 px); press squeezes. Text links draw their underline from left to right (240 ms).
- **Product card:** the picture eases to a 1.04 zoom (600 ms), the "Add to cart" bar slides up over the picture (320 ms; always visible on touch screens), the card lifts 4 px; the price counts up from nothing the first time the card is seen.
- **Carousel:** scroll-snap with drag and inertia, the arrow buttons disable at the ends, a thin progress line under it, the card in the middle sits at full size and its neighbours a little smaller.
- **Fields:** a line grows from the centre on focus; errors appear with a fade and a 4 px rise, never a shake. Date grid: days stagger in by row, the chosen day is a glass lens that glides, the times slide in.
- **"Added to cart" notice:** a glass pill slides in from the top right (450 ms) with a hairline that shrinks over its three seconds.
- **Cart drawer:** a glass panel slides in from the right (450 ms) over a dimmed page, its lines stagger in (70 ms); a quantity change rolls the number (200 ms); removing a line collapses its height (300 ms); the subtotal tweens.
- **Dialogs:** scale from 0.96 and fade (320 ms) over a blurred backdrop; close reverses.
- **Loading:** a shimmer skeleton for the shop grid, the account lists and the dashboard tables (1.9 s loop is the one allowed loop).
- **Route changes:** the public site cross-fades between pages (old page out in 300 ms, new page in with a 12 px rise in 450 ms); the header stays put; **a product card's picture morphs into the product page's picture** (a shared-element transition). The dashboard only fades (200 ms).
- **Stepper (order and booking status):** the line fills to the current step with a glide (700 ms) when the page opens.
- **Confirmation screens:** the tick draws itself as a line (700 ms) and then one soft ring spreads once.
- **Splash (landing only, once per browser session, skipped by a click or any key, never with reduced motion):** keep the existing four-second sequence and timings (cover; bottle intro; the HALE logo draws in at 2.1 s; the cover splits open from the middle at 3.1 s over 900 ms; gone at 4.0 s) but restyle the cover in the new palette, with the white logo.
- **Dashboard:** restrained. Pill tabs with the gliding lens, row hover tints, dialogs and the notice as above, tile numbers on the Overview tick up in 600 ms, calendar blocks lift 2 px on hover. No reveals on tables, no parallax, no 3D.

## 8. Imagery: the rules that change how the template is copied

### 8a. The owner's real product photographs (attachment 4)

The owner has sent the first real product photograph and will send the rest as she finishes photographing them. **Design every product picture around photographs like this one.**

**What the photograph is:** a studio packshot on **pure white**, nearly square (about 15:16): the printed box standing at the back left, the amber dropper bottle with a gold collar and white bulb in front at the right, blueberries, leaves and water drops at the bottom left, a soft reflection on the floor. The subjects run almost to the edges of the frame. The box is royal blue, white and gold; the other products will have other packaging colours.

**What follows from it:**

- **The picture frame is white**, not the template's grey backdrop (a white-background photograph in a grey frame shows a white rectangle). Product cards are **white cards on a light-grey section ground**, as in the template's carousel, with the photograph sitting directly on the card's white and, if the frame needs definition, a 1 px hairline around it. Say which you choose and show it.
- **Never crop the packaging.** The frame shows the whole photograph (contained, not covered) with about 6 percent padding all round. Cards use a 1:1 frame; the product page uses a larger frame (propose 1:1 or 4:5). The hover zoom is small (1.03) so it can never cut anything off.
- **Every product has a different packaging colour,** so the interface stays neutral and never takes a tint from a product. Show the shop grid with several different packaging colours side by side (invent the other packs as plain coloured boxes) to prove the neutral interface holds.
- **Text printed on the packaging belongs to the product** and stays exactly as photographed. All of the site's own text stays real text beside the picture, and every photograph has a description (alt text).
- **Mixed grids.** Until every photograph arrives, a grid mixes real photographs and plates. **Redraw the plate on the same white frame, with the same light, floor shadow and scale**, so that a photograph and a plate sit side by side as one family. Show the shop with one real photograph and the rest plates, and again with photographs everywhere.
- **Small sizes.** The picture must still read at 64 px (cart drawer, cart lines, order summary), at 48 px as a round thumbnail (centre the crop on the bottle) and at 40 px in dashboard tables. Show each.
- **Other states:** a shimmer while the picture loads, a broken-image state that falls back to the plate, an **Out of stock** glass chip on the picture's corner (the photograph stays in full colour), and a product with no photograph yet (the plate).
- **Where these photographs also appear:** product cards, the landing carousel, the product page, the cart drawer and cart lines, the checkout and confirmation summaries, the account's order rows, the round thumbnails in the hero, a product tile in the landing mosaic (the photograph on a white or light-grey tile with a glass caption), the inline capsule in the hero headline (white capsule, white-ground photograph, so it sits seamlessly), and the dashboard's product list and form.
- **The dashboard's photo upload field** guides the owner to take photographs like this one: the whole pack and bottle visible, a plain white background, soft even light, 2000 px or larger, nearly square; props such as fruit are fine if they do not hide the label. The upload shows the whole photograph in the white frame (not a square crop), asks for a **photo description** (required) and shows the same frame the shop will use.

### 8b. Everything else

- **No photographs of people anywhere, and no drawings of faces** (the owner's product photographs show products only). Do not add any photograph of your own: the only real photograph is attachment 4, and every other large picture is a photo slot.
- **Photo slots.** Everywhere the template shows a large lifestyle photograph (people), design a **photo slot**: a rounded frame with a warm-neutral gradient, fine grain, soft diagonal window-light shadows (like the blind shadows in the template's hero), and an abstract lifestyle composition made from gradients, light, water ripples and botanical silhouettes (lotus, aloe, coconut leaf), never people. Give the slots four shapes: full-bleed (16:9 on desktop, 4:5 on a phone), portrait 3:4, landscape 4:3 and square. Mark each one in the prototype with a small removable label ("Photograph, supplied by the owner") so it is clear that a real photo replaces it without any change to the layout.
- **Hero.** The hero's image slot is a dark, warm-charcoal studio backdrop with the **amber dropper bottle** (the existing 3D scene; in the prototype use the dropper from `ProductPlate.dc.html`) placed right of centre, where the model is in the template, so that the headline on the left stays readable. The real photographs have a white background, so they do not fill the dark hero: the hero keeps the bottle on the dark slot, and the real photographs appear in the capsule, the thumbnails and the shop sections. A lifestyle photograph can replace the whole slot later.
- **Plates** are the stand-in for a product with no photograph yet: a clean studio packshot drawn in code, now on the **same white frame** as the real photographs (section 8a). Show all five packaging types (dropper, jar, tube, soap, oil bottle). The real bottle in attachment 4 is an amber dropper with a gold collar and a white bulb, which is the dropper plate's design, so the dropper plate should look as close to it as you can.
- **The inline headline capsule** holds a crop of the real bottle from attachment 4 (a plate crop only if the photograph is missing).
- **Logo.** Use the owner's `logo.png` on light and `logo-white.png` on dark or on glass over dark. Do not redraw, recolour, outline or animate the logo's shape (the splash draws it in with a wipe, as it does now).

## 9. Every screen to design (all states are required)

Show each one at 1440 px and at 390 px unless it says otherwise. Group them in the prototypes with a switcher at the top, as a design system would, so I can click through every state.

### Public site

**Shell.** Header (top of page over a dark hero; scrolled and condensed; over a light page; the phone menu open). Cart drawer (empty: "Add a serum to get started."; with lines; loading prices; prices could not load). "Added to cart" notice. Footer (logo, shop categories, links to Treatments, Consultation and Track an order, phone and WhatsApp, email and address only when set, a small "Owner sign in" link). 404 page.

The navigation is **Home, Shop, Treatments, Consultation, Track order**, plus an account icon and the cart with its count. There is no blog, no "Our story" page and no "Pages" menu.

**Landing page `/`** (the template's five sections, in this order, mapped to Hale):
1. Hero (screenshot 1): eyebrow chip, headline with the inline capsule, a paragraph from the brand line "Elevating your natural beauty through advanced, personalized aesthetic treatments and expert skincare" (shortened to about 25 words), primary button "Shop skincare", secondary glass button "View treatments". In place of the template's face stack and "Trusted by" claim: three overlapping round thumbnails of real catalogue products (cut from the real photograph where there is one, from the plate where there is not), a "+" circle and a two-line caption built from real data (for example "15 products" and "in the shop now"; the number comes from the catalogue).
2. Introduction (screenshot 2): a portrait photo slot, a statement paragraph about Hale in two or three sentences (your own wording in our tone), a light tile about the consultation ("A consultation comes first." with a dark pill "Request a consultation") and a photo slot tile.
3. From the shop (screenshot 3): eyebrow "Shop our favourites", heading, a carousel of up to four in-stock products (plate, name, size, price with the count-up, the "Add to cart" bar), arrows.
4. Hale Aesthetic (screenshot 4): the mosaic with a large photo-slot tile and a glass caption, a dark tile, a photo-slot tile and a light tile. It carries the treatments: the consultation and up to six services from the catalogue (name, price, duration; each opens its page, the consultation opens the request form). You may reshape the four tiles to hold them, but keep the mosaic's rhythm.
5. Call-to-action band (screenshot 5): the full-bleed image slot with three glass-badge rows built only from facts the system guarantees: consultation comes first; pay by cash or bank transfer; delivery or collection. Then, still on the landing page: a **WhatsApp** band ("Ask on WhatsApp", with the shop's phone number) and **Visit us** (address, email and opening hours, each drawn only when the owner has set it; the whole section is left out when there is neither an address nor hours), then the footer.

**Splash** as in section 7.

**Shop `/shop`.** Heading, search field, category chips (All, Serums, Sun care, Whitening, Blemish care, Soaps, Hair, Body), the product grid in the carousel card style (white cards on the light-grey ground and a white picture frame, section 8a; show it with a mix of real photographs and plates, and again with photographs everywhere). States: loading (skeleton cards), ready, **no results** (with a way to clear the filter), **error** (with Try again). Paging when the list is long.

**Product `/shop/[id]`.** The real photograph (or the plate when there is none yet) in a large white frame, shown whole and never cropped, with the picture entering by the shared-element morph from the card; name, price, size and category, a short benefit line, "How to use", quantity stepper and "Add to cart", an "Ask on WhatsApp" link. States of the buy area: ready, adding, **out of stock** (disabled, says so), **the most you can order of this** (message beside the button), **your cart is full** (message beside the button). Product not found.

**Cart `/cart`.** Lines (picture, name, size, unit price, stepper that can go to nothing, line total), subtotal, "Delivery calculated at checkout.", Checkout. States: empty, a line whose product is no longer available, prices could not load.

**Checkout `/checkout`.** Full name, Phone number, Email; **Delivery or Collection** (Delivery adds an address field and the delivery fee; Collection says "No delivery fee"); payment preference **Cash or Bank transfer** (there is no card form: the site takes no online card payments); a notes field; the summary (lines, subtotal, delivery fee, total) with **every amount supplied by the server**; "Place order". States: field errors next to each field, sending (button holds), too many attempts, server error.

**Order confirmed `/checkout/confirmed`.** The tick, "Order placed", the reference in mono, the status chip, what was ordered, the **bank transfer details box** (only when bank transfer was chosen and the details are set; otherwise "We will call you with the bank details."), "Track this order", "Continue shopping".

**Track an order `/track`.** A form (reference and phone number, "Find my order"). Results: a found **order** card (reference, "Placed 08 Nov 2026 · Rs. 13,950", the stepper); a found **booking** card for `BKG-` references (reference, what was asked for, status chip, a sentence, the confirmed time once there is one); the not-found box. The stepper shows only the steps an order can pass: Placed, Confirmed, then **Ready for a collection order or Dispatched for a delivery order, never both**, then Completed; a cancelled order ends in a clay Cancelled step with its date. Show a delivery order, a collection order, a cancelled order and a booking.

**Treatments `/treatments`.** The Consultation row and the treatment rows (name, short description, price, duration), each a link.

**Treatment `/treatments/[id]`.** Back link, picture slot, name, price and duration, "What it is", "What happens next" ("You request a time. We check the diary and confirm by phone."), and the **consultation gate box in every state:** *open* (green: "You are eligible for this treatment", "Consultation completed 28 Oct 2026 — outcome: suitable. Choose a date and time and we will confirm it.", "Request this treatment"); *locked* (amber: "A consultation comes first", "Request a consultation"); *follow-up needed* ("Another consultation comes first"); *withdrawn* ("A new consultation comes first"); *not suitable* ("This treatment is not available to you", with the phone number to talk it through, no button); *visitor not logged in* (locked, with "Already had your consultation? Log in"); *could not check* (says so, neither open nor locked).

**Treatment request `/treatments/[id]/request`.** The booking form for a treatment: date, time, "What would you like help with?", "Requesting as Name (email)", "Send request".

**Consultation request `/consultation`.** Guest fields (Full name, Phone number, Email) or, for a logged-in customer, "Requesting as Name (email)"; "What would you like help with?" (optional, 1000 characters, show the counter); the **Preferred date grid** (28 days from the Monday of this week, days before today disabled, the first of each month drawn with its month name, a caption saying which months are shown); six **Preferred time** buttons (9.30, 11.00, 12.30, 14.00, 15.30, 16.30; none is ever marked "taken"; on today a time that has passed is closed); "Send request" with "Nothing is reserved until we confirm."; states: sending, field errors beside the field, a problem with the time under the times, a general error above the button.

**Request received `/consultation/sent`.** The tick, "Request received", "This is not a booking yet — we will confirm it by phone.", the reference in mono, the chip "Awaiting confirmation", four lines (Service or Treatment; Requested date; Requested time; Practitioner: "Assigned on confirmation"), "Track this request".

**Account.** Log in and Create an account: a split layout (form on one side; on the other a calm glass-framed panel holding the amber dropper bottle, and on a phone a short banner of the same above the form). Account overview with two tabs, **Orders** and **Bookings** (rows with reference, summary, date, total and status chip; empty states "No orders yet" and "No bookings yet", each with a button; Newer and Older pager). Order detail page (the Track card for the customer's own order).

### Owner dashboard

Same design language, denser and quieter, **keeping each screen's layout, columns, fields and buttons exactly as they are** (they were checked with the owner). Change the surfaces, type, radii, pill buttons and chips, the status colours and the motion.

**Shell.** Side menu (Overview, Appointments, Calendar, Orders, Products, Services, Raw materials, Invoices, Customers, Sign out) with the gliding active lens; a top bar with the page's title as its heading; on a phone the menu becomes a row above the page. Owner sign-in page (calm panel with a still composition of product plates and a lotus; no 3D). Dashboard 404. A "could not load" state with Try again.

**Overview.** "Needs your attention": five tiles in one hairline box (appointment requests waiting, orders waiting, low-stock materials, unpaid invoices with the amount outstanding, today's confirmed appointments), each tile a link to its page; Today's appointments; Low stock.

**Appointments.** Inbox: status pills (All, Requested, Confirmed, Completed, Rejected, Cancelled), type pills (All type, Consultation, Treatment), table (reference, customer, type, time asked for, status chip), a waiting request tinted, "Nothing in this view" empty state, pager. Detail: back link, reference, "Service — Customer", "Requested 14 Nov 2026, 11.00 · 0771234567", status chip, the buttons the appointment's state allows (Confirm; Reschedule; Mark completed; Reject; Cancel) and "Message on WhatsApp"; the consultation **outcome panel** (Suitable, Not suitable, Follow-up needed; private notes; "Save outcome"; a clay "Revoke consultation eligibility" that asks for a reason; the recorded outcome shown afterwards; for a treatment, whether the customer may request treatments); History; a Customer block. **Five dialogs:** Confirm and Reschedule (date, time, staff or room; the **clash message** in a clay box: "… is already booked from 11:00 to 12:00. Choose another time or resource."), Reject and Cancel (a reason is required), Mark completed (asks nothing).

**Calendar.** View pills (Week, Day, Month) and Previous, Today, Next. The week grid (a 62 px hour column, Monday to Sunday, rows from 9.00 to 17.00 plus any hour outside that range that holds an appointment; each appointment a green block with customer, service and time; two at once stack in the cell), the day view (one column) and the month view (day cells with the first three appointments as small lines, "+N more", faded neighbouring months, today tinted). Empty week message.

**Orders.** List (status pills All, Placed, Confirmed, Ready, Dispatched, Completed, Cancelled; table reference, customer, date, total, status; narrower than 900 px the date moves under the name). Detail: reference, customer, "Placed 08 Nov 2026 · Delivery · Bank transfer", the stepper, the lines and totals, the customer's phone, email, delivery address and notes, a button for each move allowed next (Confirm order, Mark ready, Mark dispatched, Mark completed), "Cancel order" (outline, with a confirmation dialog in clay), "Message on WhatsApp", **Create invoice** (a dialog with an optional discount), and once an invoice exists a "View invoice HC-0007" link with its status chip.

**Products and Services.** Lists and the new and edit forms. Product form: name, size, category, packaging, price, description, in-stock flag, active switch, photo upload (JPG, PNG or WebP, a preview showing the whole photograph in the shop's white frame, **required photo description**, and the photo guide beside the field from section 8a: whole pack and bottle visible, plain white background, soft even light, 2000 px or larger, nearly square). Service form: name, description, price, duration, active switch.

**Raw materials** (five tabs). Materials (name, unit, in hand, minimum, unit cost, last purchase; a low material tinted amber with its quantity in clay), Movements (purchases and manual adjustments only, paged), Low stock (a sand-style box with a counted heading), **Monthly report**, Suppliers. Dialogs: Record purchase (material, date, quantity, **total cost**, supplier), Manual adjustment (material, change, **a required reason**), New and Edit material (name, unit, minimum, supplier, optional opening stock, a switch to turn it off), New and Edit supplier. The **Monthly report** is titled **"Raw material purchase expenditure"** and says plainly that it holds no profit or cost-of-goods figure; month pills (this month and the two before), a table of material, last month, this month and change (more spent in clay, less spent in green, "No change" quiet) ending in a **Total spend** row; no quantities.

**Invoices.** List (search; status pills All, Unpaid, Partially paid, Paid, Void; table invoice number in mono, customer, issued, total, balance in clay or a dash, status chip). Detail: back link, number in mono, customer name large, "Issued 08 Nov 2026 · Order ORD-000123", status chip, "Record payment", "Void", "View PDF", the note "The document and its payment status are separate. Voiding the document does not delete recorded payments.", **Totals** (subtotal, discount, delivery, total, paid in green, balance due in clay) beside **Payment history**, the lines, the void reason. Dialogs: Record a payment (amount filled with the balance, method Cash or Bank transfer, date, reference) and Void this invoice (a required reason, clay button). The printed A4 invoice is **not** part of this redesign; leave it out.

**Customers.** List (search; customer, phone, orders, bookings, consultation chip: Eligible green, Consultation needed amber, Not suitable clay), detail (name, contact line, the eligibility line "Eligible — consultation 28 Oct 2026, suitable", Orders and Bookings side by side, each row a link).

## 10. Rules the design must keep (they are the business, not the style)

**Content the template shows that must not appear, or must change:**
- No "Trusted by 5k+ people", no percentages or customer counts, no testimonials, no star ratings or reviews, no awards, no "since 20XX", no invented delivery or reply times. Numbers on screen come only from real data (a product count, a price, a date).
- No blog, no wishlist, no compare, no countdown offers, no loyalty or points, no newsletter pop-up, no online card payment form, no profit figure anywhere.
- No medical or result claims. The Minoxidil Serum is labelled neutrally ("hair growth support"); whitening products are described neutrally.
- Truthful trust points only: a consultation comes first; payment is cash or bank transfer; delivery or collection; the owner confirms every booking.
- Product photographs show the real packaging. Do not retouch, recolour, restyle or add text to a product photograph, do not crop the packaging, and do not draw product pictures that imitate a photograph where a real one exists.
- Address, opening hours, email, bank details, social links and the invoice footer are the owner's to supply: design the places for them, draw each only when it is set, and never invent them.

**UI rules:**
- A requested booking is visibly **pending** (amber, "Requested", "Awaiting confirmation") and never looks confirmed until the owner confirms it.
- The treatment request screen explains clearly that **a consultation comes first**.
- Status words are exact and in sentence case: Orders: Placed, Confirmed, Ready, Dispatched, Completed, Cancelled. Appointments: Requested, Confirmed, Completed, Rejected, Cancelled. Invoices: Unpaid, Partially paid, Paid, Void. Consultation: Suitable, Not suitable, Follow-up needed. The invoice document and its payment status are shown separately.
- **Prices and totals are always supplied by the server**; no screen adds anything up. Prices are shown as "Rs. 2,000".
- The site sends no emails or texts. The customer checks status with a reference number, and the owner has a "Message on WhatsApp" button that opens a pre-filled chat. Never write "the customer is told" or "we will email you". Rescheduling keeps an appointment Confirmed with the new time.
- A guest can order and request a consultation without an account; a treatment request needs a logged-in customer.
- Reference formats: `ORD-000123`, `BKG-000045`, `HC-0007`.
- Where the template and these rules disagree, these rules win. If a screen or state is missing from this brief, **ask me; do not invent a feature.**

## 11. Accessibility and responsiveness (a floor, not a goal)

- WCAG 2.2 AA: text contrast at least 4.5 to 1 (3 to 1 for text of 24 px and up), including **on glass over the worst-case image**; visible focus on everything (the ring in section 6); every input has a visible label; real text, never text baked into an image; alt text on every image.
- **44 by 44 px touch targets** on touch screens (the pill buttons, chips, steppers, date and time buttons, arrows, the menu button, table row actions). A mouse may have smaller controls.
- Responsive from **360 px** with no sideways scrolling. Show the phone version of every public screen and the dashboard on a phone (menu as a row above the page) and on a tablet.
- Reduced motion and reduced transparency are designed states, not afterthoughts (sections 6 and 7). The site must work without JavaScript: content is never hidden waiting for an animation.

## 12. What to deliver

The same kind of handoff as the first design round: **clickable prototype pages whose inline styles hold the exact values** (hex colours, pixel sizes, font settings, easing), so that they can be read mechanically and compared with the code.

1. **Hale Design System v2**: every token as a name and value table; the type specimen at 1440 and 390; the glass recipes over light and dark with their fallbacks; every component in every state; the icon set; the motion catalogue with playable examples.
2. **Hale Landing v2**: the landing page with the splash, desktop and phone, with the scroll choreography working.
3. **Hale Public Screens v2**: a switcher at the top that moves between every public screen and state in section 9, desktop and phone.
4. **Hale Dashboard v2**: a switcher for every dashboard screen, dialog and state in section 9, desktop, tablet and phone.
5. **ProductPlate v2**: the plate redrawn on the white frame so it matches the real photographs (section 8a), with all five packaging types, and a **product picture sheet** showing one product in every state: real photograph, plate, loading, broken image, out of stock, and at 64, 48 and 40 px.
6. A short **notes page**: what you changed from the template and why, every placeholder (photo slots, copy) that must be swapped, and a list of anything you were unsure of or left out.

Use the same file naming pattern with "v2" so they can sit beside the first round.

## 13. How to work

1. **Study first.** Write a short analysis of the five screenshots (grid, spacing, type, radii, glass, motion) and correct any estimate in section 2 that the screenshots disprove.
2. **Plan, then check the plan.** Propose the tokens and the section mapping, then check them against the screenshots and against sections 8 and 10. If any part reads like a generic template rather than this brief, change it and say what you changed.
3. **Build the Design System page first**, then the landing page, then the public screens, then the dashboard.
4. **Compare each finished section with its screenshot, side by side,** and close the gaps in spacing, size and radius before moving on.
5. **Use the attached product photograph in every place a product picture appears** (shop card, carousel, product page, cart drawer and lines, summaries, thumbnails, dashboard table and form), and judge the design with it. A design that only looks good with plates or with an imagined photograph is not finished.
6. **Test the glass** over the lightest and darkest versions of every image slot, with and without `backdrop-filter`, and with reduced transparency.
7. **Critique before you hand over:** one memorable thing (the hero), everything else quiet; remove anything that does not serve the brief.
8. **When something is missing, ask. Do not invent features, copy claims or screens.**
