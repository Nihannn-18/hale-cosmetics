package lk.halecosmetics.backend.customers;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import lk.halecosmetics.backend.auth.Customer;
import lk.halecosmetics.backend.booking.AdminEligibilityResponse;
import lk.halecosmetics.backend.booking.Appointment;
import lk.halecosmetics.backend.booking.AppointmentRepository;
import lk.halecosmetics.backend.booking.ConsultationRecord;
import lk.halecosmetics.backend.booking.ConsultationRecordRepository;
import lk.halecosmetics.backend.booking.Eligibility;
import lk.halecosmetics.backend.common.NotFoundException;
import lk.halecosmetics.backend.common.PageResponse;
import lk.halecosmetics.backend.orders.Order;
import lk.halecosmetics.backend.orders.OrderRepository;

// The owner's customer directory (A16): a searchable list of everyone who has ordered, booked or registered, and one customer with
// their history. It only reads. Eligibility is rule R1 decided by the one function that decides it (Eligibility.decide), so the
// list, the detail and the customer's own page can never disagree. Both reads cost a fixed number of queries however many
// customers, orders or bookings there are.
@Service
@Transactional(readOnly = true)
public class CustomerService {

	// A customer's page shows at most this many of their newest orders and bookings; the counts give the totals.
	private static final int HISTORY = 50;

	private final CustomerDirectoryRepository customers;
	private final ConsultationRecordRepository records;
	private final OrderRepository orders;
	private final AppointmentRepository appointments;

	CustomerService(CustomerDirectoryRepository customers, ConsultationRecordRepository records, OrderRepository orders,
			AppointmentRepository appointments) {
		this.customers = customers;
		this.records = records;
		this.orders = orders;
		this.appointments = appointments;
	}

	public PageResponse<CustomerSummaryResponse> list(String search, int page, int size) {
		Specification<Customer> filter = Specification.unrestricted();
		if (search != null && !search.isBlank()) {
			filter = filter.and(CustomerSpecifications.matches(search.trim()));
		}
		Sort byName = Sort.by(Sort.Order.asc("fullName").ignoreCase(), Sort.Order.asc("id"));
		Page<Customer> found = customers.findAll(filter, PageRequest.of(page, size, byName));
		List<CustomerSummaryResponse> rows = found.isEmpty() ? List.of() : rowsFor(found.getContent());
		return new PageResponse<>(rows, found.getNumber(), found.getSize(), found.getTotalElements(), found.getTotalPages());
	}

	// The rows of one page: the counts and the consultation records of all its customers, each read in one query.
	private List<CustomerSummaryResponse> rowsFor(List<Customer> page) {
		List<Long> ids = page.stream().map(Customer::getId).toList();
		Map<Long, CustomerDirectoryRepository.Counts> counts = customers.countsFor(ids).stream()
				.collect(Collectors.toMap(CustomerDirectoryRepository.Counts::getCustomerId, count -> count));
		// Each customer's records, newest first (the order of the query is kept inside every group).
		Map<Long, List<ConsultationRecord>> recordsOf = records.findByCustomerIdInOrderByCreatedAtDescIdDesc(ids).stream()
				.collect(Collectors.groupingBy(record -> record.getCustomer().getId()));

		return page.stream().map(customer -> {
			CustomerDirectoryRepository.Counts count = counts.get(customer.getId());
			return CustomerSummaryResponse.from(customer, count.getOrders(), count.getBookings(),
					Eligibility.decide(recordsOf.getOrDefault(customer.getId(), List.of())));
		}).toList();
	}

	public CustomerResponse get(Long id) {
		Customer customer = customers.findById(id).orElseThrow(() -> new NotFoundException("That customer does not exist."));
		Pageable newestFirst = PageRequest.of(0, HISTORY, Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id")));
		Page<Order> theirOrders = orders.findByCustomerId(id, newestFirst);
		Page<Appointment> theirBookings = appointments.findByCustomerId(id, newestFirst);
		AdminEligibilityResponse eligibility = AdminEligibilityResponse.from(id,
				Eligibility.decide(records.findByCustomerIdOrderByCreatedAtDescIdDesc(id)));
		return CustomerResponse.from(customer, eligibility, theirOrders.getTotalElements(), theirOrders.getContent(),
				theirBookings.getTotalElements(), theirBookings.getContent());
	}

}
