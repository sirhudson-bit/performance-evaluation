import { z } from 'zod';
import { email, password, persianName, optionalPhone, mobile } from './common.js';

/**
 * Login accepts an email address *or* a mobile number.
 *
 * `identifier` is what the current form sends; `email`/`phone` stay accepted so
 * an older client (or a saved integration) keeps working. The API normalises a
 * mobile and looks the account up by phone, otherwise by email.
 */
export const loginSchema = z
  .object({
    identifier: z.string().trim().min(3, 'ایمیل یا شماره همراه را وارد کنید.').max(200).optional(),
    email: email.optional(),
    phone: mobile.optional(),
    password: z.string().min(1, 'رمز عبور را وارد کنید.').max(200),
    totp: z.string().trim().optional(),
  })
  .refine((value) => Boolean(value.identifier || value.email || value.phone), {
    message: 'ایمیل یا شماره همراه را وارد کنید.',
    path: ['identifier'],
  });

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'رمز عبور فعلی را وارد کنید.'),
  newPassword: password,
});

export const requestPasswordResetSchema = z.object({ email });

export const resetPasswordSchema = z.object({
  token: z.string().min(20, 'توکن بازیابی معتبر نیست.'),
  newPassword: password,
});

export const updateProfileSchema = z.object({
  name: persianName.optional(),
  phone: optionalPhone,
  themePreference: z.enum(['light', 'dark', 'system']).optional(),
});

export const mfaCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, 'کد شش‌رقمی را وارد کنید.'),
});

/** The one-time code is requested for a mobile number and texted to that number. */
export const otpRequestSchema = z.object({ phone: mobile });

/** Verify a one-time login code. Persian digits are normalised in the API. */
export const otpVerifySchema = z.object({
  phone: mobile,
  code: z
    .string()
    .trim()
    .regex(/^[0-9۰-۹]{6}$/, 'کد شش‌رقمی را وارد کنید.'),
});

/**
 * Self-registration.
 *
 * The created account is `pending`: it has no access until an administrator
 * approves it from the user list, so the public form cannot hand out
 * permissions. `name` is deliberately looser than `persianName` — rejecting a
 * mixed-script or company-registered name would make the form unusable.
 */
export const registerSchema = z.object({
  name: z.string().trim().min(3, 'نام و نام خانوادگی را کامل وارد کنید.').max(80),
  email,
  phone: mobile,
  password,
});

export const consentSchema = z.object({
  categories: z.record(z.boolean()),
  policyVersion: z.string().max(20).default('1.0'),
});

export const tourProgressSchema = z.object({
  tourKey: z.string().min(1).max(60),
  status: z.enum(['pending', 'done', 'dismissed']),
});

export type LoginInput = z.infer<typeof loginSchema>;
