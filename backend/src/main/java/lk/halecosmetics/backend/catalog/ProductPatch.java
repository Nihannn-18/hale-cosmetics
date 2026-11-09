package lk.halecosmetics.backend.catalog;

// PATCH: switch a product on or off, or in or out of stock, without sending the whole form. Send either or both.
public record ProductPatch(Boolean active, Boolean inStock) {
}
