# Frontend redesign: build plan (v2)

Source of truth for the look: `design/claude-design-v2/` (start with `Handover-v2-Notes.dc.html`, its coverage map and its tokens table). Photograph names and credits: `design/claude-design-v2/photo-credits.md`. Rules R1 to R7, the status lifecycles and the v1 scope in `CLAUDE.md` still win over the designs.

Nothing in the backend changes: no migration, no endpoint. The photo description already exists (`image_alt`, and the upload endpoint already rejects a blank one).

## How every step works

1. Branch from `development`, named `feature/v2-...`; the pull request goes into `development`. `main` keeps the first-round look until the last step.
2. Tests first: change or add the test that describes the new look or rule, watch it fail, then write the code. Tests that pin the old look (copy, class names, tokens) are rewritten before the component.
3. Check before the pull request: `npm test`, `npm run lint`, `npm run build`, `make e2e` where a journey is touched (stop `make frontend` first), and the repo rules script.
4. Look at the result next to the board it comes from at 1440, 1024, 768 and 390 px and compare measured values (colours, radii, heights, spacing), not a glance.
5. Mutation check on every new guard test: break the thing it guards, see it fail, put it back.
6. Update `docs/06` and `docs/08` in the same step if a label they name changes.
7. Stop after each pull request. You review and merge when CI is green; I branch the next step from the updated `development`.

## The steps

Sizes: S under a day of work, M about a day, L two days or more. Old tokens, old fonts and old design tests stayed in place until step 20, so the site kept working between steps (it was a mix of old and new until the end; that is why `main` waited). Step 20 removed them.

| Step | Branch | What | Size |
| --- | --- | --- | --- |
| 0 | (PR 61) | The handoff files and the briefs. You merge it first. | done |
| 1 | `docs/v2-design-rules` | `CLAUDE.md` (source of truth, palette and type, people allowed in stock photos, photograph-only hero, 3:4 photo standard), `docs/04` rewritten, `docs/05` decision log and risks, skills `hale-frontend` and `hale-product-imagery`, this plan. | S |
| 2 | `feature/v2-tokens` | New tokens next to the old: colours, radius ladder, button heights, glass recipes with fallbacks, motion, focus ring, photo tone. Manrope and IBM Plex Mono. Viewport tag. Tests read the Handover tokens table. | M |
| 3 | `feature/v2-controls` | Buttons (pill with circular arrow, glass secondary, text link), fields, the one filter pill, chips, the four-tint status badges with every status word checked against section 10, quantity stepper, switch. | M |
| 4 | `feature/v2-surfaces` | Glass dialog, notice, tables that stack under 900 px, empty, error, loading and skeleton states. | M |
| 5 | `feature/v2-pictures` | Photographs and logos into `frontend/public`, product frame (3:4, 1:1 and 4:5 trims, 40/48/64 px thumbnails), plate redrawn on the cream set, states (shimmer, broken, out of stock, no photo), card to product morph, photo tone. | M |
| 6 | `feature/v2-site-chrome` | Glass navigation pill and phone menu, footer, cart link, cart drawer and "Added to cart" notice, 404. | M |
| 7 | `feature/v2-landing` | Photograph hero, introduction, treatments mosaic, product carousel, trust badges, Visit us (on and off), WhatsApp and closing bands. Removes the hero's 3D scene and its tests; the scene's loop code stays until step 12, because the log in pages still use the scene panel. | L |
| 8 | `feature/v2-splash-handover` | The splash keeps its bottle and now opens onto the photograph hero; motion and splash journeys updated. | S |
| 9 | `feature/v2-shop` | Shop grid, filters, search, pager, product page and its states. | M |
| 10 | `feature/v2-checkout` | Cart page, checkout (delivery and collection), order confirmed, track an order. | M |
| 11 | `feature/v2-booking` | Treatments, treatment detail with the seven gate states (R1), treatment request, consultation request, request received. | L |
| 12 | `feature/v2-account` | Log in and Create an account (split photograph with glass caption, phone banner), account overview, order detail. Removes the scene panel and the 3D loop code (`dropCycle`, `dropClock`, `scenePlan`, the sand palette); `chooseSceneMode` stays, because the splash still draws one still frame on a phone. | M |
| 13 | `feature/v2-admin-shell` | Owner sign in (dark fern photograph, dark glass card), dark side menu with the gliding lens and the phone row, top bar, Overview, dashboard 404 and could-not-load. Removes the plates and lotus panel (`owner-panel`, `pickPlates`). | L |
| 14 | `feature/v2-admin-appointments` | Inbox, detail, outcome panel, the five dialogs with the clash message (R3). A test checks the buttons per status against `AppointmentStatus.actions()` (it reads the Java enum). Removes `AppointmentStatusBadge`. | L |
| 15 | `feature/v2-admin-calendar` | Week, day and month, and the day-by-day list under 900 px. Replaces `hoursToShow` and `placeEvents` with `gridHours`, `layoutDay` and `eventsByDay`. | L |
| 16 | `feature/v2-admin-orders` | Orders list (with the search the API already has) and detail, Cancel order and Create invoice dialogs. Removes the order stepper and the first-round confirm dialog. | M |
| 17 | `feature/v2-admin-invoices` | Invoices list and detail, Record a payment, Void this invoice (R4), Customers list and detail. Removes `EligibilityChip`, `InvoiceStatusBadge`, the first-round `StatusBadge` and `SearchForm`. | M |
| 18 | `feature/v2-admin-catalogue` | Products and Services lists and forms; the photo field with the 3:4 preview, the round and square crops, the required description, the advisory for a photograph that is not 3:4, and the owner's shooting guide. Adds the boxed dashboard field (`boxed`) and `SwitchRow`; removes `SwitchButton`. | L |
| 19 | `feature/v2-admin-materials` | Five tabs, five dialogs, "Raw material purchase expenditure" report (R5, R6). Adds the Purchases tab and the year chart; removes `LowStockBox`, `PurchaseReportView` and the first-round `DialogShell`. | M |
| 20 | `chore/v2-sweep` | Delete the old tokens, fonts (Cormorant, Jost, Parisienne) and old-design tests; guard tests that fail on any leftover; axe on all 36 routes at four widths; `docs/06`, `docs/08`; page weight and first paint; decide the old `design/claude-design/` folder. | M |
| 21 | development into main | One pull request; you merge. | S |

