package lk.halecosmetics.backend.reports;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.billing.InvoiceRepository;
import lk.halecosmetics.backend.booking.AppointmentRepository;
import lk.halecosmetics.backend.booking.AppointmentStatus;
import lk.halecosmetics.backend.inventory.RawMaterialRepository;
import lk.halecosmetics.backend.orders.OrderRepository;
import lk.halecosmetics.backend.orders.OrderStatus;

// The dashboard overview's counts (A17), each worked out by the database from the tables themselves, so they are always what the
// lists show. Five small queries, whatever the shop holds. Nothing here is ever written, and no profit or cost figure is made (R6).
@Service
@Transactional(readOnly = true)
public class SummaryService {

	// The business day is the Colombo day.
	private static final ZoneId COLOMBO = ZoneId.of("Asia/Colombo");

	private final AppointmentRepository appointments;
	private final OrderRepository orders;
	private final RawMaterialRepository materials;
	private final InvoiceRepository invoices;

	SummaryService(AppointmentRepository appointments, OrderRepository orders, RawMaterialRepository materials, InvoiceRepository invoices) {
		this.appointments = appointments;
		this.orders = orders;
		this.materials = materials;
		this.invoices = invoices;
	}

	public SummaryResponse summary() {
		LocalDate today = LocalDate.now(COLOMBO);
		Instant startOfToday = today.atStartOfDay(COLOMBO).toInstant();
		Instant startOfTomorrow = today.plusDays(1).atStartOfDay(COLOMBO).toInstant();

		InvoiceRepository.Outstanding owed = invoices.outstanding();
		return new SummaryResponse(
				appointments.countByStatus(AppointmentStatus.REQUESTED),
				orders.countByStatus(OrderStatus.PLACED),
				materials.countLowStock(),
				new SummaryResponse.UnpaidInvoices(owed.getCount(), money(owed.getAmount())),
				appointments.countOnCalendar(startOfToday, startOfTomorrow, AppointmentStatus.CONFIRMED));
	}

	// Money is always shown with two decimals ("0.00", not "0").
	private static BigDecimal money(BigDecimal amount) {
		return amount.setScale(2);
	}

}
