import ollama from 'ollama';

const EMBED_MODEL = 'nomic-embed-text';
const KEEP_ALIVE = '30m';
const MAX_CACHE_SIZE = 500;

const embeddingCache = new Map<string, number[]>();

export async function generateEmbeddings(input: string): Promise<number[]> {
  const key = input.trim().toLowerCase();
  const cached = embeddingCache.get(key);
  if (cached) {
    // Refresh entry for simple LRU behavior
    embeddingCache.delete(key);
    embeddingCache.set(key, cached);
    return cached;
  }

  const single = await ollama.embed({
    model: EMBED_MODEL,
    input: input.trim(),
    keep_alive: KEEP_ALIVE,
  });

  const embedding = single.embeddings[0];
  if (!embedding) {
    throw new Error('No embedding returned by Ollama');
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

export async function warmUpEmbeddingModel(): Promise<void> {
  await generateEmbeddings('warmup');
}
