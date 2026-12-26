import { GoogleGenAI } from '@google/genai';
import { config } from '../config';
import { acquireGeminiSlot, noteRateLimit } from './throttle';

let client: GoogleGenAI | null = null;

/** The Gemini API rejects an explicit deadline shorter than 10s. */
const MIN_DEADLINE_MS = 10_000;
const CACHE_MAX_ENTRIES = 200;

const cache = new Map<string, { value: unknown; expires: number }>();

export function aiEnabled(): boolean {
  return Boolean(config.geminiApiKey);
}

function getClient(): GoogleGenAI | null {
  if (!aiEnabled()) return null;
  if (!client) client = new GoogleGenAI({ apiKey: config.geminiApiKey });
  return client;
}

function effectiveTimeout(requested?: number): number {
  return Math.max(requested ?? config.geminiTimeoutMs, MIN_DEADLINE_MS);
}

function cacheKey(kind: string, input: { prompt: string; systemInstruction: string; temperature?: number }): string {
  return JSON.stringify([kind, config.geminiModel, input.temperature ?? null, input.systemInstruction, input.prompt]);
}

function cacheGet<T>(key: string): T | undefined {
  const hit = cache.get(key);
  if (!hit) return undefined;
  if (hit.expires <= Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return hit.value as T;
}

function cacheSet(key: string, value: unknown): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  cache.set(key, { value, expires: Date.now() + config.geminiCacheTtlMs });
}

export function clearAiCache(): void {
  cache.clear();
}

/** Extract the retry delay (ms) that a 429 response asks for. */
export function retryAfterMs(message: string): number | null {
  if (!/429|RESOURCE_EXHAUSTED/.test(message)) return null;
  const delay = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(message);
  if (delay) return Math.ceil(Number(delay[1]) * 1000);
  const retryIn = /retry in (\d+(?:\.\d+)?)s/i.exec(message);
  if (retryIn) return Math.ceil(Number(retryIn[1]) * 1000);
  const after = /retry-after["'\s:]+(\d+)/i.exec(message);
  if (after) return Number(after[1]) * 1000;
  return 60_000;
}

function extractText(response: unknown): string | null {
  const res = response as { text?: string; candidates?: { content?: { parts?: { text?: string }[] } }[] };
  if (typeof res.text === 'string' && res.text.trim()) return res.text.trim();
  const parts = res.candidates?.[0]?.content?.parts ?? [];
  const joined = parts.map((p) => p.text ?? '').join('').trim();
  return joined || null;
}

/** Wait for a slot, honouring the requested queue time. */
async function reserve(queueWaitMs?: number): Promise<boolean> {
  const waitMs = queueWaitMs ?? config.geminiQueueWaitMs;
  return acquireGeminiSlot(waitMs);
}

function logFailure(kind: string, error: unknown): void {
  const message = (error as Error).message ?? String(error);
  const wait = retryAfterMs(message);
  if (wait !== null) {
    noteRateLimit(wait);
    console.warn(`[gemini] ${kind} skipped: quota or rate limit, pausing ${Math.round(wait / 1000)}s`);
    return;
  }
  console.warn(`[gemini] ${kind} failed:`, message.slice(0, 300));
}

export async function generateText(input: {
  prompt: string;
  systemInstruction: string;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
  queueWaitMs?: number;
}): Promise<string | null> {
  const ai = getClient();
  if (!ai) return null;

  const key = cacheKey('text', input);
  const cached = cacheGet<string>(key);
  if (cached !== undefined) return cached;

  if (!(await reserve(input.queueWaitMs))) return null;

  const timeoutMs = effectiveTimeout(input.timeoutMs);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await ai.models.generateContent({
      model: config.geminiModel,
      contents: input.prompt,
      config: {
        systemInstruction: input.systemInstruction,
        temperature: input.temperature ?? 0.6,
        maxOutputTokens: input.maxOutputTokens ?? 220,
        abortSignal: controller.signal,
        httpOptions: { timeout: timeoutMs },
      },
    });
    const text = extractText(response);
    if (text) cacheSet(key, text);
    return text;
  } catch (error) {
    logFailure('text generation', error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export async function generateJson<T>(input: {
  prompt: string;
  systemInstruction: string;
  temperature?: number;
  timeoutMs?: number;
  queueWaitMs?: number;
}): Promise<T | null> {
  const ai = getClient();
  if (!ai) return null;

  const key = cacheKey('json', input);
  const cached = cacheGet<T>(key);
  if (cached !== undefined) return cached;

  if (!(await reserve(input.queueWaitMs))) return null;

  const timeoutMs = effectiveTimeout(input.timeoutMs);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await ai.models.generateContent({
      model: config.geminiModel,
      contents: input.prompt,
      config: {
        systemInstruction: input.systemInstruction,
        temperature: input.temperature ?? 0.2,
        responseMimeType: 'application/json',
        maxOutputTokens: 600,
        abortSignal: controller.signal,
        httpOptions: { timeout: timeoutMs },
      },
    });
    const text = extractText(response);
    if (!text) return null;
    const cleaned = text.replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const parsed = JSON.parse(cleaned) as T;
    cacheSet(key, parsed);
    return parsed;
  } catch (error) {
    logFailure('JSON generation', error);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
