import { AppError, errors } from '../http/errors';
import { DEFAULT_MODELS, LIMITS } from '../config';
import type { Env } from '../types';
import type { PromptMessage } from './prompts';

export interface AICallInput {
  system: string;
  messages: PromptMessage[];
  maxTokens?: number;
  temperature?: number;
}

export interface AICompletion {
  content: string;
  provider: string;
  model: string;
  tokensIn: number | null;
  tokensOut: number | null;
}

export interface AIProvider {
  readonly name: string;
  readonly modelLabel: string;
  complete(input: AICallInput): Promise<AICompletion>;
}

interface ChatChoice {
  message?: { content?: string | null };
  finish_reason?: string;
}

interface ChatResponse {
  model?: string;
  choices?: ChatChoice[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
  error?: { message?: string; code?: number };
}

const OPENROUTER_ENDPOINT = 'https://openrouter.ai/api/v1/chat/completions';
const SARVAM_ENDPOINT = 'https://api.sarvam.ai/v1/chat/completions';

function readChatResponse(payload: ChatResponse, provider: string, fallbackModel: string): AICompletion {
  if (payload.error?.message) {
    throw errors.aiUpstream('The AI provider rejected that request.');
  }
  const content = payload.choices?.[0]?.message?.content;
  if (!content || !content.trim()) throw errors.aiEmpty();
  return {
    content: content.trim(),
    provider,
    model: payload.model ?? fallbackModel,
    tokensIn: payload.usage?.prompt_tokens ?? null,
    tokensOut: payload.usage?.completion_tokens ?? null,
  };
}

function mapHttpError(status: number): AppError {
  if (status === 401 || status === 403) return errors.aiNotConfigured();
  if (status === 402) return errors.aiUnavailable();
  if (status === 429) return errors.aiRateLimited();
  if (status === 400 || status === 404) {
    // Usually an unknown/unavailable model: a different model or provider may work.
    return errors.aiUpstream('That model is unavailable right now.');
  }
  if (status >= 500) return errors.aiUpstream('The AI provider had a problem.');
  return errors.aiUpstream();
}

export class OpenRouterProvider implements AIProvider {
  readonly name = 'openrouter';
  readonly modelLabel: string;

  constructor(
    private readonly apiKey: string,
    private readonly models: string[],
    private readonly appUrl: string,
  ) {
    this.modelLabel = models[0] ?? 'unknown';
  }

  async complete(input: AICallInput): Promise<AICompletion> {
    let lastError: AppError | null = null;

    for (const model of this.models) {
      try {
        return await this.attempt(model, input);
      } catch (error) {
        const appError =
          error instanceof AppError ? error : errors.aiUpstream('The assistant could not be reached.');
        lastError = appError;
        // Retryable failures (rate limit, provider hiccup, empty answer) move to
        // the next model; timeouts and configuration problems do not.
        if (!appError.retryable) throw appError;
      }
    }

    throw lastError ?? errors.aiUpstream();
  }

  private async attempt(model: string, input: AICallInput): Promise<AICompletion> {
    const body = {
      model,
      messages: [{ role: 'system', content: input.system }, ...input.messages],
      temperature: input.temperature ?? 0.6,
      max_tokens: input.maxTokens ?? LIMITS.aiMaxTokens,
    };

    let response: Response;
    try {
      response = await fetch(OPENROUTER_ENDPOINT, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
          'HTTP-Referer': this.appUrl,
          'X-Title': 'MinuteHire AI',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(LIMITS.aiTimeoutMs),
      });
    } catch (error) {
      const name = (error as { name?: string })?.name ?? '';
      if (name === 'TimeoutError' || name === 'AbortError') throw errors.aiTimeout();
      throw errors.aiUpstream('Could not reach the AI provider.');
    }

    if (!response.ok) {
      throw mapHttpError(response.status);
    }

    let payload: ChatResponse;
    try {
      payload = (await response.json()) as ChatResponse;
    } catch {
      throw errors.aiUpstream('The AI provider returned an unreadable response.');
    }

