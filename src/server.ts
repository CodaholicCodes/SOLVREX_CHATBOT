import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import { performance } from 'node:perf_hooks';
import { generateEmbeddings } from './services/embeddings.ts';
import { query } from './db.ts';
import { generate } from './model.ts';
import { swaggerDocument } from './swagger.ts';

const app = express();
const PORT = Number(process.env.PORT) || 3002;
const HOST = process.env.HOST || '0.0.0.0';
const TOP_K = 3;
const MAX_CONTEXT_CHARS = 4000;
const MAX_RESPONSE_CACHE_SIZE = 200;

const responseCache = new Map<string, string>();

function truncateContext(rows: Array<{ content: string }>): string {
  const parts: string[] = [];
  let length = 0;

  for (const row of rows) {
    if (!row.content) continue;
    const remaining = MAX_CONTEXT_CHARS - length;
    if (remaining <= 0) break;

    const slice = row.content.length > remaining ? row.content.slice(0, remaining) : row.content;
    parts.push(slice);
    length += slice.length + 2;
  }

  return parts.join('\n\n');
}

function getCachedAnswer(key: string): string | undefined {
  const cached = responseCache.get(key);
  if (cached !== undefined) {
    responseCache.delete(key);
    responseCache.set(key, cached);
  }
  return cached;
}

function setCachedAnswer(key: string, answer: string): void {
  if (responseCache.size >= MAX_RESPONSE_CACHE_SIZE) {
    const oldestKey = responseCache.keys().next().value;
    if (oldestKey !== undefined) {
      responseCache.delete(oldestKey);
    }
  }
  responseCache.set(key, answer);
}

async function retrieveContext(input: string): Promise<{ context: string; embedMs: number; dbMs: number }> {
  const t0 = performance.now();
  const embeddings = await generateEmbeddings(input, 'query');
  const t1 = performance.now();

  const vector = `[${embeddings.join(',')}]`;
  const result = await query(
    `SELECT content
     FROM knowledge_chunks
     ORDER BY embedding <-> $1::vector
     LIMIT $2`,
    [vector, TOP_K]
  );
  const t2 = performance.now();

  return {
    context: truncateContext(result.rows),
    embedMs: Math.round(t1 - t0),
    dbMs: Math.round(t2 - t1),
  };
}

app.use(express.json());

const SWAGGER_UI_CDN = 'https://unpkg.com/swagger-ui-dist@5.36.0';
const SWAGGER_UI_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Solvrex API Docs</title>
  <link rel="stylesheet" href="${SWAGGER_UI_CDN}/swagger-ui.css" />
</head>
<body>
  <div id="swagger-ui"></div>
  <script src="${SWAGGER_UI_CDN}/swagger-ui-bundle.js" crossorigin></script>
  <script src="${SWAGGER_UI_CDN}/swagger-ui-standalone-preset.js" crossorigin></script>
  <script>
    window.onload = () => {
      window.ui = SwaggerUIBundle({
        url: '/api-docs.json',
        dom_id: '#swagger-ui',
        presets: [SwaggerUIBundle.presets.apis, SwaggerUIStandalonePreset],
        layout: 'StandaloneLayout',
      });
    };
  </script>
</body>
</html>`;

app.get('/api-docs.json', (_req: Request, res: Response) => {
  res.json(swaggerDocument);
});
app.get(['/api-docs', '/api-docs/'], (_req: Request, res: Response) => {
  res.type('html').send(SWAGGER_UI_HTML);
});

app.get('/', (_req: Request, res: Response) => {
  res.json({ message: 'Server is running' });
});

app.post('/embeddings', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { input } = req.body ?? {};
    if (typeof input !== 'string' || !input.trim()) {
      return res.status(400).json({ error: 'Input string is required' });
    }

    const trimmed = input.trim();
    const embeddings = await generateEmbeddings(trimmed, 'document');
    const vector = `[${embeddings.join(',')}]`;
    const result = await query(
      `INSERT INTO knowledge_chunks (content, source, embedding)
       VALUES ($1, $2, $3::vector)
       RETURNING id`,
      [trimmed, 'solvrex-website', vector]
    );

    // Clear cached answers because knowledge base changed
    responseCache.clear();

    return res.status(201).json({
      message: 'Embeddings generated and stored successfully',
      embeddings,
      id: result.rows[0].id,
    });
  } catch (error) {
    next(error);
  }
});

app.post('/query', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { input } = req.body ?? {};
    if (typeof input !== 'string' || !input.trim()) {
      return res.status(400).json({ error: 'Input string is required' });
    }

    const trimmed = input.trim();
    const cacheKey = trimmed.toLowerCase();
    const cached = getCachedAnswer(cacheKey);
    if (cached !== undefined) {
      console.log('[query] cache hit (0ms)');
      return res.json({ answer: cached });
    }

    const totalStart = performance.now();
    const { context, embedMs, dbMs } = await retrieveContext(trimmed);
    const llmStart = performance.now();
    const rawAnswer = await generate(trimmed, context);
    const llmMs = Math.round(performance.now() - llmStart);
    const totalMs = Math.round(performance.now() - totalStart);

    const answer =
      rawAnswer || "Sorry, I couldn't generate a complete answer right now. Please try rephrasing your question.";
    if (rawAnswer) {
      setCachedAnswer(cacheKey, rawAnswer);
    }
    console.log(`[query] embed=${embedMs}ms db=${dbMs}ms llm=${llmMs}ms total=${totalMs}ms`);

    return res.json({ answer });
  } catch (error) {
    next(error);
  }
});



app.use((_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
});



app.listen(PORT, HOST, (err?: Error) => {
  if (err) {
    console.error(`Failed to start server on ${HOST}:${PORT}:`, err.message);
    process.exit(1);
  }
  console.log(`Server listening on http://localhost:${PORT}`);
  console.log(`Swagger docs available at http://localhost:${PORT}/api-docs`);
});
