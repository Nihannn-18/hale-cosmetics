package lk.halecosmetics.backend.customers;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.booking.AdminEligibilityResponse;
import lk.halecosmetics.backend.booking.Appointment;
import lk.halecosmetics.backend.booking.AppointmentStatus;
import lk.halecosmetics.backend.booking.AppointmentType;
import lk.halecosmetics.backend.orders.Order;
import lk.halecosmetics.backend.orders.OrderStatus;

// One customer as the owner reads them: who they are, whether they may request a treatment and which consultation decided it, and
// their orders and bookings, newest first. Each list holds at most the newest fifty and the count says how many there are in all.
// The email and the address are left out when the customer gave none.
public record CustomerResponse(
		Long id,
		String fullName,
		String phone,
		@JsonInclude(JsonInclude.Include.NON_NULL) String email,
		@JsonInclude(JsonInclude.Include.NON_NULL) String address,
		boolean hasAccount,
		Instant createdAt,
		AdminEligibilityResponse eligibility,
		int orderCount,
		int bookingCount,
		List<OrderRow> orders,
		List<BookingRow> appointments) {

	public record OrderRow(Long id, String orderNo, OrderStatus status, BigDecimal total, Instant createdAt) {

		static OrderRow from(Order order) {
			return new OrderRow(order.getId(), order.getOrderNo(), order.getStatus(), order.getTotal(), order.getCreatedAt());
		}

	}

	public record BookingRow(
			Long id,
			String refNo,
			AppointmentType type,
			AppointmentStatus status,
			@JsonInclude(JsonInclude.Include.NON_NULL) String serviceName,
			Instant requestedStart,
			@JsonInclude(JsonInclude.Include.NON_NULL) Instant confirmedStart,
			Instant createdAt) {

		static BookingRow from(Appointment appointment) {
			return new BookingRow(appointment.getId(), appointment.getRefNo(), appointment.getType(), appointment.getStatus(),
					appointment.getService() == null ? null : appointment.getService().getName(), appointment.getRequestedStart(),
					appointment.getConfirmedStart(), appointment.getCreatedAt());
		}

	}

	static CustomerResponse from(Customer customer, AdminEligibilityResponse eligibility, long orderCount, List<Order> orders, long bookingCount,
			List<Appointment> appointments) {
		return new CustomerResponse(customer.getId(), customer.getFullName(), customer.getPhone(), customer.getEmail(), customer.getAddress(),
				customer.getUserId() != null, customer.getCreatedAt(), eligibility, Math.toIntExact(orderCount), Math.toIntExact(bookingCount),
				orders.stream().map(OrderRow::from).toList(), appointments.stream().map(BookingRow::from).toList());
	}

}
