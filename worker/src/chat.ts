// One chat turn against Claude: build the request, wait for the stream to open, then relay
// text deltas as SSE and finish with the validated tool output (cards, roadmap, comparison,
// profile, reply suggestions). The turn ends at the tool calls: nothing is sent back to the model,
// unless it called tools and left the page with nothing to show (see `continued`).

import Anthropic from '@anthropic-ai/sdk';
import type { BetaContentBlockParam, BetaMessageStreamParams, BetaToolResultBlockParam } from '@anthropic-ai/sdk/resources/beta/messages';
import type { CatalogCert, CompiledCatalog } from './catalog';
import type { Config } from './config';
import type { Mentions } from './mentions';
import { MAX_PICKS, noteExamLanguage } from './picks';
import { toApiMessages } from './prompt';
import { comparisonEvent, doneEvent, errorEvent, picksEvent, profileEvent, repliesEvent, roadmapEvent, textEvent, type ErrorCode, type Pick } from './sse';
import { TOOLS, collectOutputs, type ToolOutputs } from './tools';
import type { ChatRequest, Lang } from './validate';

/** Room for a short reply, the tool calls and the little thinking low effort does. */
export const MAX_TOKENS = 4096;
/** Server-side refusal fallback; `fallbacks: "default"` lets Anthropic pick the model per refusal category. */
export const FALLBACK_BETA = 'server-side-fallback-2026-07-01';
/** Claude Haiku has no server-side fallback: the API leaves a declined request declined. */
const hasFallback = (model: string) => !model.includes('haiku');

export type Log = (entry: Record<string, unknown>) => void;

export function buildParams(config: Config, catalog: CompiledCatalog, request: ChatRequest, today: string): BetaMessageStreamParams {
  return {
    model: config.model,
    max_tokens: MAX_TOKENS,
    ...(hasFallback(config.model) ? { betas: [FALLBACK_BETA], fallbacks: 'default' as const } : {}),
    // Thinking is left at the model default (adaptive); effort keeps it short for chat.
    output_config: { effort: config.effort },
    // Tools and system are byte-identical across a day's requests: the breakpoint on the system
    // block caches them for every visitor. The top-level marker caches the conversation so far.
    system: [{ type: 'text', text: catalog.system(today), cache_control: { type: 'ephemeral' } }],
    cache_control: { type: 'ephemeral' },
    tools: TOOLS,
    // Parallel calls on: one reply can show cards, suggest replies and record the profile.
    tool_choice: { type: 'auto' },
    messages: toApiMessages(request.messages, request.lang, catalog.ids, request.profile),
  };
}

type Final = Anthropic.Beta.Messages.BetaMessage;

const CONTINUE = 'Received, but the page has nothing to show the person yet. Write your reply to them now, then call the tools it needs.';

/** Whether the tool calls alone put something on the page. */
const showsSomething = (out: ToolOutputs) => out.picks.length > 0 || out.roadmap !== null || out.comparison.length > 0;

/**
 * The same request, plus the model's turn and an answer to each of its tool calls. Now and then the
 * model only records the profile and waits for the result before it writes (about one reply in
 * twenty in production); without this the page had to answer with its own matcher.
 */
export function continued(params: BetaMessageStreamParams, message: Final): BetaMessageStreamParams {
  const results = message.content.flatMap((block): BetaToolResultBlockParam[] => (block.type === 'tool_use' ? [{ type: 'tool_result', tool_use_id: block.id, content: CONTINUE }] : []));
  return {
    ...params,
    // Unchanged, thinking blocks included: the API rejects a turn that was edited.
    messages: [...params.messages, { role: 'assistant', content: message.content as BetaContentBlockParam[] }, { role: 'user', content: results }],
  };
}

/** Error code for a failure after the SSE stream has started. */
export function streamErrorCode(err: unknown): ErrorCode {
  if (err instanceof Anthropic.APIError) {
    if (err.status === 529 || err.status === 429 || err.type === 'overloaded_error' || err.type === 'rate_limit_error') return 'overloaded';
  }
  return 'internal';
}

