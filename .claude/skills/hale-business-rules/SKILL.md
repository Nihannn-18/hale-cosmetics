---
name: hale-business-rules
description: Use whenever code touches booking, consultations, orders, invoices, payments, stock or reports in Hale Cosmetics. Lists business rules R1 to R7, where each is enforced and the test it needs.
---

# Hale business rules R1 to R7

Enforce in the backend service layer, never only in the UI. Each rule needs an automated test written BEFORE the code.

| Rule | What must hold | Where | Test to write |
| --- | --- | --- | --- |
| R1 Consultation gate | A TREATMENT appointment is rejected unless the customer is logged in and their most recent non-revoked consultation record has outcome SUITABLE, recorded by the owner. Booking a consultation never unlocks treatment. FOLLOW_UP needs a new consultation. | booking service | treatment rejected with no login, no consultation, NOT_SUITABLE, FOLLOW_UP, revoked, or a later FOLLOW_UP or NOT_SUITABLE after an earlier SUITABLE; accepted with SUITABLE, and again after a new SUITABLE |
| R2 Request is not a booking | New appointments start as Requested. Only the owner's Confirm moves to Confirmed. | booking service | a customer cannot create a Confirmed appointment |
| R3 No double booking | Confirm or reschedule fails if it overlaps another confirmed appointment on the same resource (staff or room). Runs inside the confirm or reschedule transaction. | booking service, DB | overlapping confirm or reschedule fails; adjacent times pass; concurrent confirms cannot both succeed |
| R4 Invoice is not payment | Invoices start Unpaid. Only owner-recorded payments change status (Partially paid, Paid); status derives from the payments total. | billing service | partial then full payment; overpayment rejected |
| R5 Purchases are not consumption | Monthly report is titled raw material purchase expenditure. No usage or cost-of-goods figure. | reports | report totals equal the sum of purchases by month and material |
| R6 Sales are not profit | No profit figure anywhere (API or UI). | reports, dashboard | no endpoint returns profit |
| R7 Server-side prices | Order and invoice totals come from stored prices; client totals are ignored; order items and invoice lines copy name and price at creation. | orders, billing | tampered client total ignored; later price change does not alter an existing order or invoice |

## Status lifecycles (enforce allowed transitions in one place)
- Order: Placed, Confirmed, Ready (collection) or Dispatched (delivery), Completed; Cancelled from Placed or Confirmed.
- Appointment: Requested, Confirmed, Completed; Rejected or Cancelled from Requested; Cancelled from Confirmed. Rescheduling is an action, not a status: new time, clash check, stays Confirmed.
- Invoice: Unpaid, Partially paid, Paid; Void.
Illegal transitions return a 409 with the standard error shape.

Out of scope for v1: payment gateway, raw material usage, profit reporting, notifications. Do not add them.
