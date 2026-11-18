package lk.halecosmetics.backend.booking;

import java.time.Instant;

import jakarta.validation.constraints.NotNull;

// The body of POST /admin/appointments/{id}/reschedule: the new time. The end is optional (the service's length is used) and
// so is the resource (the appointment keeps the one it has).
public record RescheduleRequest(@NotNull(message = "Choose the new time.") Instant start, Instant end, Long resourceId) {
}
