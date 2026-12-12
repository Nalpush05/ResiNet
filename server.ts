import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, type GenerateContentResponse } from '@google/genai';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

interface ChatTurnInput {
  role: 'user' | 'assistant';
  content: string;
}

interface SocietyContextInput {
  roleView?: string;
  tower?: string;
  flatNumber?: string;
  suppliesSummary?: string;
  billsSummary?: string;
  noticesSummary?: string;
  guardsSummary?: string;
  listingsSummary?: string;
  bulkServicesSummary?: string;
}

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please add your Gemini API key in Settings > Secrets.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(ctx?: SocietyContextInput): string {
  const contextLines = ctx
    ? [
        `Active Workspace Role: ${ctx.roleView === 'admin' ? 'Society Admin' : 'Resident'}`,
        `Assigned Unit: ${ctx.tower || 'Unknown Tower'}, Flat ${ctx.flatNumber || 'Unknown'}`,
        ctx.suppliesSummary ? `Daily Supplies Context: ${ctx.suppliesSummary}` : '',
        ctx.billsSummary ? `Bills & Dues Context: ${ctx.billsSummary}` : '',
        ctx.noticesSummary ? `Recent Tower Notices: ${ctx.noticesSummary}` : '',
        ctx.guardsSummary ? `Guard Stations: ${ctx.guardsSummary}` : '',
        ctx.listingsSummary ? `Flat Marketplace: ${ctx.listingsSummary}` : '',
        ctx.bulkServicesSummary ? `Bulk Vendor Campaigns: ${ctx.bulkServicesSummary}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    : 'No active unit context provided.';

  return [
    'You are the RESINET Society Assistant for Oakwood Residences.',
    'Your purpose is to assist both residents and society administrators with their day-to-day society tasks clearly, concisely, and accurately.',
    'You can help with:',
    '- Explaining or summarizing daily milk, newspaper, and grocery delivery schedules and vacation pauses.',
    '- Breaking down monthly maintenance dues, water/electricity bills, and overdue reminders.',
    '- Drafting clear tower notices, committee announcements, vendor emails, or flat buy/sell/rent listing descriptions.',
    '- Guiding residents on direct Nearest-Guard SOS alerts and backup guard escalation.',
    '- Summarizing open bulk vendor deals (AC wash, car wash) and Lost & Found coordination.',
    'Rules:',
    '- Be concise, structured, and practical. Use short bullet points when listing steps or drafts.',
    '- Never invent fake payment confirmation numbers, fake resident phone numbers, or claim you modified the database directly—guide the user to click the relevant control in RESINET when an action is needed.',
    '- Respect privacy: never ask for or expose other residents’ personal phone numbers or emails.',
    '',
    'Current User Society Context:',
    contextLines,
  ].join('\n');
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/society-chat', async (req, res) => {
    try {
      const body = req.body as {
        messages?: ChatTurnInput[];
        societyContext?: SocietyContextInput;
      };

      const rawMessages = Array.isArray(body?.messages) ? body.messages : [];
      const sanitized = rawMessages
        .filter(
          (m): m is ChatTurnInput =>
            Boolean(m) &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string' &&
            m.content.trim().length > 0
        )
        .slice(-12)
        .map((m) => ({
          role: m.role,
          content: m.content.trim().slice(0, 2000),
        }));

      if (sanitized.length === 0 || sanitized[sanitized.length - 1].role !== 'user') {
        res.status(400).json({ error: 'Please enter a valid message for the Society Assistant.' });
        return;
      }

      const ai = getAiClient();
      const latestMessage = sanitized[sanitized.length - 1].content;
      const history = sanitized.slice(0, -1).map((m) => ({
        role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: m.content }],
      }));

      const chat = ai.chats.create({
        model: 'gemini-4-hydrogen',
        config: {
          systemInstruction: buildSystemInstruction(body?.societyContext),
        },
        history,
      });

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const stream = await chat.sendMessageStream({ message: latestMessage });
      for await (const chunk of stream) {
        const c = chunk as GenerateContentResponse;
        if (c.text) {
          res.write(`data: ${JSON.stringify({ text: c.text })}\n\n`);
        }
      }

      res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
      res.end();
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to reach the Society Assistant right now.';
      console.error('Society chat error:', message);

      if (res.headersSent) {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.end();
      } else {
        const status = message.includes('GEMINI_API_KEY') ? 500 : 502;
        res.status(status).json({ error: message });
      }
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RESINET server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
