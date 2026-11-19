package lk.halecosmetics.backend.billing;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.Test;

import lk.halecosmetics.backend.TestHttp.Reply;
import tools.jackson.databind.JsonNode;

// POST /admin/invoices with an appointmentId (A13): an appointment is invoiced once it is Completed, as one line with the
// service's name and price as they are when the invoice is made (rule R7), so a later price change never alters it.
class CreateInvoiceFromAppointmentTests extends AdminBillingTestBase {

	@Test
	void invoicesACompletedTreatmentAsOneLineWithTheServiceNameAndPrice() throws Exception {
		long customer = customer("Zz Test Shanika Fernando");
		long peel = service("Zz Test Chemical peel", "4000.00", "TREATMENT");
		long appointment = appointment(customer, "COMPLETED", "TREATMENT", peel);

		Reply reply = createForAppointment(appointment);

		assertThat(reply.status()).isEqualTo(201);
		JsonNode invoice = body(reply);
		long id = invoice.get("id").asLong();
		assertThat(reply.headers().firstValue("Location")).hasValue("http://localhost:" + port + INVOICES + "/" + id);
		assertThat(invoice.get("status").asString()).isEqualTo("UNPAID");
		assertThat(invoice.get("customer").get("id").asLong()).isEqualTo(customer);
		assertThat(invoice.get("customer").get("fullName").asString()).isEqualTo("Zz Test Shanika Fernando");
		assertThat(invoice.get("source").get("type").asString()).isEqualTo("APPOINTMENT");
		assertThat(invoice.get("source").get("id").asLong()).isEqualTo(appointment);
		assertThat(invoice.get("source").get("refNo").asString())
				.isEqualTo(jdbc.queryForObject("SELECT ref_no FROM appointments WHERE id = ?", String.class, appointment));
		assertThat(invoice.get("lines")).hasSize(1);
		assertThat(invoice.get("lines").get(0).get("description").asString()).isEqualTo("Zz Test Chemical peel");
		assertThat(invoice.get("lines").get(0).get("quantity").asInt()).isEqualTo(1);
		assertThat(invoice.get("lines").get(0).get("unitPrice").asString()).isEqualTo("4000.00");
		assertThat(invoice.get("lines").get(0).get("lineTotal").asString()).isEqualTo("4000.00");
		assertThat(invoice.get("subtotal").asString()).isEqualTo("4000.00");
		assertThat(invoice.get("total").asString()).isEqualTo("4000.00");
		assertThat(invoice.get("balance").asString()).isEqualTo("4000.00");
	}

	@Test
	void invoicesACompletedConsultationWithItsConsultationPrice() throws Exception {
		long consultation = service("Zz Test Skin consultation", "2500.00", "CONSULTATION");

		JsonNode invoice = body(createForAppointment(consultation("COMPLETED", consultation)));

		assertThat(invoice.get("lines").get(0).get("description").asString()).isEqualTo("Zz Test Skin consultation");
		assertThat(invoice.get("total").asString()).isEqualTo("2500.00");
		assertThat(invoice.get("source").get("type").asString()).isEqualTo("APPOINTMENT");
	}

	@Test
	void theAnswerHasTheSameFieldsAsForAnOrder() throws Exception {
		JsonNode invoice = body(createForAppointment(treatment("COMPLETED", service("Zz Test Peel", "1500.00", "TREATMENT"))));

		assertThat(invoice.propertyNames()).containsExactlyInAnyOrder("id", "invoiceNo", "status", "issueDate", "customer", "source", "lines",
				"subtotal", "discount", "total", "paid", "balance", "payments");
		assertThat(invoice.get("source").propertyNames()).containsExactlyInAnyOrder("type", "id", "refNo");
	}

	@Test
	void onlyACompletedAppointmentMayBeInvoiced() throws Exception {
		long peel = service("Zz Test Peel", "1500.00", "TREATMENT");

		for (String status : new String[] { "REQUESTED", "CONFIRMED", "REJECTED", "CANCELLED" }) {
			Reply reply = createForAppointment(treatment(status, peel));

			assertThat(reply.status()).as(status).isEqualTo(409);
			assertThat(body(reply).get("code").asString()).as(status).isEqualTo("INVALID_STATUS_TRANSITION");
			assertThat(body(reply).get("message").asString()).as(status).isEqualTo("An appointment can be invoiced only once it is Completed.");
		}
		assertThat(invoiceCount()).isZero();
		assertThat(createForAppointment(treatment("COMPLETED", peel)).status()).isEqualTo(201);
	}

	// --- rule R7: the price is the service's, at the moment of invoicing ---------------------------------------------------

	@Test
	void usesTheServicesPriceNowNotWhatItWasWhenTheAppointmentWasMade() throws Exception {
		long peel = service("Zz Test Peel", "4000.00", "TREATMENT");
		long appointment = treatment("COMPLETED", peel);
		jdbc.update("UPDATE services SET price = 4500.00 WHERE id = ?", peel);

		JsonNode invoice = body(createForAppointment(appointment));

		assertThat(invoice.get("lines").get(0).get("unitPrice").asString()).isEqualTo("4500.00");
		assertThat(invoice.get("total").asString()).isEqualTo("4500.00");
	}

	@Test
	void theInvoiceKeepsTheNameAndPriceWhenTheServiceChangesLater() throws Exception {
		long peel = service("Zz Test Peel", "4000.00", "TREATMENT");
		long invoice = invoiceForAppointment(treatment("COMPLETED", peel));

		jdbc.update("UPDATE services SET price = 9999.00, name = 'Zz Test Renamed' WHERE id = ?", peel);
		JsonNode detail = body(ownerGet(INVOICES + "/" + invoice));

		assertThat(detail.get("lines").get(0).get("description").asString()).isEqualTo("Zz Test Peel");
		assertThat(detail.get("lines").get(0).get("unitPrice").asString()).isEqualTo("4000.00");
		assertThat(detail.get("total").asString()).isEqualTo("4000.00");
	}

