package lk.halecosmetics.backend.inventory;

// The only two reasons a material's stock changes in version one. There is deliberately no usage or consumption here (rule R5):
// Hale records what was bought and corrects stock by hand with a reason. The database allows only these two values as well.
public enum MovementType {
	PURCHASE,
	ADJUSTMENT
}
