package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

import java.awt.image.BufferedImage;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import lk.halecosmetics.backend.TestHttp.BytesReply;
import lk.halecosmetics.backend.TestSessions;
import lk.halecosmetics.backend.TestSessions.Session;
import lk.halecosmetics.backend.auth.Role;

// GET /admin/invoices/{id}/pdf (A15): the branded A4 invoice, drawn from one template with the owner's logo and fonts embedded.
// Every figure on it is the invoice's own (rule R7), the status is the one the payments give (R4), and a void invoice is marked
// Void. The business details, the bank account and the terms come from configuration, and what is not configured is not printed.
@TestPropertySource(properties = {
		"hale.business.address=No. 12, Galle Road | Colombo 03",
		"hale.business.email=hello@example.lk",
		"hale.business.registration-number=PV 00012345",
		"hale.business.invoice-terms=Goods remain the property of HALE until paid in full.",
		"hale.bank.name=Test Bank PLC",
		"hale.bank.account-name=HALE Test Account",
		"hale.bank.account-number=000 1234 5678" })
class InvoicePdfTests extends InvoicePdfTestBase {

	private static final DateTimeFormatter DAY = DateTimeFormatter.ofPattern("dd MMM yyyy", Locale.ENGLISH);

	private long customerWithAddress(String name, String address) {
		long customer = customer(name);
		jdbc.update("UPDATE customers SET address = ? WHERE id = ?", address, customer);
		return customer;
	}

	// --- the file ----------------------------------------------------------------------------------------------------------

	@Test
	void isAPdfFileOfOneA4PageNamedAfterTheInvoice() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		String number = jdbc.queryForObject("SELECT invoice_no FROM invoices WHERE id = ?", String.class, invoice);

		BytesReply reply = pdf(invoice);

