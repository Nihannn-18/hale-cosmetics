package lk.halecosmetics.backend.orders;

import static lk.halecosmetics.backend.orders.FulfilmentType.COLLECTION;
import static lk.halecosmetics.backend.orders.FulfilmentType.DELIVERY;
import static lk.halecosmetics.backend.orders.OrderStatus.CANCELLED;
import static lk.halecosmetics.backend.orders.OrderStatus.COMPLETED;
import static lk.halecosmetics.backend.orders.OrderStatus.CONFIRMED;
import static lk.halecosmetics.backend.orders.OrderStatus.DISPATCHED;
import static lk.halecosmetics.backend.orders.OrderStatus.PLACED;
import static lk.halecosmetics.backend.orders.OrderStatus.READY;
import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

// The lifecycle rules on their own, with no web server or database: PLACED, CONFIRMED, then READY (collection) or
// DISPATCHED (delivery), then COMPLETED, and CANCELLED only from PLACED or CONFIRMED. This is the one place the rules
// live; the owner's buttons and the 409 both come from it.
class OrderStatusTests {

	@Test
	void eachStatusMayMoveOnlyWhereTheLifecycleSays() {
		assertThat(PLACED.nextFor(COLLECTION)).containsExactly(CONFIRMED, CANCELLED);
		assertThat(PLACED.nextFor(DELIVERY)).containsExactly(CONFIRMED, CANCELLED);
		assertThat(CONFIRMED.nextFor(COLLECTION)).containsExactly(READY, CANCELLED);
		assertThat(CONFIRMED.nextFor(DELIVERY)).containsExactly(DISPATCHED, CANCELLED);
		assertThat(READY.nextFor(COLLECTION)).containsExactly(COMPLETED);
		assertThat(DISPATCHED.nextFor(DELIVERY)).containsExactly(COMPLETED);
		assertThat(COMPLETED.nextFor(COLLECTION)).isEmpty();
		assertThat(COMPLETED.nextFor(DELIVERY)).isEmpty();
		assertThat(CANCELLED.nextFor(COLLECTION)).isEmpty();
		assertThat(CANCELLED.nextFor(DELIVERY)).isEmpty();
	}

	@Test
	void canMoveToAgreesWithNextForForEveryPair() {
		for (FulfilmentType fulfilment : FulfilmentType.values()) {
			for (OrderStatus from : OrderStatus.values()) {
				List<OrderStatus> allowed = from.nextFor(fulfilment);
				for (OrderStatus to : OrderStatus.values()) {
					assertThat(from.canMoveTo(to, fulfilment)).as("%s %s to %s", fulfilment, from, to)
							.isEqualTo(allowed.contains(to));
				}
			}
		}
	}

	@Test
	void aStatusCanNeverMoveToItself() {
		for (FulfilmentType fulfilment : FulfilmentType.values()) {
			for (OrderStatus status : OrderStatus.values()) {
				assertThat(status.canMoveTo(status, fulfilment)).as("%s %s", fulfilment, status).isFalse();
			}
		}
	}

	@Test
	void aDeliveryOrderIsNeverReadyAndACollectionOrderIsNeverDispatched() {
		for (OrderStatus from : OrderStatus.values()) {
			assertThat(from.canMoveTo(READY, DELIVERY)).as("delivery %s to READY", from).isFalse();
			assertThat(from.canMoveTo(DISPATCHED, COLLECTION)).as("collection %s to DISPATCHED", from).isFalse();
		}
	}

	@Test
	void nothingMovesBackwardsOrOutOfAnEndState() {
		for (FulfilmentType fulfilment : FulfilmentType.values()) {
			assertThat(CONFIRMED.canMoveTo(PLACED, fulfilment)).isFalse();
			assertThat(READY.canMoveTo(CONFIRMED, fulfilment)).isFalse();
			assertThat(COMPLETED.canMoveTo(CANCELLED, fulfilment)).isFalse();
			assertThat(CANCELLED.canMoveTo(PLACED, fulfilment)).isFalse();
		}
	}

	@Test
	void aLabelIsTheStatusWordInTheOwnersCapitalisation() {
		assertThat(List.of(PLACED.label(), CONFIRMED.label(), READY.label(), DISPATCHED.label(), COMPLETED.label(),
				CANCELLED.label())).containsExactly("Placed", "Confirmed", "Ready", "Dispatched", "Completed", "Cancelled");
	}

}
