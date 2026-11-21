package lk.halecosmetics.backend.common;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

// A Bean Validation rule: the text must be a phone number Normalise.phone can read. It is reported together
// with every other field's problem, so a form can show all of them at once.
@Documented
@Constraint(validatedBy = SriLankanPhoneValidator.class)
@Target({ ElementType.FIELD, ElementType.RECORD_COMPONENT, ElementType.PARAMETER })
@Retention(RetentionPolicy.RUNTIME)
public @interface SriLankanPhone {

	String message() default "Enter a Sri Lankan phone number, for example 077 123 4567.";

	Class<?>[] groups() default {};

	Class<? extends Payload>[] payload() default {};

}
