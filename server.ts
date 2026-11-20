import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured in the server environment.');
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

function parseDataUrl(dataUrl: string): { mimeType: string; data: string } {
  const match = String(dataUrl || '').match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (match) {
    return { mimeType: match[1], data: match[2] };
  }
  return { mimeType: 'image/png', data: String(dataUrl || '') };
}

function safeParseJsonArray(rawText: string): unknown[] {
  const cleaned = String(rawText || '[]')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  const parsed = JSON.parse(cleaned || '[]');
  return Array.isArray(parsed) ? parsed : [];
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.use(express.json({ limit: '20mb' }));

  app.post('/api/ai/scan-salary', async (req, res) => {
    try {
      const { imageDataUrl } = req.body as { imageDataUrl?: string };
      if (!imageDataUrl) {
        res.status(400).json({ error: 'Missing imageDataUrl' });
        return;
      }

      const ai = getGeminiClient();
      const { mimeType, data } = parseDataUrl(imageDataUrl);

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: { mimeType, data },
            },
            {
              text: 'Extract employee payroll entries from this image (hours worked, slips, or attendance tables). Map each role to one of: "บอดี้การ์ด", "ร้านอาหาร", "อู่ LS", "นักร้อง". Return a JSON array of objects.',
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                employeeName: { type: Type.STRING, description: 'Employee name' },
                role: {
                  type: Type.STRING,
                  description: 'One of: บอดี้การ์ด, ร้านอาหาร, อู่ LS, นักร้อง',
                },
                hours: { type: Type.NUMBER, description: 'Hours worked' },
                incentive: { type: Type.NUMBER, description: 'Incentive bonus in Baht (0 if none)' },
              },
              required: ['employeeName', 'role', 'hours', 'incentive'],
            },
          },
        },
      });

      const items = safeParseJsonArray(response.text ?? '[]');
      res.json({ items });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to scan salary image';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/scan-stock', async (req, res) => {
    try {
      const { imageDataUrl, catalogNames } = req.body as {
        imageDataUrl?: string;
        catalogNames?: string[];
      };
      if (!imageDataUrl) {
        res.status(400).json({ error: 'Missing imageDataUrl' });
        return;
      }

      const ai = getGeminiClient();
      const { mimeType, data } = parseDataUrl(imageDataUrl);
      const catalogList = Array.isArray(catalogNames) ? catalogNames.join(', ') : '';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: { mimeType, data },
            },
            {
              text: `Extract purchased stock items and quantities from this game screenshot, table, or invoice. Match each item name as closely as possible to this exact catalog list: [${catalogList}]. Return a JSON array of objects.`,
            },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING, description: 'Exact matching catalog item name' },
                qty: { type: Type.INTEGER, description: 'Quantity purchased' },
              },
              required: ['name', 'qty'],
            },
          },
        },
      });

      const items = safeParseJsonArray(response.text ?? '[]');
      res.json({ items });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to scan stock image';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Wangdynasty server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();
