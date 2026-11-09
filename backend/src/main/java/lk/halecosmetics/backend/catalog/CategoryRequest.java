package lk.halecosmetics.backend.catalog;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

// sortOrder is where the category sits in the shop's chips. Left out, a new category goes last and an edited
// one keeps its place.
public record CategoryRequest(@NotBlank @Size(max = 100) String name, @Min(0) Integer sortOrder) {

	public CategoryRequest {
		name = Text.trimmed(name);
	}

}
