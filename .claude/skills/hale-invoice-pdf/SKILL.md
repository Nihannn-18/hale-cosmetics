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
- Thymeleaf HTML template rendered to A4 PDF (OpenPDF or openhtmltopdf), with the logo and fonts embedded; one template file that can be restyled without touching billing code.
- Endpoint: `GET /api/v1/admin/invoices/{id}/pdf`. A browser print stylesheet gives the same layout.
- Test: generate a PDF for an order and for a treatment, assert the totals and invoice number appear, and that a re-download is identical to the issued one.
- Open items to confirm with the owner: business name as printed, registration or tax number, bank account, footer terms.