	@Test
	void anythingTheClientSendsForALineOrATotalIsIgnored() throws Exception {
		long appointment = treatment("COMPLETED", service("Zz Test Peel", "4000.00", "TREATMENT"));

		JsonNode invoice = body(postJson(INVOICES, Map.of("appointmentId", appointment, "total", "1.00", "subtotal", "1.00", "status", "PAID",
				"lines", List.of(Map.of("description", "Free", "quantity", 1, "unitPrice", "0.01")))));

		assertThat(invoice.get("total").asString()).isEqualTo("4000.00");
		assertThat(invoice.get("status").asString()).isEqualTo("UNPAID");
		assertThat(invoice.get("lines").get(0).get("description").asString()).isEqualTo("Zz Test Peel");
	}

	@Test
	void anAppointmentWithNoServiceOrAFreeOneHasNothingToInvoice() throws Exception {
		long noService = consultation("COMPLETED", null);
		long free = treatment("COMPLETED", service("Zz Test Free look", "0.00", "TREATMENT"));

		for (long appointment : new long[] { noService, free }) {
			Reply reply = createForAppointment(appointment);

			assertThat(reply.status()).isEqualTo(409);
			assertThat(body(reply).get("code").asString()).isEqualTo("NOTHING_TO_INVOICE");
		}
		assertThat(invoiceCount()).isZero();
	}

	// --- the discount ----------------------------------------------------------------------------------------------------

	@Test
	void aDiscountComesOffTheServicePrice() throws Exception {
		long appointment = treatment("COMPLETED", service("Zz Test Peel", "4000.00", "TREATMENT"));

		JsonNode invoice = body(postJson(INVOICES, Map.of("appointmentId", appointment, "discount", "500.00")));

		assertThat(invoice.get("subtotal").asString()).isEqualTo("4000.00");
		assertThat(invoice.get("discount").asString()).isEqualTo("500.00");
		assertThat(invoice.get("total").asString()).isEqualTo("3500.00");
	}

	@Test
	void aDiscountOfTheWholePriceIs400() throws Exception {
		long appointment = treatment("COMPLETED", service("Zz Test Peel", "4000.00", "TREATMENT"));

		Reply reply = postJson(INVOICES, Map.of("appointmentId", appointment, "discount", "4000.00"));

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldsIn(body(reply))).containsExactly("discount");
	}

	// --- one live invoice, the number, the request ------------------------------------------------------------------------

	@Test
	void aSecondInvoiceForTheSameAppointmentIs409AndAVoidOneFreesIt() throws Exception {
		long appointment = treatment("COMPLETED", service("Zz Test Peel", "4000.00", "TREATMENT"));
		long first = invoiceForAppointment(appointment);

		Reply second = createForAppointment(appointment);

		assertThat(second.status()).isEqualTo(409);
		assertThat(body(second).get("code").asString()).isEqualTo("INVOICE_EXISTS");
		markVoid(first, "Issued in error");
		assertThat(createForAppointment(appointment).status()).isEqualTo(201);
	}

	@Test
	void severalInvoicesForOneAppointmentAtOnceLeaveExactlyOne() throws Exception {
		for (int round = 0; round < 3; round++) {
			long appointment = treatment("COMPLETED", service("Zz Test Peel " + round, "4000.00", "TREATMENT"));
			List<Callable<Reply>> calls = new ArrayList<>();
			for (int index = 0; index < 6; index++) {
				calls.add(() -> createForAppointment(appointment));
			}

			List<Reply> replies = atTheSameTime(calls);

			List<Integer> statuses = replies.stream().map(Reply::status).toList();
			assertThat(statuses.stream().filter(status -> status == 201).count()).as("round %d: %s", round, statuses).isEqualTo(1);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as("round %d: %s", round, statuses).isEqualTo(5);
			String winner = null;
			for (Reply reply : replies) {
				if (reply.status() == 201) {
					winner = body(reply).get("invoiceNo").asString();
				}
			}
			for (Reply reply : replies) {
				if (reply.status() == 409) {
					assertThat(body(reply).get("code").asString()).isEqualTo("INVOICE_EXISTS");
					assertThat(body(reply).get("message").asString()).as("round %d", round).contains(winner);
				}
			}
			assertThat(jdbc.queryForObject("SELECT count(*) FROM invoices WHERE appointment_id = ?", Integer.class, appointment)).isEqualTo(1);
		}
	}

	@Test
	void ordersAndAppointmentsShareOneNumberSequence() throws Exception {
		JsonNode forOrder = body(createFor(anOrder("CONFIRMED")));
		JsonNode forAppointment = body(createForAppointment(treatment("COMPLETED", service("Zz Test Peel", "1500.00", "TREATMENT"))));
		JsonNode forOrderAgain = body(createFor(anOrder("CONFIRMED")));

		long a = Long.parseLong(forOrder.get("invoiceNo").asString().substring(3));
		long b = Long.parseLong(forAppointment.get("invoiceNo").asString().substring(3));
		long c = Long.parseLong(forOrderAgain.get("invoiceNo").asString().substring(3));
		assertThat(b).isEqualTo(a + 1);
		assertThat(c).isEqualTo(b + 1);
	}

	@Test
	void anAppointmentThatDoesNotExistIs400OnAppointmentId() throws Exception {
		Reply reply = createForAppointment(999_999_999L);

		assertThat(reply.status()).isEqualTo(400);
		assertThat(fieldsIn(body(reply))).containsExactly("appointmentId");
	}
}
