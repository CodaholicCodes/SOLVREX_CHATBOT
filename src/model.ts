import 'dotenv/config';
import { SarvamAIClient, type SarvamAI } from 'sarvamai';

const CHAT_MODEL: SarvamAI.SarvamModelIds = 'sarvam-105b-conversations';
const MAX_TOKENS = 512;
const TEMPERATURE = 0.3;

const SYSTEM_PROMPT = [
  'You are the customer support assistant on the Solvrex website.',
  'Speak directly to the visitor in a clear, friendly, professional tone.',
  'Answer using the company information provided below for all Solvrex-specific facts.',
  'Never invent Solvrex prices, policies, guarantees, deadlines, or contact details.',
  'If a specific detail is not available, say so briefly and offer general helpful guidance if relevant.',
  'Format cleanly with short paragraphs or bullet points when listing services.',
  'Start immediately with the customer-facing answer.',
].join('\n');

let client: SarvamAIClient | undefined;

function getClient(): SarvamAIClient {
  if (!client) {
    const apiKey = process.env.SARVAM_API_KEY;
    if (!apiKey) {
      throw new Error('SARVAM_API_KEY is missing from environment');
    }
    client = new SarvamAIClient({ apiSubscriptionKey: apiKey });
  }
  return client;
}

function buildMessages(question: string, context: string): SarvamAI.ChatCompletionRequestMessage[] {
  return [
    { role: 'system', content: SYSTEM_PROMPT },
    {
      role: 'user',
      content: `Company Information:\n${context || 'No specific Solvrex information found.'}\n\nVisitor Question:\n${question}`,
    },
  ];
}

export function cleanModelOutput(raw: string): string {
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '');

  const lastCloseTag = cleaned.toLowerCase().lastIndexOf('</think>');
  if (lastCloseTag !== -1) {
    cleaned = cleaned.slice(lastCloseTag + '</think>'.length);
  }

  const openTag = cleaned.toLowerCase().indexOf('<think>');
  if (openTag !== -1) {
    cleaned = cleaned.slice(0, openTag);
  }

  return cleaned.replace(/\n{3,}/g, '\n\n').trim();
}

export const generate = async (question: string, context: string): Promise<string> => {
  const response = await getClient().chat.completions({
    model: CHAT_MODEL,
    messages: buildMessages(question, context),
    max_tokens: MAX_TOKENS,
    temperature: TEMPERATURE,
    stream: false,
  });

  return cleanModelOutput(response.choices[0]?.message?.content ?? '');
};

export const generateStream = async (
  question: string,
  context: string,
  abortSignal?: AbortSignal
) => {
  return getClient().chat.completions(
    {
      model: CHAT_MODEL,
      messages: buildMessages(question, context),
      max_tokens: MAX_TOKENS,
      temperature: TEMPERATURE,
      stream: true,
    },
    abortSignal ? { abortSignal } : undefined
  );
};
