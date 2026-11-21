package lk.halecosmetics.backend.booking;

import java.time.Instant;

// The body of POST /admin/appointments/{id}/confirm. Everything is optional: with nothing sent the appointment is booked for the
// time the customer asked for, on the default staff member, for the service's length. The owner may choose another time, an end,
// or a resource (the room, say).
public record ConfirmRequest(Instant start, Instant end, Long resourceId) {
}