		assertThat(reply.status()).isEqualTo(200);
		assertThat(reply.headers().firstValue("Content-Type").orElse("")).startsWith("application/pdf");
		assertThat(reply.headers().firstValue("Content-Disposition")).hasValue("inline; filename=\"" + number + ".pdf\"");
		assertThat(reply.headers().firstValue("Cache-Control").orElse("")).contains("no-store");
		assertThat(new String(reply.body(), 0, 5, java.nio.charset.StandardCharsets.US_ASCII)).isEqualTo("%PDF-");
		try (PDDocument document = open(reply.body())) {
			assertThat(document.getNumberOfPages()).isEqualTo(1);
			assertThat((double) document.getPage(0).getMediaBox().getWidth()).isCloseTo(595.0, within(1.0));
			assertThat((double) document.getPage(0).getMediaBox().getHeight()).isCloseTo(842.0, within(1.0));
			assertThat(document.getDocumentInformation().getTitle()).isEqualTo("Invoice " + number);
		}
	}

	@Test
	void embedsTheBrandFontsSoItLooksTheSameOnEveryMachine() throws Exception {
		byte[] bytes = pdfBytes(invoiceFor(anOrder("CONFIRMED")));

		assertThat(String.join(" ", fontNames(bytes))).as("both weights of each family and the monospace face")
				.contains("Jost-Regular").contains("Jost-Medium").contains("CormorantGaramondLight-Light")
				.contains("CormorantGaramondLight-Regular").contains("IBMPlexMono");
		try (PDDocument document = open(bytes)) {
			document.getPages().forEach(page -> page.getResources().getFontNames().forEach(name -> {
				try {
					assertThat(page.getResources().getFont(name).isEmbedded()).as(name.getName()).isTrue();
				}
				catch (java.io.IOException exception) {
					throw new IllegalStateException(exception);
				}
			}));
		}
	}

	@Test
	void carriesTheLogoAsAnImage() throws Exception {
		try (PDDocument document = open(pdfBytes(invoiceFor(anOrder("CONFIRMED"))))) {
			int images = 0;
			for (var name : document.getPage(0).getResources().getXObjectNames()) {
				if (document.getPage(0).getResources().isImageXObject(name)) {
					images++;
				}
			}
			assertThat(images).isGreaterThanOrEqualTo(1);
		}
	}

	// --- what it says ---------------------------------------------------------------------------------------------------------

	@Test
	void printsTheBusinessTheCustomerTheInvoiceAndItsLines() throws Exception {
		long customer = customerWithAddress("Zz Test Nethmi Perera", "42/3 Test Avenue, Nugegoda");
		long order = order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 2), item("Pimple Care Cream", "3000.00", 1));
		long invoice = invoiceFor(order);
		String number = jdbc.queryForObject("SELECT invoice_no FROM invoices WHERE id = ?", String.class, invoice);
		String orderNo = jdbc.queryForObject("SELECT order_no FROM orders WHERE id = ?", String.class, order);
		String email = jdbc.queryForObject("SELECT email FROM customers WHERE id = ?", String.class, customer);

		byte[] bytes = pdfBytes(invoice);
		String text = textOf(bytes);
		keepSample("order-unpaid", bytes);

		assertThat(has(text, "HALE Cosmetics & Aesthetics", "No. 12, Galle Road", "Colombo 03", "0777654756", "hello@example.lk", "Reg. no. PV 00012345")).as(text).isTrue();
		assertThat(has(text, "Billed to", "Zz Test Nethmi Perera", "94771234567", email, "42/3 Test Avenue, Nugegoda")).as(text).isTrue();
		assertThat(has(text, number, "Issued " + todayInColombo().format(DAY))).as(text).isTrue();
		assertThat(has(text, "Order reference", orderNo, "Product order")).as(text).isTrue();
		assertThat(has(text, "Payment status", "Unpaid")).as(text).isTrue();
		assertThat(has(text, "Description", "Qty", "Unit price", "Line total")).as(text).isTrue();
		assertThat(has(text, "Alpha Arbutin Serum", "Rs. 2,000", "Rs. 4,000", "Pimple Care Cream", "Rs. 3,000")).as(text).isTrue();
		assertThat(has(text, "Subtotal Rs. 7,000", "Total Rs. 7,000")).as(text).isTrue();
		assertThat(has(text, "Balance due Rs. 7,000")).as(text).isTrue();
		assertThat(has(text, "Thank you for choosing HALE.")).as(text).isTrue();
		assertThat(has(readingOrderTextOf(bytes), "Page 1 of 1")).as(readingOrderTextOf(bytes)).isTrue();
		assertThat(has(text, "Terms", "Goods remain the property of HALE until paid in full.")).as(text).isTrue();
		assertThat(has(text, "HALE Cosmetics & Aesthetics \u00B7 No. 12, Galle Road, Colombo 03 \u00B7 0777654756")).as("the footer line").isTrue();
		assertThat(flat(text)).as("no delivery fee, no delivery row").doesNotContain("delivery");
		assertThat(flat(text).indexOf("alphaarbutinserum")).as("lines keep their order").isLessThan(flat(text).indexOf("pimplecarecream"));
	}

	@Test
	void theDeliveryFeeIsItsOwnRowInTheTotalsAsInTheDesign() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2)));

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Subtotal Rs. 4,000", "Delivery Rs. 450", "Total Rs. 4,450")).as(text).isTrue();
		assertThat(flat(text).split("delivery", -1).length - 1).as("Delivery appears once, in the totals").isEqualTo(1);
	}

	@Test
	void aDiscountIsARowWithAMinusSign() throws Exception {
		long order = order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 3));
		long invoice = body(postJson(INVOICES, Map.of("orderId", order, "discount", "750.50"))).get("id").asLong();

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Subtotal Rs. 6,000", "Discount \u2212 Rs. 750.50", "Total Rs. 5,249.50")).as(text).isTrue();
	}

	// The delivery fee is taken out of the table only when the last line really is the fee: called "Delivery", one of them, at the
	// order's fee. Anything else stays where it is, in the table, and the subtotal is the invoice's own.
	private long invoiceWithLastLine(String description, int quantity, String unitPrice) throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2)));
		jdbc.update("UPDATE invoice_lines SET description = ?, quantity = ?, unit_price = ?::numeric, line_total = ?::numeric * ? "
				+ "WHERE id = (SELECT max(id) FROM invoice_lines WHERE invoice_id = ?)", description, quantity, unitPrice, unitPrice, quantity, invoice);
		return invoice;
	}

	@Test
	void aLineThatIsNotCalledDeliveryStaysInTheTableEvenAtTheFee() throws Exception {
		String text = textOf(pdfBytes(invoiceWithLastLine("Zz Test Product", 1, "450.00")));

		assertThat(has(text, "Zz Test Product 1 Rs. 450 Rs. 450", "Subtotal Rs. 4,450")).as(text).isTrue();
		assertThat(flat(text)).doesNotContain("delivery");
	}

	@Test
	void twoDeliveriesAreNotTheDeliveryFee() throws Exception {
		String text = textOf(pdfBytes(invoiceWithLastLine("Delivery", 2, "450.00")));

		assertThat(has(text, "Delivery 2 Rs. 450 Rs. 900", "Subtotal Rs. 4,450")).as(text).isTrue();
		assertThat(flat(text).split("delivery", -1).length - 1).as("Delivery appears once, in the table").isEqualTo(1);
	}

	@Test
	void aDeliveryLineAtAnotherPriceThanTheFeeStaysInTheTable() throws Exception {
		String text = textOf(pdfBytes(invoiceWithLastLine("Delivery", 1, "460.00")));

		assertThat(has(text, "Delivery 1 Rs. 460 Rs. 460", "Subtotal Rs. 4,450")).as(text).isTrue();
		assertThat(flat(text).split("delivery", -1).length - 1).as("Delivery appears once, in the table").isEqualTo(1);
	}

	@Test
	void noDiscountMeansNoDiscountRow() throws Exception {
		String text = textOf(pdfBytes(invoiceFor(anOrder("CONFIRMED"))));

		assertThat(flat(text)).doesNotContain("discount");
	}

	@Test
	void amountsKeepTheirCentsAndGroupThousands() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Big order", "1234567.00", 1), item("Small", "1750.50", 1)));

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Rs. 1,234,567", "Rs. 1,750.50", "Total Rs. 1,236,317.50")).as(text).isTrue();
	}

	// --- appointments ---------------------------------------------------------------------------------------------------------

	@Test
	void aTreatmentInvoiceSaysTreatmentAndGivesTheBookingReference() throws Exception {
		long peel = service("Zz Test Chemical peel", "4000.00", "TREATMENT");
		long appointment = treatment("COMPLETED", peel);
		String ref = jdbc.queryForObject("SELECT ref_no FROM appointments WHERE id = ?", String.class, appointment);

		String text = textOf(pdfBytes(invoiceForAppointment(appointment)));

		assertThat(has(text, "Booking reference", ref, "Treatment", "Zz Test Chemical peel", "Rs. 4,000", "Total Rs. 4,000")).as(text).isTrue();
		assertThat(flat(text)).doesNotContain("orderreference").doesNotContain("productorder");
	}

	@Test
	void aConsultationInvoiceSaysConsultation() throws Exception {
		long consultation = service("Zz Test Skin consultation", "2500.00", "CONSULTATION");

		String text = textOf(pdfBytes(invoiceForAppointment(consultation("COMPLETED", consultation))));

		assertThat(has(text, "Document", "Consultation", "Zz Test Skin consultation", "Rs. 2,500")).as(text).isTrue();
	}

	// --- what has been paid (rule R4) -----------------------------------------------------------------------------------------

	@Test
	void aPartlyPaidInvoiceListsEachPaymentAndTheBalance() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "7950.00", 1)));
		pay(invoice, "CASH", "2000.00");
		pay(invoice, "BANK_TRANSFER", "1000.00");
		String paidOn = todayInColombo().format(DateTimeFormatter.ofPattern("dd MMM", Locale.ENGLISH));

		byte[] bytes = pdfBytes(invoice);
		String text = textOf(bytes);
		keepSample("order-partly-paid", bytes);

		assertThat(has(text, "Partially paid")).as(text).isTrue();
		assertThat(has(text, "Amount paid \u2014 " + paidOn + ", cash Rs. 2,000")).as(text).isTrue();
		assertThat(has(text, "Amount paid \u2014 " + paidOn + ", bank transfer Rs. 1,000")).as(text).isTrue();
		assertThat(has(text, "Balance due Rs. 4,950")).as(text).isTrue();
	}

	@Test
	void eachPaymentShowsItsReferenceAndPaymentsAreListedOldestFirst() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "7950.00", 1)));
		pay(invoice, Map.of("method", "BANK_TRANSFER", "amount", "1000.00", "paidOn", "2026-11-10", "reference", "TXN-4711"));
		pay(invoice, Map.of("method", "CASH", "amount", "2000.00", "paidOn", "2026-11-05"));

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Amount paid \u2014 10 Nov, bank transfer (TXN-4711) Rs. 1,000")).as(text).isTrue();
		assertThat(has(text, "Amount paid \u2014 05 Nov, cash Rs. 2,000")).as(text).isTrue();
		assertThat(flat(text).indexOf("05nov,cash")).as("the earlier payment comes first").isLessThan(flat(text).indexOf("10nov,banktransfer"));
		assertThat(flat(text)).as("a payment with no reference has no brackets").doesNotContain("cash(");
	}

	@Test
	void aPaidInvoiceSaysPaidAndOwesNothing() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		pay(invoice, "BANK_TRANSFER", "2000.00");

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Payment status", "Paid", "Balance due Rs. 0")).as(text).isTrue();
		assertThat(flat(text)).doesNotContain("partiallypaid").doesNotContain("unpaid");
	}

	@Test
	void anUnpaidInvoiceHasNoAmountPaidRow() throws Exception {
		String text = textOf(pdfBytes(invoiceFor(anOrder("CONFIRMED"))));

		assertThat(flat(text)).doesNotContain("amountpaid");
	}

	// --- the payment method and the bank account -------------------------------------------------------------------------------

	@Test
	void aBankTransferOrderShowsTheBankDetailsWithTheInvoiceNumberAsTheReference() throws Exception {
		long order = anOrder("CONFIRMED");
		jdbc.update("UPDATE orders SET payment_preference = 'BANK_TRANSFER' WHERE id = ?", order);
		long invoice = invoiceFor(order);
		String number = jdbc.queryForObject("SELECT invoice_no FROM invoices WHERE id = ?", String.class, invoice);

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Payment method", "Bank transfer", "Bank details", "Test Bank PLC", "Account name: HALE Test Account",
				"Account no: 000 1234 5678", "Reference: " + number)).as(text).isTrue();
	}

	@Test
	void aCashOrderShowsCashAndNoBankDetails() throws Exception {
		String text = textOf(pdfBytes(invoiceFor(anOrder("CONFIRMED"))));

		assertThat(has(text, "Payment method", "Cash")).as(text).isTrue();
		assertThat(flat(text)).doesNotContain("bankdetails").doesNotContain("testbankplc");
	}

	@Test
	void anAppointmentInvoiceOffersCashOrBankTransfer() throws Exception {
		String text = textOf(pdfBytes(invoiceForAppointment(treatment("COMPLETED", service("Zz Test Peel", "1500.00", "TREATMENT")))));

		assertThat(has(text, "Payment method", "Cash or bank transfer", "Bank details", "Test Bank PLC")).as(text).isTrue();
	}

	// --- a void invoice ---------------------------------------------------------------------------------------------------------

	@Test
	void aVoidInvoiceIsMarkedVoidWithItsReasonItsPaymentsAndNoBalanceToCollect() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));
		pay(invoice, "CASH", "500.00");
		voidInvoice(invoice, "Issued against the wrong order");

		byte[] bytes = pdfBytes(invoice);
		String text = textOf(bytes);
		keepSample("order-void", bytes);

		assertThat(has(text, "Payment status", "Void")).as(text).isTrue();
		assertThat(has(text, "Voided " + todayInColombo().format(DAY))).as(text).isTrue();
		assertThat(has(text, "Reason for void", "Issued against the wrong order")).as(text).isTrue();
		assertThat(has(text, "Amount paid", "Rs. 500", "Balance due", "Not collectable \u2014 voided")).as(text).isTrue();
		assertThat(flat(text)).as("the watermark is on the page").contains("void");
		assertThat(flat(text).split("void", -1).length - 1).as("Void appears in the status, the date, the reason, the balance and the mark").isGreaterThanOrEqualTo(4);
		assertThat(flat(text)).doesNotContain("bankdetails");
	}

	@Test
	void theDateAnInvoiceWasVoidedIsTheDateInColomboNotInUtc() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		voidInvoice(invoice, "Duplicate");
		// 20:00 UTC on 10 Nov is 01:30 on 11 Nov in Colombo.
		jdbc.update("UPDATE invoices SET updated_at = TIMESTAMPTZ '2026-11-10 20:00:00+00' WHERE id = ?", invoice);

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Voided 11 Nov 2026")).as(text).isTrue();
	}

	@Test
	void aVoidInvoiceWithNoPaymentsStillSaysAmountPaidRs0() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		voidInvoice(invoice, "Duplicate");

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Amount paid Rs. 0", "Balance due", "Not collectable \u2014 voided")).as(text).isTrue();
	}

	@Test
	void aVoidBankTransferInvoiceShowsItsReasonInsteadOfTheBankDetails() throws Exception {
		long order = anOrder("CONFIRMED");
		jdbc.update("UPDATE orders SET payment_preference = 'BANK_TRANSFER' WHERE id = ?", order);
		long invoice = invoiceFor(order);
		voidInvoice(invoice, "Duplicate");

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Payment method", "Bank transfer", "Reason for void", "Duplicate")).as(text).isTrue();
		assertThat(flat(text)).doesNotContain("bankdetails").doesNotContain("testbankplc");
	}

	// The Void mark: clay at 12% strength over white is a pale pink of about (245, 235, 232), nothing else on the page is that colour,
	// and the mark is turned 22 degrees (rising to the right) and sits in the middle of the page.
	@Test
	void theVoidMarkIsFaintClayTurnedAndInTheMiddleOfThePage() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		voidInvoice(invoice, "Wrong customer");
		byte[] bytes = pdfBytes(invoice);
		assertThat(fillColours(bytes)).as("the mark is drawn in clay").contains("a8563f");
		assertThat(fillColours(bytes).get(0)).as("and drawn first, so the page's own content is drawn over it").isEqualTo("a8563f");

		BufferedImage page = pictureOfFirstPage(bytes);
		int count = 0, minX = Integer.MAX_VALUE, maxX = -1, minY = Integer.MAX_VALUE, maxY = -1;
		double leftY = 0, rightY = 0;
		int leftCount = 0, rightCount = 0;
		// Only the body of the page is searched: the status pill above it is clay too, and the faint edges of its letters are the same
		// pale colour as the mark.
		for (int y = 250; y < 700; y++) {
			for (int x = 0; x < page.getWidth(); x++) {
				int rgb = page.getRGB(x, y);
				if (Math.abs(((rgb >> 16) & 0xFF) - 245) <= 2 && Math.abs(((rgb >> 8) & 0xFF) - 235) <= 2 && Math.abs((rgb & 0xFF) - 232) <= 2) {
					count++;
					minX = Math.min(minX, x);
					maxX = Math.max(maxX, x);
					minY = Math.min(minY, y);
					maxY = Math.max(maxY, y);
				}
			}
		}
		for (int y = minY; y <= maxY; y++) {
			for (int x = minX; x <= maxX; x++) {
				int rgb = page.getRGB(x, y);
				if (Math.abs(((rgb >> 16) & 0xFF) - 245) <= 2 && Math.abs(((rgb >> 8) & 0xFF) - 235) <= 2 && Math.abs((rgb & 0xFF) - 232) <= 2) {
					if (x < minX + (maxX - minX) / 3) {
						leftY += y;
						leftCount++;
					}
					else if (x > maxX - (maxX - minX) / 3) {
						rightY += y;
						rightCount++;
					}
				}
			}
		}
		String where = "the mark covers x " + minX + "-" + maxX + ", y " + minY + "-" + maxY + ", " + count + " pixels";

		assertThat(count).as(where).isGreaterThan(2000);
		assertThat((double) (maxX - minX)).as("112.5 pt letters with the design's 0.14 em spacing: " + where).isBetween(290.0, 326.0);
		assertThat((double) (maxY - minY)).as(where).isBetween(145.0, 170.0);
		assertThat((minX + maxX) / 2.0).as(where).isCloseTo(page.getWidth() / 2.0, within(15.0));
		assertThat((minY + maxY) / 2.0).as(where).isCloseTo(page.getHeight() / 2.0, within(15.0));
		assertThat((maxY - minY) / (double) (maxX - minX)).as("turned, not flat: " + where).isBetween(0.4, 0.7);
		assertThat(leftY / leftCount).as("it rises to the right: " + where).isGreaterThan(rightY / rightCount + 40);
	}

	@Test
	void eachStatusHasItsOwnPillColour() throws Exception {
		long unpaid = invoiceFor(anOrder("CONFIRMED"));
		long partly = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "7950.00", 1)));
		pay(partly, "CASH", "1000.00");
		long paid = invoiceFor(anOrder("CONFIRMED"));
		pay(paid, "CASH", "2000.00");
		long voided = invoiceFor(anOrder("CONFIRMED"));
		voidInvoice(voided, "Duplicate");

		// The text colour of each tone is used nowhere else on the invoice, so it says which tone the status pill is drawn in.
		// The sand box behind "Balance due" (f6eede) is for an invoice that is still live; a void one has a plain outline.
		assertThat(fillColours(pdfBytes(unpaid))).as("unpaid: plain").contains("cbbfae", "f6eede").doesNotContain("7f6128", "2f4a3b", "8e432f");
		assertThat(fillColours(pdfBytes(partly))).as("partially paid: gold").contains("7f6128", "f6eede").doesNotContain("cbbfae", "2f4a3b", "8e432f");
		assertThat(fillColours(pdfBytes(paid))).as("paid: forest").contains("3f5d4c", "2f4a3b", "f2f4f2", "f6eede").doesNotContain("cbbfae", "7f6128", "8e432f");
		assertThat(fillColours(pdfBytes(voided))).as("void: clay").contains("a8563f", "8e432f", "f9f3f2").doesNotContain("cbbfae", "7f6128", "2f4a3b", "f6eede");
	}

	// The Void mark is drawn with wide letter spacing and a faint colour. If those settings carried on into the page's own text, every
	// word would be spread out and faint (the text would still read the same, so this measures a word's width).
	@Test
	void theVoidMarkDoesNotSpreadOutOrFadeTheRestOfThePage() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));
		long live = invoiceFor(order("CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));
		voidInvoice(invoice, "Issued against the wrong order");

		float voided = widthOfWord(pdfBytes(invoice), "Arbutin");
		float normal = widthOfWord(pdfBytes(live), "Arbutin");

		assertThat(normal).as("a word on a live invoice").isBetween(25f, 60f);
		assertThat(voided).as("the same word on the void invoice").isCloseTo(normal, within(0.5f));
	}

	@Test
	void aLiveInvoiceHasNoVoidMarkOrReason() throws Exception {
		String text = textOf(pdfBytes(invoiceFor(anOrder("CONFIRMED"))));

		assertThat(flat(text)).doesNotContain("void").doesNotContain("reasonforvoid");
	}

	// --- the same invoice is the same file ----------------------------------------------------------------------------------------

	@Test
	void downloadingTheSameInvoiceAgainGivesTheSameFileByteForByte() throws Exception {
		long invoice = invoiceFor(order("CONFIRMED", "450.00", item("Alpha Arbutin Serum", "2000.00", 2), item("Pimple Care Cream", "3000.00", 1)));
		pay(invoice, "CASH", "1000.00");

		byte[] first = pdfBytes(invoice);
		Thread.sleep(1100);
		byte[] second = pdfBytes(invoice);

		assertThat(second).isEqualTo(first);
	}

	@Test
	void aVoidInvoiceIsAlsoTheSameFileEachTime() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		voidInvoice(invoice, "Wrong customer");

		byte[] first = pdfBytes(invoice);
		Thread.sleep(1100);

		assertThat(pdfBytes(invoice)).isEqualTo(first);
	}

	@Test
	void whenWhatItShowsChangesTheFileChangesAndThenStaysTheSameAgain() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		byte[] before = pdfBytes(invoice);

		pay(invoice, "CASH", "500.00");
		byte[] after = pdfBytes(invoice);

		assertThat(after).isNotEqualTo(before);
		assertThat(pdfBytes(invoice)).isEqualTo(after);
	}

	@Test
	void twoDifferentInvoicesAreDifferentFiles() throws Exception {
		assertThat(pdfBytes(invoiceFor(anOrder("CONFIRMED")))).isNotEqualTo(pdfBytes(invoiceFor(anOrder("CONFIRMED"))));
	}

	@Test
	void theFileIsSignedWithTheBusinessAndNotWithTheLibrary() throws Exception {
		try (PDDocument document = open(pdfBytes(invoiceFor(anOrder("CONFIRMED"))))) {
			var info = document.getDocumentInformation();
			assertThat(info.getAuthor()).isEqualTo("HALE Cosmetics & Aesthetics");
			assertThat(info.getCreator()).isEqualTo("HALE Cosmetics & Aesthetics");
			assertThat(info.getProducer()).isEqualTo("HALE Cosmetics invoices");
		}
	}

	@Test
	void theFileIdentifierFollowsWhatTheFileShows() throws Exception {
		long first = invoiceFor(anOrder("CONFIRMED"));
		long second = invoiceFor(anOrder("CONFIRMED"));
		byte[] identifier = identifierOf(pdfBytes(first));

		assertThat(identifierOf(pdfBytes(first))).as("the same invoice, the same identifier").isEqualTo(identifier);
		assertThat(identifierOf(pdfBytes(second))).as("another invoice").isNotEqualTo(identifier);
		pay(first, "CASH", "500.00");
		assertThat(identifierOf(pdfBytes(first))).as("the same invoice after a payment").isNotEqualTo(identifier);
	}

	@Test
	void theFileRecordsTheIssueDateNotTheMomentItWasDrawn() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		jdbc.update("UPDATE invoices SET issue_date = DATE '2026-10-01' WHERE id = ?", invoice);

		try (PDDocument document = open(pdfBytes(invoice))) {
			var created = document.getDocumentInformation().getCreationDate();
			assertThat(created.toInstant().atZone(java.time.ZoneId.of("Asia/Colombo")).toLocalDate()).isEqualTo(LocalDate.of(2026, 10, 1));
			assertThat(created.toInstant()).as("midnight in Colombo").isEqualTo(LocalDate.of(2026, 10, 1).atStartOfDay(java.time.ZoneId.of("Asia/Colombo")).toInstant());
			assertThat(document.getDocumentInformation().getModificationDate().toInstant()).isEqualTo(created.toInstant());
		}
	}

	// --- long invoices ---------------------------------------------------------------------------------------------------------

	@Test
	void aLongInvoiceRunsOntoMorePagesWithEveryLineAndTheHeadingRepeated() throws Exception {
		Item[] items = new Item[45];
		for (int index = 0; index < items.length; index++) {
			items[index] = item("Zz Test Product number " + (index + 1), "100.00", 1);
		}
		long invoice = invoiceFor(order("CONFIRMED", "0.00", items));

		byte[] bytes = pdfBytes(invoice);
		String text = textOf(bytes);
		keepSample("order-long", bytes);

		assertThat(pagesOf(bytes)).isGreaterThanOrEqualTo(2);
		for (int index = 1; index <= items.length; index++) {
			assertThat(has(text, "Zz Test Product number " + index + " ")).as("line " + index).isTrue();
		}
		assertThat(flat(text).split("linetotal", -1).length - 1).as("the table heading is on every page").isEqualTo(pagesOf(bytes));
		String reading = readingOrderTextOf(bytes);
		assertThat(has(reading, "Page 1 of " + pagesOf(bytes), "Page " + pagesOf(bytes) + " of " + pagesOf(bytes))).as(reading).isTrue();
		assertThat(has(text, "Total Rs. 4,500")).as(text).isTrue();
	}

	@Test
	void aVeryLongDescriptionWrapsInsteadOfBreakingTheFile() throws Exception {
		String longName = "Zz Test " + "Extra strength brightening serum ".repeat(4).trim();
		long invoice = invoiceFor(order("CONFIRMED", "0.00", item(longName, "2000.00", 1)));

		byte[] bytes = pdfBytes(invoice);

		assertThat(pagesOf(bytes)).isEqualTo(1);
		assertThat(has(textOf(bytes), longName)).isTrue();
	}

	// --- text from people is text, never markup ---------------------------------------------------------------------------------

	@Test
	void namesAndDescriptionsWithMarkupAndQuotesArePrintedAsTheyAre() throws Exception {
		long customer = customer("Zz Test <b>Nimali</b> & \"Sons\" O'Neil");
		long invoice = invoiceFor(order(customer, "CONFIRMED", "0.00", item("Serum <script>alert(1)</script> & more", "2000.00", 1)));

		String text = textOf(pdfBytes(invoice));

		assertThat(has(text, "Zz Test <b>Nimali</b> & \"Sons\" O'Neil")).as(text).isTrue();
		assertThat(has(text, "Serum <script>alert(1)</script> & more")).as(text).isTrue();
	}

	@Test
	void controlCharactersInANameDoNotBreakTheFile() throws Exception {
		long customer = customer("Zz Test Bell\u0007Ringer \u000B Perera");
		long invoice = invoiceFor(order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));

		BytesReply reply = pdf(invoice);

		assertThat(reply.status()).isEqualTo(200);
		assertThat(has(textOf(reply.body()), "Perera", "Alpha Arbutin Serum")).isTrue();
	}

	@Test
	void aNameInAScriptTheFontsLackDoesNotBreakTheFile() throws Exception {
		long customer = customer("Zz Test \u0DB1\u0DD9\u0DAD\u0DCA\u0DB8\u0DD2 Perera");
		long invoice = invoiceFor(order(customer, "CONFIRMED", "0.00", item("Alpha Arbutin Serum", "2000.00", 1)));

		BytesReply reply = pdf(invoice);

		assertThat(reply.status()).isEqualTo(200);
		assertThat(has(textOf(reply.body()), "Perera", "Alpha Arbutin Serum")).isTrue();
	}

	// --- the request -----------------------------------------------------------------------------------------------------------

	@Test
	void aGuestIs401AndACustomerIs403() throws Exception {
		long invoice = invoiceFor(anOrder("CONFIRMED"));
		Session customer = TestSessions.loginAs(Role.CUSTOMER, users, encoder, http, json);

		assertThat(http.getFile(INVOICES + "/" + invoice + "/pdf").status()).isEqualTo(401);
		assertThat(http.getFile(INVOICES + "/" + invoice + "/pdf", customer.headers()).status()).isEqualTo(403);
	}

	@Test
	void anInvoiceThatDoesNotExistIs404AndAnIdThatIsNotANumberIs400() throws Exception {
		assertThat(pdf(999_999_999L).status()).isEqualTo(404);
		assertThat(http.getFile(INVOICES + "/abc/pdf", owner.headers()).status()).isEqualTo(400);
	}
}
