package lk.halecosmetics.backend.billing;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

// What GET /business sends: the details the public site may show. The registration number and the invoice terms are for invoices
// only, so they are not here. A detail the owner has not set is absent (the phone, the email) or an empty list (the address, the
// hours), and the site leaves that part out.
@JsonInclude(JsonInclude.Include.NON_NULL)
public record BusinessResponse(String name, String phone, String email, List<String> addressLines, List<Hours> openingHours) {

	public record Hours(String days, String hours) {
	}

	static BusinessResponse from(BusinessProperties business) {
		return new BusinessResponse(
				business.displayName(),
				business.phone(),
				business.email(),
				business.addressLines(),
				business.openingHours().stream().map(entry -> new Hours(entry.days(), entry.hours())).toList());
	}

}
