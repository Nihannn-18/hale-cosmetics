import { z } from "zod";

import { normalisePhone } from "@/lib/phone";

// What the forms check before sending. The API checks everything again and its answer always wins; these
// messages are the ones the design shows, so people hear about a mistake as they type.

export const loginSchema = z.object({
  email: z.string().trim().min(1, "Enter an email address."),
  password: z.string().min(1, "Enter your password."),
});

export const registerSchema = z.object({
  fullName: z.string().trim().min(1, "Enter your name.").max(150, "Use 150 characters or fewer."),
  email: z.string().trim().email("Please enter a full email address.").max(255, "Use 255 characters or fewer."),
  phone: z
    .string()
    .trim()
    .refine((phone) => normalisePhone(phone) !== null, "Enter a Sri Lankan phone number, for example 077 123 4567."),
  // The password is never trimmed: spaces are allowed in it.
  password: z.string().min(10, "Use at least 10 characters.").max(128, "Use 128 characters or fewer."),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
