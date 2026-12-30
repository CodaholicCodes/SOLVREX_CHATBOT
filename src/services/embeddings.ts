import 'dotenv/config';

const EMBED_URL = 'https://api.sarvam.ai/v2/embeddings';
const EMBED_MODEL = 'embeddinggemma-2';
const MAX_CACHE_SIZE = 500;

export type EmbeddingMode = 'query' | 'document';

const TASK_PREFIX: Record<EmbeddingMode, string> = {
  query: 'task: search result | query: ',
  document: 'title: none | text: ',
};

const embeddingCache = new Map<string, number[]>();

export async function generateEmbeddings(
  input: string,
  mode: EmbeddingMode = 'query'
): Promise<number[]> {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    throw new Error('SARVAM_API_KEY is missing from environment');
  }

  const trimmed = input.trim();
  const key = `${mode}:${trimmed.toLowerCase()}`;
  const cached = embeddingCache.get(key);
  if (cached) {
    embeddingCache.delete(key);
    embeddingCache.set(key, cached);
    return cached;
  }

  const response = await fetch(EMBED_URL, {
    method: 'POST',
    headers: {
      'api-subscription-key': apiKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: EMBED_MODEL,
      input: `${TASK_PREFIX[mode]}${trimmed}`,
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Sarvam embeddings failed (${response.status}): ${errorText}`);
  }

  const payload = (await response.json()) as {
    data?: Array<{ embedding?: number[] }>;
  };
  const embedding = payload.data?.[0]?.embedding;
  if (!Array.isArray(embedding) || embedding.length === 0) {
    throw new Error('No embedding returned by Sarvam AI');
  }

  if (embeddingCache.size >= MAX_CACHE_SIZE) {
    const oldestKey = embeddingCache.keys().next().value;
    if (oldestKey !== undefined) {
      embeddingCache.delete(oldestKey);
    }
  }
  embeddingCache.set(key, embedding);

  return embedding;
}
