import { NextResponse } from 'next/server';
import { Content, FunctionDeclaration, GoogleGenAI, Type } from '@google/genai';
import { query, queryOne } from '@/lib/server/db';
import { getCurrentUser, unauthorizedResponse } from '@/lib/server/auth';
import { computeFinanceSummary } from '@/lib/server/finance';
import { FROM_EMAIL, getResendClient } from '@/lib/server/mail';

interface IncomingChatMessage {
  role: string;
  content: string;
}

const FUNCTION_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: 'get_net_worth',
    description:
      "Gets the user's total net worth, liquid balance, and total invested amount.",
  },
  {
    name: 'get_recent_transactions',
    description:
      "Gets the most recent transactions made by the user. Good for answering 'what did I buy recently?'.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        limit: {
          type: Type.INTEGER,
          description: 'Number of transactions to return',
        },
      },
    },
  },
  {
    name: 'add_task',
    description: "Adds a new task to the user's to-do list.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: 'The title of the task' },
        description: {
          type: Type.STRING,
          description: 'Optional description of the task',
        },
        due_date: {
          type: Type.STRING,
          description:
            'Optional due date in ISO 8601 format (YYYY-MM-DDTHH:MM:SSZ)',
        },
      },
      required: ['title'],
    },
  },
  {
    name: 'get_pending_tasks',
    description: "Gets all pending tasks on the user's to-do list.",
  },
  {
    name: 'send_email',
    description:
      "Sends an email on the user's behalf to a specific email address.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        to_email: {
          type: Type.STRING,
          description: "The recipient's email address",
        },
        subject: {
          type: Type.STRING,
          description: 'The subject line of the email',
        },
        body: {
          type: Type.STRING,
          description: 'The body/content of the email (HTML or plain text)',
        },
      },
      required: ['to_email', 'subject', 'body'],
    },
  },
  {
    name: 'add_transaction',
    description:
      'Logs a new financial transaction for the user, such as buying food or receiving salary.',
    parameters: {
      type: Type.OBJECT,
      properties: {
        amount: {
          type: Type.NUMBER,
          description: 'The amount of the transaction',
        },
        type: {
          type: Type.STRING,
          description: "Must be either 'income' or 'expense'",
        },
        category: {
          type: Type.STRING,
          description: "The category, e.g., 'Food', 'Salary', 'Rent'",
        },
        description: {
          type: Type.STRING,
          description: 'A brief description of what was bought or earned',
        },
      },
      required: ['amount', 'type', 'category'],
    },
  },
];

