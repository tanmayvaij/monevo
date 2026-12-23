import { NextResponse } from 'next/server';
import { GoogleGenAI } from '@google/genai';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';

export async function POST(request: Request) {
  const user = await getCurrentUser(request);
  if (!user) return unauthorizedResponse();

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { detail: 'Gemini API Key is not configured.' },
      { status: 500 }
    );
  }

  try {
    const body = await request.json();
    const toEmail = body?.to_email ?? '';
    const subject = body?.subject ?? '';

    const ai = new GoogleGenAI({ apiKey });
    const prompt = `Draft a professional email to ${toEmail} with the subject '${subject}'. Respond ONLY with the body of the email. Do not include introductory text like 'Here is the draft:'. Just output the email content directly, keeping it concise and polite.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash',
      contents: prompt,
    });

    return NextResponse.json({ content: response.text ?? '' });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to draft email';
    return NextResponse.json({ detail: message }, { status: 500 });
  }
}
