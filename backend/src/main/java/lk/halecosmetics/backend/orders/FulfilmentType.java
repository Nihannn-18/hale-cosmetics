package lk.halecosmetics.backend.orders;

// How the customer gets the order. DELIVERY needs an address and pays the flat delivery fee; COLLECTION is free.
// The words match the CHECK constraint on orders.fulfilment_type.
public enum FulfilmentType {
	DELIVERY, COLLECTION
}
