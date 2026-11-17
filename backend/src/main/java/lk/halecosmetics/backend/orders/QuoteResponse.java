package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;

import lk.halecosmetics.backend.orders.OrderPricing.Priced;
import lk.halecosmetics.backend.orders.OrderPricing.PricedLine;

// What a cart would cost, worked out by the server. A line that cannot be ordered (the product is retired, sold out or
// unknown) is marked available: false and left out of the totals; it has no price, and an unknown product has no name.
// canOrder is true only when every line is available. Money is sent as strings with two decimals (see JsonConfig).
public record QuoteResponse(
		FulfilmentType fulfilmentType,
		List<Line> items,
		BigDecimal subtotal,
		BigDecimal deliveryFee,
		BigDecimal total,
		boolean canOrder) {

	public record Line(
			Long productId,
			@JsonInclude(JsonInclude.Include.NON_NULL) String productName,
			@JsonInclude(JsonInclude.Include.NON_NULL) BigDecimal unitPrice,
			int quantity,
			@JsonInclude(JsonInclude.Include.NON_NULL) BigDecimal lineTotal,
			boolean available) {
	}

	static QuoteResponse from(FulfilmentType fulfilmentType, Priced priced) {
		List<Line> lines = priced.lines().stream().map(QuoteResponse::lineOf).toList();
		return new QuoteResponse(fulfilmentType, lines, priced.subtotal(), priced.deliveryFee(), priced.total(),
				priced.allAvailable());
	}

	private static Line lineOf(PricedLine line) {
		String name = line.product() == null ? null : line.product().getName();
		BigDecimal unitPrice = line.available() ? line.product().getPrice() : null;
		return new Line(line.productId(), name, unitPrice, line.quantity(), line.lineTotal(), line.available());
	}

}