async function executeTool(
  name: string,
  args: Record<string, unknown>,
  userId: number
): Promise<unknown> {
  switch (name) {
    case 'get_net_worth': {
      const summary = await computeFinanceSummary(userId);
      return {
        net_worth: summary.net_worth,
        liquid_balance: summary.liquid_balance,
        total_invested: summary.total_invested,
        total_lent: summary.total_lent,
      };
    }
    case 'get_recent_transactions': {
      const limit = Number(args.limit ?? 5);
      const txs = await query<{
        date: Date | string;
        amount: number;
        type: string;
        category: string;
        description: string | null;
      }>(
        `SELECT date, amount, type, category, description
         FROM transactions
         WHERE user_id = $1
         ORDER BY date DESC
         LIMIT $2`,
        [userId, Number.isFinite(limit) ? limit : 5]
      );
      return txs.map((t) => ({
        date: t.date instanceof Date ? t.date.toISOString() : String(t.date),
        amount: t.amount,
        type: t.type,
        category: t.category,
        description: t.description,
      }));
    }
    case 'add_task': {
      const title = String(args.title ?? '');
      const description = args.description ? String(args.description) : null;
      let dueDate: Date | null = null;
      if (args.due_date) {
        const parsed = new Date(String(args.due_date));
        if (!Number.isNaN(parsed.getTime())) {
          dueDate = parsed;
        }
      }
      const created = await queryOne<{ id: number }>(
        `INSERT INTO tasks (title, description, due_date, is_completed, user_id)
         VALUES ($1, $2, $3, FALSE, $4)
         RETURNING id`,
        [title, description, dueDate, userId]
      );
      return {
        message: `Task '${title}' added successfully`,
        task_id: created?.id,
      };
    }
    case 'get_pending_tasks': {
      const tasks = await query<{
        id: number;
        title: string;
        due_date: Date | string | null;
      }>(
        `SELECT id, title, due_date
         FROM tasks
         WHERE user_id = $1 AND is_completed = FALSE`,
        [userId]
      );
      return tasks.map((t) => ({
        id: t.id,
        title: t.title,
        due_date: t.due_date
          ? t.due_date instanceof Date
            ? t.due_date.toISOString()
            : String(t.due_date)
          : null,
      }));
    }
    case 'send_email': {
      const resend = getResendClient();
      if (!resend) return { error: 'Mailing service is not configured.' };
      const toEmail = String(args.to_email ?? '');
      const subject = String(args.subject ?? '');
      const body = String(args.body ?? '');
      try {
        const { data, error } = await resend.emails.send({
          from: FROM_EMAIL,
          to: toEmail,
          subject,
          html: body,
        });
        if (error) return { error: error.message };
        await query(
          `INSERT INTO sent_emails (to_email, subject, body, sent_at, resend_id, user_id)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [toEmail, subject, body, new Date(), data?.id ?? null, userId]
        );
        return { message: `Email sent successfully to ${toEmail}` };
      } catch (e) {
        return { error: e instanceof Error ? e.message : String(e) };
      }
    }
    case 'add_transaction': {
      const amount = Number(args.amount);
      const type = String(args.type ?? 'expense');
      const category = String(args.category ?? 'Other');
      const description = args.description ? String(args.description) : null;
      const firstAcc = await queryOne<{ id: number }>(
        `SELECT id FROM accounts WHERE user_id = $1 LIMIT 1`,
        [userId]
      );
      await query(
        `INSERT INTO transactions (amount, type, category, description, date, user_id, account_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [amount, type, category, description, new Date(), userId, firstAcc?.id ?? null]
      );
      return {
        message: `Successfully logged ${type} of ${amount} for ${description || category}`,
      };
    }
    default:
      return { error: 'Unknown function' };
  }
}

async function saveAssistantReply(
  userId: number,
  sessionId: number,
  content: string
) {
  await query(
    `INSERT INTO chat_messages (user_id, session_id, role, content, timestamp)
     VALUES ($1, $2, 'assistant', $3, $4)`,
    [userId, sessionId, content, new Date()]
  );
  return NextResponse.json({
    role: 'assistant',
    content,
    session_id: sessionId,
  });
}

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

  const body = await request.json();
  const messages: IncomingChatMessage[] = Array.isArray(body?.messages)
    ? body.messages
    : [];
  let sessionId: number | null =
    body?.session_id !== null && body?.session_id !== undefined
      ? Number(body.session_id)
      : null;

  if (!sessionId) {
    const lastContent = messages[messages.length - 1]?.content ?? '';
    const title = lastContent ? `${lastContent.slice(0, 30)}...` : 'New Chat';
    const now = new Date();
    const created = await queryOne<{ id: number }>(
      `INSERT INTO chat_sessions (user_id, title, created_at, updated_at)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [user.id, title, now, now]
    );
    sessionId = created!.id;
  } else {
    const session = await queryOne<{ id: number }>(
      `SELECT id FROM chat_sessions WHERE id = $1 AND user_id = $2 LIMIT 1`,
      [sessionId, user.id]
    );
    if (!session) {
      return NextResponse.json(
        { detail: 'Chat session not found' },
        { status: 404 }
      );
    }
    await query(`UPDATE chat_sessions SET updated_at = $1 WHERE id = $2`, [
      new Date(),
      sessionId,
    ]);
  }

  const lastMessage = messages[messages.length - 1];
  if (lastMessage && lastMessage.role === 'user') {
    await query(
      `INSERT INTO chat_messages (user_id, session_id, role, content, timestamp)
       VALUES ($1, $2, 'user', $3, $4)`,
      [user.id, sessionId, lastMessage.content, new Date()]
    );
  }

  const contents: Content[] = messages.map((msg) => ({
    role: msg.role === 'user' ? 'user' : 'model',
    parts: [{ text: msg.content }],
  }));

  const systemInstruction =
    `You are a helpful AI Personal Assistant named VittOS AI. ` +
    `You help the user manage their finances, answer questions, and act as a smart advisor. ` +
    `The user's name is ${user.full_name || 'User'}. ` +
    `Keep your answers concise and friendly.`;

  const ai = new GoogleGenAI({ apiKey });
  const MAX_ITERATIONS = 3;

  for (let i = 0; i < MAX_ITERATIONS; i++) {
    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: FUNCTION_DECLARATIONS }],
          temperature: 0.7,
        },
      });
    } catch (err) {
      console.error('Gemini API Error:', err);
      return saveAssistantReply(
        user.id,
        sessionId,
        "I'm currently experiencing high demand and couldn't process that right now. Please try again in a few moments!"
      );
    }

    const functionCalls = response.functionCalls;
    if (!functionCalls || functionCalls.length === 0) {
      const text = response.text || 'Done! Anything else?';
      return saveAssistantReply(user.id, sessionId, text);
    }

    if (response.candidates?.[0]?.content) {
      contents.push(response.candidates[0].content);
    }

    const functionResponseParts = [];
    for (const fc of functionCalls) {
      const result = await executeTool(
        fc.name ?? '',
        (fc.args as Record<string, unknown>) ?? {},
        user.id
      );
      functionResponseParts.push({
        functionResponse: {
          name: fc.name ?? '',
          response: { result },
        },
      });
    }

    contents.push({
      role: 'user',
      parts: functionResponseParts,
    });
  }

  return saveAssistantReply(
    user.id,
    sessionId,
    'I performed a few actions for you, but reached my processing limit. Let me know what else you need!'
  );
}
