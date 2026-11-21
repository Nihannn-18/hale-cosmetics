package lk.halecosmetics.backend.common;

import java.util.ArrayList;
import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

import lk.halecosmetics.backend.common.ApiError.ApiFieldError;

// Turns exceptions into the one error shape every endpoint uses: { code, message, fieldErrors }.
@RestControllerAdvice
public class GlobalExceptionHandler {

	private static final String VALIDATION_FAILED = "VALIDATION_FAILED";

	@ExceptionHandler(NotFoundException.class)
	ResponseEntity<ApiError> notFound(NotFoundException exception) {
		return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiError.of("NOT_FOUND", exception.getMessage()));
	}

	@ExceptionHandler(ConflictException.class)
	ResponseEntity<ApiError> conflict(ConflictException exception) {
		return ResponseEntity.status(HttpStatus.CONFLICT).body(ApiError.of(exception.getCode(), exception.getMessage()));
	}

	@ExceptionHandler(UnauthenticatedException.class)
	ResponseEntity<ApiError> unauthenticated(UnauthenticatedException exception) {
		return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
				.body(ApiError.of("UNAUTHENTICATED", exception.getMessage()));
	}

	// A request body that failed its @Valid checks: one field error per broken rule.
	@ExceptionHandler(MethodArgumentNotValidException.class)
	ResponseEntity<ApiError> invalidBody(MethodArgumentNotValidException exception) {
		List<ApiFieldError> fieldErrors = exception.getBindingResult().getFieldErrors().stream()
				.map(error -> new ApiFieldError(error.getField(), error.getDefaultMessage()))
				.toList();
		return validationFailed(fieldErrors);
	}

	// A body that is not JSON at all, or has the wrong kind of value in a field.
	@ExceptionHandler(HttpMessageNotReadableException.class)
	ResponseEntity<ApiError> unreadableBody(HttpMessageNotReadableException exception) {
		return validationFailed(List.of());
	}

	// An upload above the size limit (spring.servlet.multipart.max-file-size).
	@ExceptionHandler(MaxUploadSizeExceededException.class)
	ResponseEntity<ApiError> tooLarge(MaxUploadSizeExceededException exception) {
		return validationFailed(List.of(new ApiFieldError("file", "The image must be 5 MB or smaller.")));
	}

	@ExceptionHandler(MissingServletRequestPartException.class)
	ResponseEntity<ApiError> missingPart(MissingServletRequestPartException exception) {
		return validationFailed(List.of(new ApiFieldError(exception.getRequestPartName(), "Choose a file.")));
	}

	@ExceptionHandler(MissingServletRequestParameterException.class)
	ResponseEntity<ApiError> missingParameter(MissingServletRequestParameterException exception) {
		return validationFailed(List.of(new ApiFieldError(exception.getParameterName(), "must not be blank")));
	}

	// A path or file that is not there (a photo that was replaced, a mistyped address). Answered here in the standard
	// shape, because the alternative is an error dispatch that the deny-by-default rule turns into a 401.
	@ExceptionHandler(NoResourceFoundException.class)
	ResponseEntity<ApiError> noSuchResource(NoResourceFoundException exception) {
		return ResponseEntity.status(HttpStatus.NOT_FOUND).body(ApiError.of("NOT_FOUND", "That does not exist."));
	}

	@ExceptionHandler(InvalidRequestException.class)
	ResponseEntity<ApiError> invalidRequest(InvalidRequestException exception) {
		return validationFailed(List.of(new ApiFieldError(exception.getField(), exception.getMessage())));
	}

	@ExceptionHandler(MethodArgumentTypeMismatchException.class)
	ResponseEntity<ApiError> wrongType(MethodArgumentTypeMismatchException exception) {
		return validationFailed(List.of(new ApiFieldError(exception.getName(), "has an invalid value")));
	}

	@ExceptionHandler(HandlerMethodValidationException.class)
	ResponseEntity<ApiError> failedConstraints(HandlerMethodValidationException exception) {
		List<ApiFieldError> fieldErrors = new ArrayList<>();
		exception.getParameterValidationResults().forEach(result -> {
			String field = result.getMethodParameter().getParameterName();
			result.getResolvableErrors()
					.forEach(error -> fieldErrors.add(new ApiFieldError(field, error.getDefaultMessage())));
		});
		return validationFailed(fieldErrors);
	}

	private ResponseEntity<ApiError> validationFailed(List<ApiFieldError> fieldErrors) {
		return ResponseEntity.status(HttpStatus.BAD_REQUEST)
				.body(new ApiError(VALIDATION_FAILED, "Some values are not valid.", fieldErrors));
	}

}
