package lk.halecosmetics.backend.inventory;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.Test;

// Two owners (or two browser tabs) pressing at the same moment. The material row is locked while its stock changes, so every
// change is applied to the stock the one before left, and the stock is never below nothing and never loses a change.
class StockConcurrencyTests extends AdminInventoryTestBase {

	@Test
	void parallelAdjustmentsThatWouldOverdrawTheStockNeverDoAndNeverLoseOne() throws Exception {
		for (int round = 0; round < 3; round++) {
			long material = createMaterial("Zz Test Race " + round, Map.of("unit", "g", "openingStock", "5"));
			List<Callable<Integer>> calls = new ArrayList<>();
			for (int index = 0; index < 12; index++) {
				calls.add(() -> adjust(material, "-1", "Race").status());
			}

			List<Integer> statuses = atTheSameTime(calls);

			assertThat(statuses.stream().filter(status -> status == 201).count()).as("round " + round + " successes").isEqualTo(5);
			assertThat(statuses.stream().filter(status -> status == 409).count()).as("round " + round + " refusals").isEqualTo(7);
			assertThat(stockOf(material)).isEqualByComparingTo("0");
			assertThat(movementCount(material)).isEqualTo(6);
			assertStockEqualsTheSumOfTheMovements();
		}
	}

	@Test
	void parallelPurchasesAllCountAndNoneIsLost() throws Exception {
		long material = createMaterial("Zz Test Parallel buys", Map.of("unit", "g"));
		List<Callable<Integer>> calls = new ArrayList<>();
		for (int index = 0; index < 10; index++) {
			calls.add(() -> buy(material, Map.of("quantity", "1", "totalCost", "1.00")).status());
		}

		List<Integer> statuses = atTheSameTime(calls);

		assertThat(statuses).containsOnly(201);
		assertThat(stockOf(material)).isEqualByComparingTo("10");
		assertThat(purchaseCount(material)).isEqualTo(10);
		assertThat(movementCount(material)).isEqualTo(10);
		assertStockEqualsTheSumOfTheMovements();
	}

	// 3 in hand and 6 purchases of 2 make 15 that could ever be taken out; 8 adjustments of 2 want 16. Whatever order the threads
	// arrive in, at most 7 adjustments can succeed, so at least one is refused (a test that only hoped for a refusal would fail
	// whenever the purchases happened to go first). What must hold in every order: purchases are never refused, an adjustment is
	// done or refused whole, nothing goes below nothing, and the stock is exactly what the movements add up to.
	@Test
	void purchasesAndAdjustmentsRacingEachOtherLeaveTheStockExactlyTheSumOfTheMovements() throws Exception {
		long material = createMaterial("Zz Test Mixed race", Map.of("unit", "g", "openingStock", "3"));
		List<Callable<String>> calls = new ArrayList<>();
		for (int index = 0; index < 8; index++) {
			calls.add(() -> "adjust " + adjust(material, "-2", "Mixed race").status());
			if (index < 6) {
				calls.add(() -> "buy " + buy(material, Map.of("quantity", "2", "totalCost", "2.00")).status());
			}
		}

		List<String> results = atTheSameTime(calls);

		assertThat(results).isSubsetOf("buy 201", "adjust 201", "adjust 409");
		assertThat(results.stream().filter(result -> result.equals("buy 201")).count()).isEqualTo(6);
		long adjusted = results.stream().filter(result -> result.equals("adjust 201")).count();
		long refused = results.stream().filter(result -> result.equals("adjust 409")).count();
		assertThat(adjusted + refused).isEqualTo(8);
		assertThat(refused).as("16 wanted out of at most 15").isGreaterThanOrEqualTo(1);
		assertThat(stockOf(material)).isEqualByComparingTo(String.valueOf(15 - 2 * adjusted));
		assertThat(purchaseCount(material)).isEqualTo(6);
		assertThat(movementCount(material)).isEqualTo(1 + 6 + adjusted);
		assertStockEqualsTheSumOfTheMovements();
	}

	@Test
	void theSameAdjustmentTwiceAtOnceIsAppliedTwiceWhenThereIsEnoughAndOnceWhenThereIsNot() throws Exception {
		long enough = createMaterial("Zz Test Enough", Map.of("unit", "g", "openingStock", "10"));
		long barely = createMaterial("Zz Test Barely", Map.of("unit", "g", "openingStock", "5"));

		List<Integer> twice = atTheSameTime(List.of(() -> adjust(enough, "-5", "Twice").status(), () -> adjust(enough, "-5", "Twice").status()));
		List<Integer> once = atTheSameTime(List.of(() -> adjust(barely, "-5", "Once").status(), () -> adjust(barely, "-5", "Once").status()));

		assertThat(twice).containsOnly(201);
		assertThat(stockOf(enough)).isEqualByComparingTo("0");
		assertThat(once).containsExactlyInAnyOrder(201, 409);
		assertThat(stockOf(barely)).isEqualByComparingTo("0");
		assertStockEqualsTheSumOfTheMovements();
	}
}
