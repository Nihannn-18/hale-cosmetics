# Demo script

A walk through everything the owner can do, in the order of the acceptance test in `01-specification.md` section 14. Each step says who does it, what to click, what you should see, and which business rule it shows. It takes about 30 minutes.

## Before you start

**A clean copy of the system for the demo** (own database, own ports, nothing of yours touched; needs Docker):

```bash
bash scripts/e2e-stack.sh start     # PostgreSQL, the API and the website; takes a minute or two the first time
```

- The website is at **http://localhost:3200** and the owner's dashboard at **http://localhost:3200/admin/login**.
- The test owner is `owner@e2e.test` with the password `e2e-owner-pass-123`. These are test values for this throwaway copy only.
- The API's own description (OpenAPI) is not switched on there. To browse it, run your own copy (below) and open http://localhost:8080/swagger-ui.html.
- When you have finished: `bash scripts/e2e-stack.sh stop` removes everything.

**Or your own copy** (`make setup`, `make backend`, `make frontend`; the site is on http://localhost:3000 and the owner's login is in your `.env`). For the demo it helps to set these in `.env` before `make backend` (see `.env.example`): `DELIVERY_FLAT_FEE=450`, the three `BANK_*` values and the `BUSINESS_*` values (address, email, hours), so the delivery fee, the bank box and the Visit us section show.

Use two browser windows: one for the **customer** (a private window, so there is no login), one for the **owner**.

The home page opens with the **splash** (the bottle, the HALE logo, then the screen splitting open, about four seconds; a click or any key skips it). It shows once per browser session, so a private window shows it again, and it is not shown to someone who has asked their device for reduced motion. After it the home page's text slides in, each section fades in as you scroll to it, the prices count up and the dark Shop skincare button leans toward the pointer; none of that moves for reduced motion.

## 1. The owner adds a product and sees it on the site

1. **Owner:** sign in at `/admin/login`. The Overview opens: a greeting that says how many things need you, this month's sales, what was received and what is still to collect, then a card for each kind of thing that is waiting (Appointment requests, New orders, and so on) with its own buttons.
2. Products, **Add a product**: Name `Demo Glow Serum`, Size `15 ml`, a Category, Packaging `Dropper`, Price `2400`, a Benefit line. Under **The photograph** choose a JPG or PNG (portrait, 3 wide to 4 tall), add the Photo description, **Add the product**. The list says **Product added** and shows it with a **Yours** chip.
3. **Customer:** open `/shop`. The new product is in the grid with its price (Rs. 2,400), drawn with the photo.

*Shows:* the catalogue is managed by the owner; prices come from the system (R7).

## 2. A guest orders, and the owner processes the order

1. **Customer:** open the product, **Add to cart** (a notice "Added to cart — ..." appears at the top right; on the home page the cards have an **Add to cart** bar too), press the bag icon to open the cart drawer (change a quantity and the subtotal follows the server's price), then **Checkout**.
2. Fill Full name, Phone number (`077 123 4567`), Email, choose **Delivery** and write the Delivery address (the order can also carry a note under "Anything we should know?"). The summary shows the product plus the delivery fee: the total is calculated by the server, not the page (R7). **Place order**.
3. The confirmation shows the **reference** (`ORD-000001`). Keep it.
4. **Customer:** `/track`, enter the reference and the phone number, **Find my order**: status Placed.
5. **Owner:** Orders. The new order is at the top, tinted because it waits for the owner, with **Confirm order** at the end of its row: press it there (the row becomes Confirmed and the button becomes **Mark dispatched**), or open the order and use the same buttons, then **Mark as completed**. Each move shows a notice and a line in the **History** card, and the owner can also press **Message on WhatsApp** on the customer's card, which opens a pre-filled chat (the website sends no messages itself).
6. **Customer:** Find my order again: Completed.

*Shows:* guest checkout, the order lifecycle (Placed, Confirmed, Dispatched or Ready, Completed), the guest lookup that needs both the reference and the phone.

## 3. A consultation request is confirmed and ends Suitable

1. **Customer:** `/consultation`. Fill in the name, phone and email, a line about their skin, choose a day and a time, **Send the request**. The page says the request is **not a booking yet** (R2), shows the **Requested** status and a reference (`BKG-000001`).
2. **Customer:** `/account/register`: create an account with **the same email and phone** (this takes over the guest request). Open `/treatments` and a treatment: the box says **A consultation comes first** and offers no request button (R1: booking a consultation never unlocks treatment).
3. **Owner:** Appointments: the request is **Requested**. Open it: **Confirm this appointment**, choose the Day and Time, the staff member, **Confirm it**. Then **Mark as completed**, **Mark it completed**.
4. **Owner:** in the **Consultation outcome** panel choose **Suitable**, add a note for the record, **Save the outcome**.

*Shows:* R1 (the gate) and R2 (a request is not a booking), and that a guest's request joins the account only when email and phone both match.

## 4. The treatment unlocks, and the clash check refuses a double booking

1. **Customer:** reload the treatment page. It now says **Your consultation is done**. **Request this treatment**, choose a day and time, **Send the request**.
2. **Owner:** Appointments, open the treatment request, **Confirm** for 11:00 on a day (the treatment is an hour long).
3. **Owner:** open another request (make a second consultation request on the website if there is none) and try to **Confirm** it for 11:30 with the same staff member. The dialog refuses: **"... is already booked from 11:00 to 12:00"**. The appointment stays Requested (R3).
4. Change the time to **12:00**, which starts exactly when the treatment ends, and confirm: it is accepted.
5. Open **Calendar** to see both on the day.

*Shows:* R1 (unlock after Suitable), R3 (no double booking, adjacent times are fine).

## 5. A raw material purchase appears in the monthly report

1. **Owner:** Raw materials, tab **Suppliers**, **Add a supplier** `Demo Supplier`, **Add them**. Tab **Materials**, **Add a material**: Name `Shea Butter`, Unit `g`, In stock now `100`, Tell me when it falls to `50`, **Add it**.
2. Tab **Purchases**, **Record a purchase**: Material `Shea Butter`, Quantity `250`, Total cost `5000`, the Supplier, **Record it**. The list shows it with its unit cost and the month's total under the table, and in hand is now **350 g** on **Materials** (the stock is the sum of its movements).
3. On **Materials** press the material's name to **Adjust stock**: Change `-50`, Reason `Counted and corrected`, **Save the adjustment** (a reason is always required). Tab **Stock movements** shows the opening stock, the purchase and the adjustment with its reason. A material at or below its level shows **Low** in the list.
4. Tab **Reports**: "Raw material purchase expenditure", "Purchases only — not what you used." (R5: purchases are not consumption). **Open the monthly report** draws the year; **By material** shows this month against last month, the change and **Total spend**. No profit or cost-of-goods figure appears anywhere (R6).

*Shows:* stock movements, the monthly report, R5 and R6.

## 6. Invoices: an order and a treatment, the PDF, a part payment and the rest

1. **Owner:** open the completed order from step 2, **Create an invoice**, enter a **Discount** of `250`, **Create it**. The notice says **Invoice created**; **View invoice HC-0001**.
2. The invoice is **Unpaid** (R4: an invoice is not a payment). **View PDF** opens the branded A4 invoice (logo, business details, lines with the delivery fee, discount, total, bank details for a transfer).
3. **Record a payment**: Amount received `1000`, How `Cash`, **Record it**: status **Partially paid**, and **Outstanding** shows what is left. Record the rest (the amount is filled in with the balance), choose **Bank transfer** and a reference: **Paid**. Nothing more can be recorded.
4. Open the completed treatment appointment from step 4 and **Create an invoice** there too (a consultation or treatment is invoiced once it is Completed).
5. Invoices lists them with the status chips, and **Outstanding** above the table says how much is still owed. **Void this invoice** (with a reason, then **Void it**) shows a Void mark on its PDF; it is never deleted.

*Shows:* the branded invoice (the owner's main request), R4 and R7.

## 7. The Overview and the customers

1. **Owner:** Overview: the greeting and how many things need her; **Sales in <month>** (products and treatments), **Received this month** and **Still to collect**; the cards of what is waiting (requests, new orders, appointments to finish, orders not yet completed, unpaid invoices with their age, finished but not invoiced, low materials, products out of stock but on the shop), each row opening the page it is about; **Today**, **Where your orders stand**, and the charts (sales by month, best sellers, how busy you have been, what you spent on raw materials). *Shows:* an invoice is a sale before it is paid (R4), and nothing here is profit (R6).
2. The lists: on **Products**, press **Mark out of stock** on a row (the row is tinted and offers **Back in stock**); on **Raw materials**, a low material has **Record a purchase** on its row. The menu: the small counts beside **Appointments**, **Orders**, **Raw materials** and **Invoices** (what is waiting there), which change when you move to another page. Type an order or invoice number, a name or a phone number in the box at the top (on a phone, the magnifying glass): the orders, the invoices and the customers that match, each a link.
3. Customers: the directory (search by name, email or a phone typed any way); open one to see their orders and bookings and **whether they may request a treatment and which consultation decided it**.

## The automated proof

The same rules are tested without a person:

| Rule | Where |
| --- | --- |
| R1 consultation gate, R2 request is not a booking, R3 no double booking | `backend/.../booking` tests, and the "consultation to treatment" browser journey |
| R4 invoice is not a payment | `backend/.../billing` tests, and the "order to invoice to payment" journey |
| R5 purchases are not consumption, R6 sales are not profit | `backend/.../reports` tests, a test that the API description never says "profit", and the "purchase to report" journey |
| R7 prices come from the server | `backend/.../orders` and `billing` tests, and the "order" journey (the total is the server's) |

```bash
make test     # the backend tests (own PostgreSQL) and the frontend tests
make e2e      # the four journeys above, in a real browser, against a throwaway copy of the system
```

## Between demos

- The throwaway copy: `bash scripts/e2e-stack.sh stop` and start it again for a clean database.
- Your own copy: `docker compose down -v` removes the database volume, and the next `make backend` starts with the seed catalogue.
