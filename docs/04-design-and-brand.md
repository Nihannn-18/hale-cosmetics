# Hale Cosmetics: Design and Brand

Direction for every screen, public site and owner dashboard. The screens were produced in Claude Design; the exported handoff is in `design/claude-design/` (reference only, not production code). When this file and the exported prototype differ, ask before choosing.

## 1. Brand

- **Logo:** keep the existing Hale logo exactly as it appears in the current designs and on the owner's site. Do not redraw, recreate, or recolour it. Use the owner's supplied files (dark and light versions). The header logo slot is a single swappable asset.
- **Business name:** the site calls it "HALE COSMETICS & AESTHETICS" and the notes say "Hale Cosmetics and Aesthetic Beauty". Confirm the official name with the owner. Treatments are branded "Hale Aesthetic".
- **Tone:** calm, natural, premium, warm, short benefit-led copy. Tagline for hero or about copy: "Elevating your natural beauty through advanced, personalized aesthetic treatments and expert skincare."
- **Contact placeholder:** phone 0777654756 (from the owner's flyers). Address, hours, email, and social accounts are placeholders until confirmed.

## 2. Visual language

| Aspect | Direction |
| --- | --- |
| Overall | Modern, minimal, premium. Generous whitespace, thin hairlines, restrained colour |
| Background | Warm ivory (about `#FAF6EF`) |
| Text | Deep espresso or charcoal (about `#2A2420`) |
| Surfaces | Soft sand and blush tints |
| Accent | Muted champagne gold (about `#B8934A`) |
| Success | One deep forest or sage tone |
| Headings | Large editorial serif |
| Body and UI | Clean sans-serif; small uppercase letter-spaced navigation |
| Script | A handwritten script used sparingly for one accent line (for example "Beauty inspired by real life") |
| Buttons | Solid dark primary with arrow, underline-draw secondary links |
| Avoid | Stock-template gradients, wishlist/ratings/compare icons, countdown offers |

Colour values are estimates from screenshots, not read from a stylesheet; confirm from the logo files or with the owner. Design light first; dark mode is optional. Tokens live in the Tailwind config and CSS variables; never hard-code hex values in components.

Two moods, one system: the public site is airy and editorial; the owner dashboard is denser, task-first, and quiet, using the same colours, type, and components, with no 3D.

## 3. Product imagery: the product plate system

The owner's current product pictures are AI-generated posters with text baked into the image, faces, and a different colour theme per product. They cannot be read by screen readers and make a grid look inconsistent. **Do not use them as product images.**

1. Every product has an optional `image_url` and a `packaging_type`.
2. With no photo, a shared `ProductPlate` component draws a clean studio-style packshot in code. Same light from the upper left, same plinth and soft contact shadow, a tonal background taken from the category colour (the map is `frontend/src/lib/plate.ts`, decided 2026-11-09). The product name is real text on the label.
3. Packaging types: `DROPPER` (amber glass bottle, gold collar, white bulb: serums), `JAR` (white jar with gold lid: creams and butters), `TUBE` (sun care), `SOAP` (bar with simple box), `OIL_BOTTLE` (slim amber bottle: hair oil).
4. When a real photo exists it replaces the plate in the same fixed square frame, `object-fit: contain`, on a plain tonal background. Tile and gallery work in both states.
5. Plates may be pre-rendered to WebP for the shop grid and shown as live 3D only on the hero and the product detail page.
6. No human faces anywhere until the owner supplies real photographs. Lifestyle visuals use macro textures, water, botanical shapes (lotus, aloe, coconut), and light, built from gradients, SVG, and shaders.

**Photo guide for the owner:** product only, label sharp and readable, plain white or sand background, soft window light from one side, 2000 px square or larger, straight on plus one 45 degree angle, no hands or props or filters. A phone and a light box are enough.

**Dashboard upload field:** accept JPG, PNG, WebP up to a size limit; show a square crop; store the URL only; require alt text; show this guidance beside the field.

## 4. Motion and 3D

- **Hero:** a slowly rotating procedural 3D amber dropper bottle with gold collar and white bulb, reacting gently to mouse and scroll, with a serum drop that forms and falls on scroll. Provide a still fallback.
- **Shop and product detail:** product plate tilts toward the cursor; detail page has a drag-to-rotate bottle viewer.
- **Scroll storytelling:** staggered reveals, pinned showcase that swaps products, subtle parallax on botanical shapes.
- **Transitions:** shared-element morph from product tile to detail page; cross-fades between routes; cart drawer with spring easing.
- **Micro-interactions:** magnetic buttons, underline-draw links, price count-up, add-to-cart confirmation, shimmer skeletons, a sticky header that condenses.
- **Booking:** slots animate in, step progress glides, confirmation screen with a gold line-draw tick.
- **Rules:** easing `cubic-bezier(0.22, 1, 0.36, 1)`; micro 150 to 200 ms, components 300 to 450 ms, section reveals 600 to 900 ms; no bounce or decorative spin; honour `prefers-reduced-motion` (fades only, still fallback for 3D); load React Three Fiber scenes lazily with `next/dynamic` and `ssr: false`; cap pixel ratio at 2; keep splash assets under 3 MB; no 3D in the dashboard.
- **Ambient drift (decided 2026-11-12):** the owner sign-in panel's lotus and plates float 10 px over 16 seconds, each starting at a different point. It is the only motion nobody asked for, and it stops for reduced motion.

## 5. Screens

| Area | Screens |
| --- | --- |
| Public | Landing page (hero with 3D bottle, featured serums, treatments strip, trust row, testimonials placeholder, WhatsApp call to action); shop list with category filter; product detail; cart (drawer and page); checkout; order confirmation; track order (found and not found); services list; service detail; consultation request; treatment request in two states (eligible form, and locked with the consultation explanation); booking confirmation; login and register; customer account with order and booking history; 404 |
| Owner dashboard | Login; overview; appointment inbox; appointment detail with consultation outcome form, a Message on WhatsApp button and dialogs (including the room-clash error); week calendar; products list and product form with photo upload guidance; services list and form; orders list and detail (with a Message on WhatsApp button); raw materials list; record purchase; stock movements, adjustment, and low-stock list; monthly purchase report titled "Raw material purchase expenditure" with month comparison; invoices list; invoice detail; payment and void dialogs; customers list and detail |
| Documents | Branded A4 invoice: product order (partially paid) and treatment (void) variants |

Product shop categories: Serums, Sun care, Whitening, Blemish care, Soaps, Hair, Body. The product detail shows name, price, size, short benefit line, how to use, add to cart, and an "Ask on WhatsApp" link.

Customer log in and create-an-account are not in the approved designs. Decided 2026-11-12 (phase 2 review): a split layout in the Landing hero's proportions, with the title and form on one side and a calm panel with the design's own 3D serum bottle on the other (no human face, because of the imagery rule above). The form comes first in the page; on a phone the panel is a short banner above it, drawn as one still frame. The owner's sign in keeps the design's sand panel and fills it with a still composition (a lotus and plates of three real products from the catalogue) because the dashboard has no 3D.

The front door at `/` (decided 2026-11-13, until the designed landing page is built at the end): inside the public header and footer, with the Landing's headline and its two buttons (Shop skincare, View treatments), a Sign in section with two doors (Customers: log in or create an account; Owner and staff: owner sign in), a row of in-stock products from the API, and the confirmed phone number with an Ask on WhatsApp link. The owner's sign in is also linked from the footer of every public page. Address, opening hours, email, testimonials and trust wording stay out until the owner confirms them.

The cart, checkout and confirmation pages (decided 2026-11-17): `/cart`, `/checkout` and `/checkout/confirmed`, built to the Public Screens design, with the cart icon and its count in the header. The cart lives in the browser (`localStorage`), holds only product ids, quantities and what is needed to draw a line (name, size, picture), and never a price. Every price and total on these pages is the API's answer to `POST /orders/quote`: the browser adds nothing up (rule R7). The delivery fee, and whether it applies, come from the same quote, so the design's "Island-wide, Rs. 450" and "From the Colombo studio, free" notes are replaced by the real fee ("Rs. 450 delivery fee", "No delivery fee"). After an order is placed the confirmation shows what the API answered, kept in the tab's session storage and never in the address (a phone number and an address do not belong in a URL). Left for the end-of-project polish: the cart drawer and the draw-in animation on the confirmation's tick.

The track and account pages (decided 2026-11-17): `/track` is the Track an order screen: the reference and the phone the order was made with, "Find my order", then the card (reference, "Placed 08 Nov 2026 · Rs. 13,950" with the API's own total, and the stepper) or the clay "No order matches that reference and phone number." box, which is the same whatever was wrong. The lookup runs from the browser, so the API's limit of ten a minute counts each visitor on their own address, and the form is a post form the page always stops, so a phone number can never reach an address. The confirmation's "Track this order" button opens `/track?ref=ORD-…` (the reference only, never the phone), and the header and footer have Track links. The stepper draws only the steps an order can pass (Ready for a collection order, Dispatched for a delivery order, never both; the design draws five) and a cancelled order ends in a clay Cancelled step with its date; each step shows its day in Colombo time. `/account` is the Account screen with the Orders tab only (the Bookings tab comes with bookings): the name, the email (the design also shows a phone, which the login does not carry), and a row per order (reference, the API's item summary, date, total, status chip) that opens `/account/orders/<reference>`. That page is not in the designs: it shows the Track card for the customer's own order. A Newer orders and Older orders pair appears under the list once there is more than one page of 20. The designs' placeholder reference (`HAL-0000-0000`) is replaced by the real format (`ORD-000000`). The status chip has the two looks the designs draw: plain at 24px in the account list, with a dot at 26px on the confirmation; Confirmed and Completed are green, Cancelled is clay, the rest are outlined.

The dashboard orders pages (decided 2026-11-17): `/admin/orders` is the Orders screen: the filter pills (All and the six statuses, the chosen one dark) and the table of reference, customer, date, total and status, newest first in pages of 20 with the same Newer orders and Older orders links; below 900px the Date column is dropped and the date sits under the customer's name, so Status stays in view on a tablet. `/admin/orders/<id>` is the order screen: the reference, the customer's name, "Placed 08 Nov 2026 · Delivery · Bank transfer", the stepper (the steps an order can pass, as on the track page, at the dashboard's wider spacing), then the lines and totals as the API gave them. Left out of the design on purpose: the Create invoice button (invoices are phase 6) and the Discount line (v1 has no discounts). Added because the owner needs them and the design has none: the customer's phone (as people dial it), email, delivery address and notes under the stepper; a button for each move the API allows next (Confirm order, Mark ready, Mark dispatched, Mark completed, in the design's dark button), Cancel order in the quiet outline button, which asks first in the design's confirmation dialog with its clay button; and Message on WhatsApp (A18), a pre-filled chat built from the customer's phone ("Hello Nimali, this is HALE Cosmetics about your order ORD-000123.") that opens in a new tab. The dashboard design's own chip colours make Completed green, as the account list does.

The consultation request pages (decided 2026-11-18): `/consultation` is the Consultation request screen: Full name, Phone number and Email (a logged-in customer is shown "Requesting as Name (email)" instead, because the API uses their account), "What would you like help with?" (optional, up to 1000 characters), a Preferred date grid, six Preferred times and "Send request" with "Nothing is reserved until we confirm." The request is sent from the browser to `POST /appointments/consultation`; a refusal shows next to the field it is about (a problem with the time under the times) or above the button, and the button holds while it is sending, so one press cannot send two requests. The date grid is the design's 28 days, four weeks starting on the Monday of this week, with the days before today greyed out and unselectable; the design draws no month, so the grid says which months it covers ("November to December 2026") and the first of a month is drawn with its month's name, and each day has its full date as its accessible name. The six times (9.30, 11.00, 12.30, 14.00, 15.30, 16.30) are only suggestions (decided with the developer: no availability is asked for and none is marked "taken", because the owner confirms a time, rule R2); on today a time that has passed is closed. Dates and times are Colombo's, and the request is sent as that wall clock with `+05:30`. `/consultation/sent` is the Request received screen: the tick, "Request received", "This is not a booking yet — we will confirm it by phone.", the reference in the monospaced face, the "Awaiting confirmation" chip and four lines (Service, or Treatment for a treatment; Requested date; Requested time; Practitioner "Assigned on confirmation"). It shows what the API answered, kept in the tab's `sessionStorage` (a name and a time do not belong in an address); opened with nothing kept it sends the person to the treatments. Deliberate differences from the design: the design's "We reply within one working day" and "usually the same day" are left out until the owner confirms how quickly they reply; the tick is drawn still (the draw-in motion comes with the other motion polish at the end); "Track this request" is added, because the customer checks a request's status with its reference number (nothing is sent to them in v1). The header gains the design's Consultation link. `/track` now also looks up a booking: a reference that starts with `BKG-` asks `GET /appointments/{refNo}?phone=`; the card shows the reference, what was asked for, the status chip and the API's own sentence, and the confirmed time once the owner has confirmed (the designs draw only an order here, so this card is new, in the order card's shape); a miss says "No booking matches that reference and phone number."; the page's text and the blank phone message now say "ordered or booked with".

The treatment pages and the account's Bookings tab (decided 2026-11-18): on `/treatments` every row is a link: a treatment opens `/treatments/[id]`, and the consultation opens `/consultation` (its request form is its page, and it has no gate). `/treatments/[id]` is the Treatment detail screen: "← All treatments", the sand-coloured picture panel (the owner's imagery replaces it; the design's caption on it is not shown), "Treatment", the name, the price and how long it takes, "What it is" (the owner's description, left out when there is none), "What happens next" ("You request a time. We check the diary and confirm by phone.") and the consultation gate (rule R1). The gate box is the design's two states, drawn from `GET /me/eligibility` and so decided by the API: open (green, "You are eligible for this treatment", "Consultation completed 28 Oct 2026 — outcome: suitable. Choose a date and time and we will confirm it.", "Request this treatment") or locked (gold, "A consultation comes first", "Request a consultation"). The locked box has its own words for a customer whose last consultation needs following up ("Another consultation comes first") or was withdrawn ("A new consultation comes first"), and for one it was found not suitable for ("This treatment is not available to you", with the phone number to talk it through instead of a consultation button). A visitor who is not logged in (and the owner) sees the locked box with "Already had your consultation? Log in", which comes back to the treatment; if the API cannot be asked the box says so and is neither locked nor open. Left out of the design on purpose: "Who it suits" (a placeholder, and a health claim), the consultation's cost "taken off your first treatment" and "30 minutes" (business facts the owner has not confirmed), "Payment is taken at the clinic", and the prototype's "demo - switch to ... state" button. `/treatments/[id]/request` is not drawn in the design: it is the consultation form's right-hand side (date, time, "What would you like help with?", "Requesting as Name (email)", Send request) for that treatment. A visitor who is not logged in is sent to log in and brought back, the owner to the dashboard, and a customer whose gate is closed back to the treatment's page, which says why; the API refuses a request with a closed gate (`409 TREATMENT_REQUIRES_CONSULTATION`) whatever the page does, and the form shows its words. A sent request opens the same Request received screen, which says Treatment for the first line. The account page has the design's two tabs, Orders and Bookings, as links (`/account` and `/account?tab=bookings`, newest first, 20 to a page with Newer bookings and Older bookings links, as for orders). A booking row is the service in the display face, "14 Nov 2026, 11.00 · BKG-000045" (the confirmed time once there is one, otherwise the time asked for) and the status chip; the empty state ("No bookings yet", with a Request a consultation button) is drawn like the orders' empty state, because the design has none.

## 6. Rules the design must show

- A requested booking is visibly pending and never looks confirmed until the owner confirms it.
- The treatment request screen explains clearly that a consultation comes first.
- The monthly report is titled as raw material purchase expenditure and shows no profit figure.
- Invoices show Unpaid, Partially paid, or Paid separately from the document itself.
- Status badges use the same words as the lifecycles in the specification.
- Prices are shown as "Rs. 2,000" (LKR); dates and times in Asia/Colombo.
- No medical claims. The Minoxidil Serum is labelled neutrally ("hair growth support").
- Dialog copy never promises automatic messages. Wording decided 2026-11-09: the customer checks the status with their reference number, and the owner has a "Message on WhatsApp" button that opens a pre-filled chat. The prototype's "The customer is told once you confirm" wording is replaced.
- Rescheduling keeps the appointment Confirmed with the new time. The prototype's "moves to Rescheduled until the customer agrees" wording is replaced.
- Reference numbers use the formats `ORD-000123`, `BKG-000045` and `HC-0007`. The sample numbers in the prototype (`HAL-2411-0184`, `INV-2026-0184`) are placeholders.

## 7. Component inventory

Colour tokens, type scale, spacing scale, radius, shadow, motion tokens; buttons, inputs, selects, date and time picker, cards, product card and product plate, status badges, tables, modals, toasts, empty states, loading states, form errors, calendar cell and event, invoice layout.

## 8. Frontend implementation notes

- Next.js App Router, TypeScript, Tailwind, shadcn/ui, React Hook Form with Zod, TanStack Query, Framer Motion, React Three Fiber for 3D. React Compiler on, Cache Components off.
- Public site and owner dashboard are separate route groups; the dashboard requires the `OWNER` role.
- The frontend never computes prices or applies business rules; it shows what the API returns.
- Build the frontend against mock data first, then connect each page to the API one slice at a time.
- Accessibility: WCAG AA contrast, visible focus, 44 px touch targets, labels on every input, real text (never baked into images), alt text on all images, responsive from 360 px.
- Use the `frontend-design` and `hale-frontend` skills for UI work and `hale-product-imagery` for imagery.

## 9. Placeholders still to replace

Product photographs, lifestyle imagery, testimonials, trust wording, address, opening hours, bank details, and the final logo files if the owner supplies better ones.