/** Error description for logs: class, status and API error type, never message text. */
export function describeError(err: unknown): Record<string, unknown> {
  if (err instanceof Anthropic.APIError) return { error: err.constructor.name, status: err.status ?? null, type: err.type ?? null };
  return { error: err instanceof Error ? err.constructor.name : typeof err };
}

/**
 * The safety net: a reply that names catalog certifications without calling show_certifications
 * still gets their cards, without a reason, unless the roadmap or the table already shows them.
 */
export function namedPicks(text: string, outputs: ToolOutputs, mentions: Mentions): Pick[] {
  if (outputs.picks.length || !text.trim()) return [];
  const shown = new Set([...(outputs.roadmap?.steps.map((s) => s.id) ?? []), ...outputs.comparison]);
  return mentions(text)
    .filter((id) => !shown.has(id))
    .slice(0, MAX_PICKS)
    .map((id) => ({ id, why: '' }));
}

export type ModelStart = { ok: true; body: ReadableStream<Uint8Array>; finished: Promise<void> } | { ok: false };

export interface TurnContext {
  client: Anthropic;
  params: BetaMessageStreamParams;
  known: ReadonlySet<string>;
  certs: readonly CatalogCert[];
  mentions: Mentions;
  /** The language of the visitor's interface. */
  lang: Lang;
  /** Counts only, merged into the log line. */
  meta: Record<string, unknown>;
  now: () => number;
  log: Log;
}

/**
 * Opens the model stream. Resolves `{ ok: false }` when it fails before the first event, so
 * the caller can still answer with a plain HTTP error; otherwise the SSE body and a promise
 * that settles when the turn is over (for ctx.waitUntil).
 */