## Where the designs conflict with the app or the rules (settled, tell me if you disagree)

- **Cancel appointment dialog** (`Admin-v2-Core.dc.html`, line 922) says "the customer is told it is off". v1 sends no notifications. Keep the app's existing wording (the customer checks with the reference number; the owner has "Message on WhatsApp").
- **Booking sent page** used "Awaiting confirmation" in round one. v2 uses the status word Requested everywhere; "Awaiting confirmation" stays only as the Overview tile heading. Tests and `docs/06`, `docs/08` change with it.
- **Invented by the design, so the app's real behaviour wins:** calendar hours 9 to 18 and Sundays closed, the six consultation slots, the account tab counts (12 and 3), "Page 1 of 2" on the shop, the hero caption's product count (comes from the API). Counts are dropped unless the API already returns them.
- **Sample data** uses the developer's real name; it never goes into seed data or tests.
- **People in photographs** reverses the old "no faces" rule. `CLAUDE.md`, `docs/04` and the `hale-product-imagery` skill change in step 1.
- **Container queries.** The boards reflow on a named page container. The build keeps that (Tailwind `@container`), so layouts are checked in the browser at four widths, not only with string tests.

## Risks

- About 155 test files pin the first-round look; each step rewrites the ones it touches first.
- Glass (backdrop blur) must have the reduced-transparency fallback everywhere; each one is tested.
- The owner has not seen the v2 look. It is neutral where hers was warm. Show her the landing before step 21.
- Stock photographs are stand-ins and their licences are checked at launch. The 15 ml label against 18 ml box on the Vitamin C photograph stays a question for the owner; sizes always come from the product record.
- Photograph weight: keep every photograph under about 330 KB and the hero as the one priority image.
