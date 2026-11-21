---
name: hale-invoice-pdf
description: Use when building or changing invoices, the invoice template, PDF generation, payments display or anything printable for Hale Cosmetics.
---

# Hale branded invoice

A main owner requirement: a professional, branded A4 bill for product orders, consultations, treatments and packages. One template serves all.

## Content
- Header: the owner's logo file (never redrawn or recoloured beyond its supplied variants), business name, address, phone, email.
- Details: invoice number, issue date, customer name, phone, email, and the order or booking reference.
- Lines: description, quantity, unit price, line total, all in LKR.
- Totals: subtotal, discount, total; amount paid and balance due when payment is partial.
- Payment: method (cash or bank transfer), status (Unpaid, Partially paid, Paid, Void), and bank account details for transfers.
- Footer: thank-you line, contact details, owner's terms.
- Void invoices show a clear Void mark; they are never deleted.

## Rules
- Totals are calculated on the server from stored prices (R7). Lines copy description and unit price when the invoice is created, so later price changes never alter a past invoice.
- An invoice is not a payment (R4): status derives from recorded payments.
- Invoice numbers come from a database sequence, are unique and never reused.
- An invoice links to exactly one of an order or an appointment.

## Implementation
- Built (phase 6, pull request 3): Thymeleaf fills `backend/src/main/resources/invoice/invoice.html` from an `InvoiceDocument` (everything already written in words; the template holds no rule) and openhtmltopdf draws it as A4, with the logo and the fonts embedded (`invoice/fonts/`, SIL OFL 1.1, keep the licence texts with them). The template is XHTML with tables (the library has no flexbox or grid); the design's sizes are used as they are.
- Endpoint: `GET /api/v1/admin/invoices/{id}/pdf`, inline, `no-store`. A browser print view in the dashboard (pull request 4) gives the same layout.
- The same invoice in the same state is the same file byte for byte (issue date as the file's date, fixed producer, identifier from the content). Keep it so: never put the clock or a random value into the file.
- A blank business setting (`hale.business.*`, `hale.bank.*`) is left out of the invoice: never print a placeholder, "null" or half a bank account.
- Text extraction ignores letter spacing and the picture is what matters: after changing the template, render the pages (the tests write them to `backend/target/invoice-samples/`) and look at them; a text-only test passed while a stray setting had spread every letter across the page.
- Tests: `InvoicePdfTests`, `InvoicePdfUnconfiguredTests` (text, colours, the Void mark's size and place, the delivery row, payments, determinism, long invoices, hostile text) and unit tests for the formatting and the business settings.
- Open items to confirm with the owner: business name as printed, registration or tax number, bank account, footer terms.
