package lk.halecosmetics.backend.billing;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.booking.Appointment;
import lk.halecosmetics.backend.booking.AppointmentRepository;
import lk.halecosmetics.backend.booking.AppointmentStatus;
import lk.halecosmetics.backend.catalog.AestheticService;
import lk.halecosmetics.backend.common.ConflictException;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.common.NotFoundException;
import lk.halecosmetics.backend.common.PageResponse;
import lk.halecosmetics.backend.orders.Order;
import lk.halecosmetics.backend.orders.OrderItem;
import lk.halecosmetics.backend.orders.OrderRepository;
import lk.halecosmetics.backend.orders.OrderStatus;

// Making and reading invoices (A13, A15). Every figure on an invoice is worked out here from what is stored (rule R7): the lines
// copy the order's items or the service's name and price, and the request carries only which one to invoice and a discount. An
// invoice starts Unpaid and only a recorded payment changes that (rule R4).
@Service
@Transactional
public class InvoiceService {

	private static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");
	private static final BigDecimal NOTHING = new BigDecimal("0.00");

	private final InvoiceRepository invoices;
	private final InvoiceLineRepository lines;
	private final PaymentRepository payments;
	private final OrderRepository orders;
	private final AppointmentRepository appointments;

	public InvoiceService(InvoiceRepository invoices, InvoiceLineRepository lines, PaymentRepository payments, OrderRepository orders,
			AppointmentRepository appointments) {
		this.invoices = invoices;
		this.lines = lines;
		this.payments = payments;
		this.orders = orders;
		this.appointments = appointments;
	}

	// What there is to invoice: who it is for, what it was made from, and its lines. Found from an order or from an appointment.
	private record Billable(Customer customer, Order order, Appointment appointment, List<Invoice.Line> lines) {
	}

	public InvoiceResponse create(InvoiceRequest request) {
		Billable billable = billableFrom(request);
		BigDecimal discount = request.discount() == null ? NOTHING : request.discount().setScale(2);

		BigDecimal subtotal = billable.lines().stream().map(line -> line.unitPrice().multiply(BigDecimal.valueOf(line.quantity())))
				.reduce(NOTHING, BigDecimal::add);
		if (subtotal.signum() == 0) {
			throw new ConflictException("NOTHING_TO_INVOICE", "There is nothing to invoice: the total is 0.");
		}
		if (discount.compareTo(subtotal) >= 0) {
			throw new InvalidRequestException("discount", "The discount must be less than the total, because an invoice must be for something.");
		}

		// The number is taken last, after every check, so a refused request uses none. A number is still lost if the save below
		// fails: that is fine, because numbers only have to be unique and never reused, not unbroken.
		String invoiceNo = String.format("HC-%04d", invoices.nextInvoiceNumber());
		Invoice invoice = Invoice.issue(invoiceNo, billable.customer(), billable.order(), billable.appointment(), LocalDate.now(COLOMBO),
				billable.lines(), discount);
		// Two requests for the same order or appointment take turns (the row is locked), so the second never gets this far. If some
		// other path ever did, the database's unique index would refuse it here: the invoice is not saved, and the failure is
		// loud instead of being passed off as "already invoiced".
		invoices.saveAndFlush(invoice);
		return InvoiceResponse.from(invoice, invoice.getLines(), List.of());
	}

	@Transactional(readOnly = true)
	public InvoiceResponse get(Long id) {
		Invoice invoice = invoices.findWithSourceById(id).orElseThrow(() -> new NotFoundException("That invoice does not exist."));
		return detailOf(invoice);
	}

	private InvoiceResponse detailOf(Invoice invoice) {
		return InvoiceResponse.from(invoice, lines.findByInvoiceIdOrderByIdAsc(invoice.getId()),
				payments.findByInvoiceIdOrderByPaidOnAscIdAsc(invoice.getId()));
	}

	// Records a payment (A14). In ONE transaction, with the invoice's row locked: the payment is written and the status is worked out
	// again from the payments' total (rule R4). The lock makes two payments at the same moment take turns, so they can never both
	// pass the balance check, and a payment can never land on an invoice that has just been voided. More than is owed is refused.
	public InvoiceResponse recordPayment(Long invoiceId, PaymentRequest request) {
		LocalDate today = LocalDate.now(COLOMBO);
		LocalDate paidOn = request.paidOn() != null ? request.paidOn() : today;
		if (paidOn.isAfter(today)) {
			throw new InvalidRequestException("paidOn", "A payment cannot be dated in the future.");
		}

		Invoice invoice = invoices.findForUpdateById(invoiceId).orElseThrow(() -> new NotFoundException("That invoice does not exist."));
		if (invoice.getStatus() == InvoiceStatus.VOID) {
			throw new ConflictException("INVALID_STATUS_TRANSITION", "A void invoice accepts no payments.");
		}
		BigDecimal paidSoFar = payments.totalPaid(invoiceId).setScale(2);
		BigDecimal balance = invoice.getTotal().subtract(paidSoFar);
		if (balance.signum() == 0) {
			throw new ConflictException("OVERPAYMENT", "That invoice is already paid in full.");
		}
		BigDecimal amount = request.amount().setScale(2);
		if (amount.compareTo(balance) > 0) {
			throw new ConflictException("OVERPAYMENT", "The payment is more than the balance: " + balance.toPlainString() + " is still owed.");
		}

		payments.save(Payment.record(invoice, request.method(), amount, paidOn, request.reference()));
		invoice.followPayments(paidSoFar.add(amount));
		invoices.flush();
		return detailOf(invoice);
	}