    return readChatResponse(payload, this.name, model);
  }
}

/**
 * Sarvam AI (Token Factory) — OpenAI-compatible chat completions.
 * One Sarvam subscription key covers chat, TTS and STT; this class only does
 * chat. The request schema matches the provider contract, so prompts and the
 * conversation service stay provider-agnostic.
 */
export class SarvamProvider implements AIProvider {
  readonly name = 'sarvam';
  readonly modelLabel: string;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {
    this.modelLabel = model;
  }

  async complete(input: AICallInput): Promise<AICompletion> {
    const body = {
      model: this.model,
      messages: [{ role: 'system', content: input.system }, ...input.messages],
      temperature: input.temperature ?? 0.6,
      max_tokens: input.maxTokens ?? LIMITS.aiMaxTokens,
    };

    let response: Response;
    try {
      response = await fetch(SARVAM_ENDPOINT, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'api-subscription-key': this.apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(LIMITS.aiTimeoutMs),
      });
    } catch (error) {
      const name = (error as { name?: string })?.name ?? '';
      if (name === 'TimeoutError' || name === 'AbortError') throw errors.aiTimeout();
      throw errors.aiUpstream('Could not reach Sarvam AI.');
    }

    if (!response.ok) {
      throw mapHttpError(response.status);
    }

    let payload: ChatResponse;
    try {
      payload = (await response.json()) as ChatResponse;
    } catch {
      throw errors.aiUpstream('Sarvam AI returned an unreadable response.');
    }

    return readChatResponse(payload, this.name, this.model);
  }
}

/** Tries each configured provider in order, moving on only for retryable errors. */
class FallbackProvider implements AIProvider {
  readonly name: string;
  readonly modelLabel: string;

  constructor(private readonly providers: AIProvider[]) {
    this.name = providers[0]!.name;
    this.modelLabel = providers[0]!.modelLabel;
  }

  async complete(input: AICallInput): Promise<AICompletion> {
    let lastError: AppError | null = null;
    for (const provider of this.providers) {
      try {
        return await provider.complete(input);
      } catch (error) {
        const appError = error instanceof AppError ? error : errors.aiUpstream();
        lastError = appError;
        if (!appError.retryable) throw appError;
      }
    }
    throw lastError ?? errors.aiUpstream();
  }
}

function openRouterModels(env: Env): string[] {
  const primary = (env.AI_MODEL ?? '').trim();
  const fallbacks = (env.AI_FALLBACK_MODELS ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
  return primary ? [primary, ...fallbacks] : fallbacks.length ? fallbacks : DEFAULT_MODELS;
}

/**
 * Factory: keeps the rest of the backend provider-agnostic.
 *
 * AI_PROVIDER=sarvam      -> Sarvam only (useful for smoke tests)
 * both keys configured    -> OpenRouter first, Sarvam as the fallback on
 *                            retryable failures (quota, outage, empty answer)
 * only one key configured -> that provider alone
 */
export function createProvider(env: Env): AIProvider {
  const openRouterKey = (env.OPENROUTER_API_KEY ?? '').trim();
  const sarvamKey = (env.SARVAM_API_KEY ?? '').trim();
  const sarvamModel = (env.SARVAM_MODEL ?? 'sarvam-105b').trim();
  const sarvam = sarvamKey ? new SarvamProvider(sarvamKey, sarvamModel) : null;
  const openRouter = openRouterKey
    ? new OpenRouterProvider(openRouterKey, openRouterModels(env), env.APP_ORIGIN ?? 'https://minutehire.ai')
    : null;

  if ((env.AI_PROVIDER ?? '').trim().toLowerCase() === 'sarvam') {
    if (!sarvam) throw errors.aiNotConfigured();
    return sarvam;
  }

  if (openRouter && sarvam) return new FallbackProvider([openRouter, sarvam]);
  if (openRouter) return openRouter;
  if (sarvam) return sarvam;

  throw errors.aiNotConfigured();
}
