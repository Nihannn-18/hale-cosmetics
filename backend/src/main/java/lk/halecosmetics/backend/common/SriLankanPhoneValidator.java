package lk.halecosmetics.backend.common;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

class SriLankanPhoneValidator implements ConstraintValidator<SriLankanPhone, String> {

	// null is left to @NotBlank, which says "must not be blank" in its own words.
	@Override
	public boolean isValid(String value, ConstraintValidatorContext context) {
		return value == null || Normalise.phone(value) != null;
	}

}
