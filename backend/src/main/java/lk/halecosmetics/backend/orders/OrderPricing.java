package lk.halecosmetics.backend.orders;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import lk.halecosmetics.backend.catalog.Product;
import lk.halecosmetics.backend.catalog.ProductRepository;
import lk.halecosmetics.backend.common.InvalidRequestException;
import lk.halecosmetics.backend.orders.PlaceOrderRequest.Line;

// The ONE place a cart is priced (rule R7). Both the quote (what would this cost?) and placing an order use it, so the
// total the customer was shown is the total they are charged. It reads the stored catalogue only; a price, total or fee
// from the client is never looked at. It saves nothing.
@Component
class OrderPricing {

	// One product can be ordered at most this many times in one order (after duplicate lines are merged).
	static final int MAX_QUANTITY_PER_PRODUCT = 20;

	// One line of a cart as priced. product is null when the id matches no product. A line is available when the product
	// exists, is active and is in stock; only available lines have a total and count towards the subtotal.
	record PricedLine(Long productId, Product product, int quantity, boolean available, BigDecimal lineTotal) {
	}

	record Priced(List<PricedLine> lines, BigDecimal subtotal, BigDecimal deliveryFee, BigDecimal total) {

		boolean allAvailable() {
			return lines.stream().allMatch(PricedLine::available);
		}

	}

	private final ProductRepository products;
	private final DeliveryProperties delivery;

	OrderPricing(ProductRepository products, DeliveryProperties delivery) {
		this.products = products;
		this.delivery = delivery;
	}

	// One query for all the products, however many lines. The same product on two lines becomes one line with the
	// quantities added, in the order first seen. Nothing orderable means nothing to charge, delivery fee included.
	Priced price(FulfilmentType fulfilmentType, List<Line> items) {
		Map<Long, Integer> quantities = mergeLines(items);
		Map<Long, Product> found = products.findAllById(quantities.keySet()).stream()
				.collect(Collectors.toMap(Product::getId, Function.identity()));

		List<PricedLine> lines = new ArrayList<>();
		List<BigDecimal> lineTotals = new ArrayList<>();
		quantities.forEach((productId, quantity) -> {
			Product product = found.get(productId);
			if (product != null && product.isActive() && product.isInStock()) {
				BigDecimal lineTotal = OrderItem.lineTotal(product.getPrice(), quantity);
				lines.add(new PricedLine(productId, product, quantity, true, lineTotal));
				lineTotals.add(lineTotal);
			}
			else {
				lines.add(new PricedLine(productId, product, quantity, false, null));
			}
		});

		BigDecimal subtotal = OrderItem.sumOf(lineTotals);
		BigDecimal deliveryFee = lineTotals.isEmpty() ? BigDecimal.ZERO.setScale(2) : deliveryFeeFor(fulfilmentType);
		return new Priced(lines, subtotal, deliveryFee, subtotal.add(deliveryFee));
	}

	// Only delivery pays the flat fee (the setting hale.delivery.flat-fee, 0 until the owner sets it).
	BigDecimal deliveryFeeFor(FulfilmentType fulfilmentType) {
		return fulfilmentType == FulfilmentType.DELIVERY ? delivery.flatFee() : BigDecimal.ZERO.setScale(2);
	}

	private Map<Long, Integer> mergeLines(List<Line> items) {
		Map<Long, Integer> quantities = new LinkedHashMap<>();
		for (Line line : items) {
			quantities.merge(line.productId(), line.quantity(), Integer::sum);
		}
		if (quantities.values().stream().anyMatch(quantity -> quantity > MAX_QUANTITY_PER_PRODUCT)) {
			throw new InvalidRequestException("items",
					"You can order at most " + MAX_QUANTITY_PER_PRODUCT + " of one product.");
		}
		return quantities;
	}

}