export async function startTurn(turn: TurnContext): Promise<ModelStart> {
  const { client, params, known, certs, mentions, lang, meta, now, log } = turn;
  const startedAt = now();
  let stream = client.beta.messages.stream(params);
  let iterator = stream[Symbol.asyncIterator]();
  let first: IteratorResult<Anthropic.Beta.Messages.BetaRawMessageStreamEvent>;
  try {
    first = await iterator.next();
    if (first.done) throw new Error('empty stream');
  } catch (err) {
    log({ evt: 'chat', outcome: 'upstream', ...describeError(err), ms: now() - startedAt, ...meta });
    return { ok: false };
  }

  const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
  const writer = writable.getWriter();
  const encoder = new TextEncoder();
  let open = true;
  const write = async (chunk: string) => {
    if (!open) return;
    try {
      await writer.write(encoder.encode(chunk));
    } catch {
      // The visitor closed the page: stop paying for tokens nobody reads.
      open = false;
      stream.abort();
    }
  };

  const finished = (async () => {
    const textBlocks = new Set<number>();
    let textChars = 0;
    let reply = '';
    let firstTextMs: number | undefined;
    let separator = false;
    let afterFallback = false;
    let sawTool = false;
    /** What the model sent: one message, or two when it was asked to go on. */
    const messages: Final[] = [];
    let failure: unknown;

    try {
      let result: IteratorResult<Anthropic.Beta.Messages.BetaRawMessageStreamEvent> = first;
      while (open) {
        for (; !result.done && open; result = await iterator.next()) {
          const event = result.value;
          if (event.type === 'content_block_start') {
            const type = event.content_block.type;
            if (type === 'text') {
              textBlocks.add(event.index);
              // A new text block after earlier text is a new paragraph, unless it continues a
              // reply that a fallback model took over mid-sentence.
              if (textChars > 0 && !afterFallback) separator = true;
              afterFallback = false;
            } else if (type === 'fallback') {
              afterFallback = true;
            } else if (type === 'tool_use') {
              sawTool = true;
            }
          } else if (event.type === 'content_block_delta' && event.delta.type === 'text_delta' && textBlocks.has(event.index)) {
            if (!event.delta.text) continue;
            const chunk = (separator ? '\n\n' : '') + event.delta.text;
            separator = false;
            firstTextMs ??= now() - startedAt;
            textChars += event.delta.text.length;
            reply += chunk;
            await write(textEvent(chunk));
          }
        }
        if (!open) break;
        const message = await stream.finalMessage();
        messages.push(message);
        // Once only: a second message with nothing to show is an error.
        if (messages.length > 1 || message.stop_reason !== 'tool_use' || textChars > 0 || showsSomething(collectOutputs(message.content, known))) break;
        stream = client.beta.messages.stream(continued(params, message));
        iterator = stream[Symbol.asyncIterator]();
        textBlocks.clear();
        result = await iterator.next();
      }
    } catch (err) {
      failure = err;
    }
    const final = messages.at(-1);

    let outcome = 'done';
    let code: ErrorCode | undefined;
    let out: ToolOutputs | undefined;
    let named: Pick[] = [];
    if (!open) {
      outcome = 'client_gone';
    } else if (failure !== undefined) {
      // The SDK raises a plain AnthropicError when eager-streamed tool input is not valid
      // JSON. The text already went out, so finish without cards.
      const badToolInput = sawTool && failure instanceof Anthropic.AnthropicError && !(failure instanceof Anthropic.APIError);
      code = badToolInput && textChars > 0 ? undefined : streamErrorCode(failure);
    } else if (final?.stop_reason === 'refusal') {
      code = 'refusal';
    } else if (final) {
      // A tool call cut off by max_tokens can still parse as a partial object: never show it.
      if (final.stop_reason !== 'max_tokens') out = collectOutputs(messages.flatMap((message) => message.content), known);
      if (out) named = namedPicks(reply, out, mentions);
      const chosen = out?.picks.length ? out.picks : named;
      const picks = lang === 'es' ? noteExamLanguage(chosen, certs) : chosen;
      // Cards alone don't answer the person: when Claude wrote no text, its lead sentence stands in.
      if (textChars === 0 && picks.length && out?.lead) {
        textChars = out.lead.length;
        reply = out.lead;
        await write(textEvent(out.lead));
      }
      if (picks.length) await write(picksEvent(picks));
      if (out?.roadmap) await write(roadmapEvent(out.roadmap));
      if (out?.comparison.length) await write(comparisonEvent(out.comparison));
      if (out?.profile) await write(profileEvent(out.profile));
      if (out?.replies.length) await write(repliesEvent(out.replies));
      if (!picks.length && !out?.roadmap && !out?.comparison.length && textChars === 0) code = 'internal';
    }
    if (open) {
      if (code) outcome = 'error';
      await write(code ? errorEvent(code) : doneEvent());
      await writer.close().catch(() => undefined);
    }

    const sum = (count: (usage: Final['usage']) => number | null | undefined) => messages.reduce((n, message) => n + (count(message.usage) ?? 0), 0);
    log({
      evt: 'chat',
      outcome,
      code,
      ...(failure !== undefined ? describeError(failure) : {}),
      model: final?.model ?? params.model,
      fallback: messages.some((message) => message.usage.iterations?.some((it) => it.type === 'fallback_message')),
      continued: messages.length > 1,
      stop: final?.stop_reason ?? null,
      refusal: final?.stop_details?.category ?? null,
      ...meta,
      outChars: textChars,
      picks: out?.picks.length ?? 0,
      named: named.length,
      roadmap: out?.roadmap?.steps.length ?? 0,
      compared: out?.comparison.length ?? 0,
      replies: out?.replies.length ?? 0,
      profile: Boolean(out?.profile),
      dropped: out?.dropped ?? 0,
      ms: now() - startedAt,
      firstTextMs: firstTextMs ?? null,
      usage: final
        ? {
            input: sum((u) => u.input_tokens),
            output: sum((u) => u.output_tokens),
            cacheRead: sum((u) => u.cache_read_input_tokens),
            cacheWrite: sum((u) => u.cache_creation_input_tokens),
          }
        : null,
    });
  })();

  return { ok: true, body: readable, finished };
}
