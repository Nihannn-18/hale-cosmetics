package lk.halecosmetics.backend.booking;

import java.util.List;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

// What the owner may choose from when confirming an appointment: the resources that are switched on.
@Service
public class ResourceService {

	private final ResourceRepository resources;

	ResourceService(ResourceRepository resources) {
		this.resources = resources;
	}

	// readOnly tells Spring and the database this transaction only reads, so nothing is flushed and it can be cheaper.
	@Transactional(readOnly = true)
	public List<ResourceResponse> listActive() {
		return resources.findByActiveTrueOrderByIdAsc().stream().map(ResourceResponse::from).toList();
	}

}
