package lk.halecosmetics.backend.booking;

// A person or room the owner can confirm an appointment on: what the Confirm and Reschedule dialogs list.
public record ResourceResponse(Long id, String name, ResourceType type) {

	static ResourceResponse from(Resource resource) {
		return new ResourceResponse(resource.getId(), resource.getName(), resource.getType());
	}

}
