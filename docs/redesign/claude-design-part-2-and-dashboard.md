# Claude Design: everything that is left (public part 2, sign-in pages, the whole owner dashboard)

Send this after you have reviewed Part 1 (shopping) and sent any fixes for it. Paste everything below the first `---` line into the same Claude Design chat. It works in three stages and stops after each one. After each stage review it, send any fixes, then send the short line that starts the next stage:

- after stage 1: `Continue with stage 2, the owner sign-in and the first half of the dashboard.`
- after stage 2: `Continue with stage 3, the second half of the dashboard and the final sweep.`

Export only after stage 3 is reviewed.

---

Part 1 is reviewed. This message finishes **every remaining screen** of the site, in three stages. Stop after each stage and wait for me. Everything in the brief still applies (sections 6 to 11), together with revision 1 (the photograph standard), revision 2, and my decision on the hero (photograph only, no bottle).

## Who signs in (so you design the right pages)

The system has two roles only: customers, and the owner. The owner and any staff share one **Owner sign in**; there is no separate admin login, no staff accounts, no "forgot password", no "remember me" and no social sign-in. So the sign-in pages are three: **Log in** and **Create an account** for customers, and **Owner sign in**. Do not add links, options or fields the app does not have.

## Stage 1: the rest of the public site, and the customer sign-in pages

**Public part 2.** Treatments; Treatment detail with the consultation gate box in **every** state listed in section 9 (open, locked, follow-up needed, withdrawn, not suitable, visitor not logged in, could not check); Treatment request; Consultation request (the date grid, the six time buttons, the counter, every error state); Request received; Account overview (Orders and Bookings tabs, empty states, pager); Order detail. Use `consultation.jpg` where I held it for the consultation and treatment pages.

**Customer sign-in pages: Log in and Create an account.** Modern, minimal, liquid glass. At 900 px and up, a split screen: the form on the left on white (the dark logo, a heading, the fields, the button), and on the right a full-height photograph (the leaf-shadow wall) holding one **glass caption card** with a single true line: on Log in, "A treatment request needs an account. A consultation does not."; on Create an account, "Your orders and requests, in one place." On a phone, a short photograph banner with a glass chip sits above the form. Keep the app's exact fields and words:

- Log in: Email, Password, button **Sign in**, line "New here? Create an account".
- Create an account: Full name, Email, Phone number (placeholder "07x xxx xxxx"), Password (hint "At least 10 characters."), button **Create account**, line "Already have an account? Log in".
- States for both: empty, field errors beside the field, signing in (button holds), a wrong-details message on the form ("Email or password is incorrect."), email already used (beside the email field: "An account with that email already exists. Try logging in instead."), too many attempts ("Too many attempts. Please wait 2 minutes and try again."), a server error. Show the reduced-transparency fallback of the glass card.

## Stage 2: the owner's sign-in and the first half of the dashboard

**Owner sign in.** A different mood from the customer pages so nobody mistakes the two: a full-bleed dark photograph (the ferns) with a centred **dark glass card** holding the white logo, the heading "Owner sign in", the line "This area is for the owner and staff.", Email, Password and **Sign in**. This replaces the earlier idea of plates and a lotus. The same states as above, with the contrast of every glass element measured over the worst part of the photograph. On a phone the card fills the width.

**Dashboard shell.** The side menu (Overview, Appointments, Calendar, Orders, Products, Services, Raw materials, Invoices, Customers, Sign out) with the gliding lens; the top bar; on a tablet and a phone the menu becomes a row above the page. The dashboard 404 and the "could not load" state with Try again.

**Screens, exactly as described in section 9, keeping each screen's layout, columns, fields and buttons as they are:** Overview; Appointments (inbox, detail with the consultation outcome panel, and all five dialogs including the clash message); **Calendar (week, day and month views, all states, desktop, tablet and phone)**; Orders (list, detail, the Cancel order dialog and the Create invoice dialog).

## Stage 3: the second half of the dashboard, and the final sweep

**Screens:** Products (list, new and edit form) and Services (list, new and edit form); Raw materials with all five tabs and every dialog, including the Monthly report titled "Raw material purchase expenditure"; Invoices (list, detail, Record a payment, Void this invoice); Customers (list, detail). The printed A4 invoice is a PDF the owner has approved, so leave it exactly as it is and do not design it.

**The product form's photo upload follows revision 1, not the older section 9 wording:** the preview shows the 3:4 frame the shop uses, with the round and square crops the shop makes beside it; a required photo description; the owner's shooting guide beside the field; and the advisory state for a photograph that is not 3:4. Product thumbnails in tables are the 40 px product-group crop.

**Dashboard rules.** Quiet and dense. Glass appears only on overlays (dialogs, notices, the gliding lens). No photographs except product thumbnails and the sign-in page. No 3D and no parallax. Status words and colours exactly as in section 10.

**The final sweep, in this order:**

1. **Coverage map** on the Handover notes page: a table with every route of the app and the artboard and state that shows it. The routes are: `/`, `/shop`, `/shop/[id]`, `/cart`, `/checkout`, `/checkout/confirmed`, `/track`, `/treatments`, `/treatments/[id]`, `/treatments/[id]/request`, `/consultation`, `/consultation/sent`, `/account`, `/account/login`, `/account/register`, `/account/orders/[orderNo]`, the site 404, `/admin/login`, `/admin`, `/admin/appointments`, `/admin/appointments/[id]`, `/admin/calendar`, `/admin/orders`, `/admin/orders/[id]`, `/admin/products`, `/admin/products/new`, `/admin/products/[id]`, `/admin/services`, `/admin/services/new`, `/admin/services/[id]`, `/admin/materials`, `/admin/invoices`, `/admin/invoices/[id]`, `/admin/customers`, `/admin/customers/[id]`, the dashboard 404. Say plainly if any route has no board.
2. **Consistency audit** across the public screens and the dashboard: radii, button heights, chip styles, status colours, the focus ring, spacing, the glass recipes. List what you changed.
3. **Final tokens**: one table of every token with its final value, including the measured radii and the photograph tone.
4. **Handover notes, complete**: every invented price, name and detail; every contrast measurement; every placeholder and photograph to swap; every open question; and a "what the build must remove or change from the first round" list (for example the hero's 3D bottle, white picture frames, the headline capsule, the old owner sign-in panel).
5. **Name the files** with v2 and list which file holds what, so I can export and read them mechanically.

## For every stage

Render every screen at 1440, 1024, 768 and 390 and fix what you see before you stop; measure contrast on every text-over-photograph or glass element and put the numbers on the Handover notes page; list every invented price, name and detail on the notes page; say "a consultation comes first" at most twice on any one page; and ask me instead of inventing a feature, a claim or a screen. If you hit a limit, say exactly where you stopped.
