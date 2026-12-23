import { Resend } from 'resend';

export const FROM_EMAIL = 'VittOS Assistant <vittos@tanmayvaij.dev>';

export function getResendClient(): Resend | null {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return null;
  return new Resend(apiKey);
}
