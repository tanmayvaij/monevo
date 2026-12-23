import { NextResponse } from 'next/server';
import { queryOne } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';
import { FROM_EMAIL, getResendClient } from '@/lib/server/mail';

export async function POST(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const resend = getResendClient();
  if (!resend) {
    return NextResponse.json(
      { detail: 'Mailing service is not configured (missing API key).' },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const toEmail = body?.to_email;
    const subject = body?.subject;
    const emailBody = body?.body;

    const { data, error } = await resend.emails.send({
      from: FROM_EMAIL,
      to: toEmail,
      subject,
      html: emailBody,
    });

    if (error) {
      return NextResponse.json(
        { detail: `Failed to send email: ${error.message}` },
        { status: 500 }
      );
    }

    const saved = await queryOne(
      `INSERT INTO sent_emails (to_email, subject, body, sent_at, resend_id, user_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, to_email, subject, body, sent_at, resend_id, user_id`,
      [toEmail, subject, emailBody, new Date(), data?.id ?? null, user.id]
    );

    return NextResponse.json(saved);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { detail: `Failed to send email: ${message}` },
      { status: 500 }
    );
  }
}