	// Voids an invoice (A14): the document is kept with its number, lines and payments, marked Void with the reason, and owes nothing
	// any more. It cannot be undone, and it frees the order or appointment for a replacement. The row is locked, so two voids at once
	// leave one success and one "already void".
	public InvoiceResponse voidInvoice(Long invoiceId, VoidRequest request) {
		Invoice invoice = invoices.findForUpdateById(invoiceId).orElseThrow(() -> new NotFoundException("That invoice does not exist."));
		if (invoice.getStatus() == InvoiceStatus.VOID) {
			throw new ConflictException("INVALID_STATUS_TRANSITION", "That invoice is already void.");
		}
		invoice.voidFor(request.reason());
		invoices.flush();
		return detailOf(invoice);
	}

	@Transactional(readOnly = true)
	public PageResponse<InvoiceSummaryResponse> list(InvoiceStatus status, String search, LocalDate from, LocalDate to, int page, int size) {
		if (from != null && to != null && to.isBefore(from)) {
			throw new InvalidRequestException("to", "The end date cannot be before the start date.");
		}
		Specification<Invoice> filter = Specification.unrestricted();
		if (status != null) {
			filter = filter.and(InvoiceSpecifications.hasStatus(status));
		}
		if (search != null && !search.isBlank()) {
			filter = filter.and(InvoiceSpecifications.matches(search.trim()));
		}
		if (from != null) {
			filter = filter.and(InvoiceSpecifications.issuedFrom(from));
		}
		if (to != null) {
			filter = filter.and(InvoiceSpecifications.issuedUntil(to));
		}
		Sort newestFirst = Sort.by(Sort.Order.desc("issueDate"), Sort.Order.desc("id"));
		Page<Invoice> found = invoices.findAll(filter, PageRequest.of(page, size, newestFirst));

		Map<Long, BigDecimal> paid = found.getContent().isEmpty() ? Map.of()
				: payments.paidOn(found.getContent().stream().map(Invoice::getId).toList()).stream()
						.collect(Collectors.toMap(PaymentRepository.PaidAmount::getInvoiceId, PaymentRepository.PaidAmount::getPaid));
		return PageResponse.from(found.map(invoice -> InvoiceSummaryResponse.from(invoice, paid.getOrDefault(invoice.getId(), NOTHING))));
	}

	// --- where an invoice comes from -------------------------------------------------------------------------------------

	private Billable billableFrom(InvoiceRequest request) {
		if (request.orderId() == null && request.appointmentId() == null) {
			throw new InvalidRequestException("orderId", "Choose the order or the appointment to invoice.");
		}
		if (request.orderId() != null && request.appointmentId() != null) {
			throw new InvalidRequestException("appointmentId", "Give an order or an appointment, not both.");
		}
		return request.orderId() != null ? fromOrder(request.orderId()) : fromAppointment(request.appointmentId());
	}

	// The order's row is locked while the invoice is made (select ... for update), so two requests for the same order take turns: the
	// second waits, then finds the first's invoice and says which it is. (The database's unique index is the backstop behind this.)
	// An order in any status but Cancelled may be invoiced: a customer who pays by bank transfer often pays before it is ready.
	private Billable fromOrder(Long orderId) {
		Order order = orders.findForUpdateById(orderId).orElseThrow(() -> new InvalidRequestException("orderId", "That order does not exist."));
		if (order.getStatus() == OrderStatus.CANCELLED) {
			throw new ConflictException("INVALID_STATUS_TRANSITION", "A cancelled order cannot be invoiced.");
		}
		requireNoLiveInvoice(invoices.findFirstByOrderIdAndStatusNot(orderId, InvoiceStatus.VOID), "order");

		List<Invoice.Line> copied = new ArrayList<>();
		for (OrderItem item : order.getItems()) {
			copied.add(new Invoice.Line(item.getProductName(), item.getQuantity(), item.getUnitPrice()));
		}
		// The flat delivery fee is a line of its own, so the invoice total is the order total.
		if (order.getDeliveryFee().signum() > 0) {
			copied.add(new Invoice.Line("Delivery", 1, order.getDeliveryFee()));
		}
		return new Billable(order.getCustomer(), order, null, copied);
	}

	// An appointment is invoiced once it is Completed, as one line with the service's name and its price now (an appointment keeps
	// no price of its own; the invoice copies it, so a later price change never alters the invoice).
	private Billable fromAppointment(Long appointmentId) {
		Appointment appointment = appointments.findForUpdateById(appointmentId)
				.orElseThrow(() -> new InvalidRequestException("appointmentId", "That appointment does not exist."));
		if (appointment.getStatus() != AppointmentStatus.COMPLETED) {
			throw new ConflictException("INVALID_STATUS_TRANSITION", "An appointment can be invoiced only once it is Completed.");
		}
		requireNoLiveInvoice(invoices.findFirstByAppointmentIdAndStatusNot(appointmentId, InvoiceStatus.VOID), "appointment");

		AestheticService service = appointment.getService();
		if (service == null) {
			throw new ConflictException("NOTHING_TO_INVOICE", "That appointment has no service to bill.");
		}
		return new Billable(appointment.getCustomer(), null, appointment, List.of(new Invoice.Line(service.getName(), 1, service.getPrice())));
	}

	private static void requireNoLiveInvoice(java.util.Optional<Invoice> existing, String what) {
		existing.ifPresent(invoice -> {
			throw new ConflictException("INVOICE_EXISTS",
					"That " + what + " already has the invoice " + invoice.getInvoiceNo() + ". Void it first to issue another.");
		});
	}

}
