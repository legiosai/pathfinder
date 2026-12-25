// Free routes and discounts end. What the advisor gets on an offer's last day, the day after, and
// around midnight, read from the request Claude receives. Every clock here is fixed.

import { describe, expect, it } from 'vitest';
import { env, ev, fixture, harness, send, streamResponse } from './helpers';

const DATED = 'free routes: Free voucher route (test entry). (until 2026-12-31)';
const UNDATED = 'discounts: Discount route (test entry).';

/** The lines of a system prompt that say what day it is and what is on offer. */
const offers = (system: string) => system.split('\n').filter((line) => /^(Today is|free routes:|discounts:) /.test(line));

/** The chat with its clock at `at`; `system` sends a message and returns the system prompt it produced. */
function advisor(at: string, options: Parameters<typeof harness>[0] = {}) {
  let now = Date.parse(at);
  const h = harness({ reply: () => streamResponse([ev.start(), ...ev.text(0, ['ok']), ev.delta('end_turn'), ev.stop()]), now: () => now, ...options });
  const system = async (body: Record<string, unknown> = {}): Promise<string> => {
    const { res } = await send(h, { lang: 'es', messages: [{ role: 'user', content: 'Tengo poca plata' }], ...body }, env());
    expect(res.status).toBe(200);
    return h.calls.at(-1)!.body.system[0].text;
  };
  return { h, system, setClock: (to: string) => void (now = Date.parse(to)) };
}

describe('offers in the prompt', () => {
  it.each(['en', 'es'])('keeps an offer through its last day and drops it the day after (%s)', async (lang) => {
    const { system, setClock } = advisor('2026-12-31T15:00:00Z');
    expect(offers(await system({ lang, today: '2026-12-31' }))).toEqual(['Today is 2026-12-31.', DATED, UNDATED]);
    setClock('2027-01-01T15:00:00Z');
    expect(offers(await system({ lang, today: '2027-01-01' }))).toEqual(['Today is 2027-01-01.', UNDATED]);
  });

  it("ends them at the visitor's midnight, as the certification pages do", async () => {
    // 22:00 on 31 December in Buenos Aires, 02:00 on 1 January in Madrid.
    const { system } = advisor('2027-01-01T01:00:00Z');
    expect(offers(await system({ today: '2026-12-31' }))).toEqual(['Today is 2026-12-31.', DATED, UNDATED]);
    expect(offers(await system({ today: '2027-01-01' }))).toEqual(['Today is 2027-01-01.', UNDATED]);
  });

  it('goes by the UTC day when the page sends none, or one that it is not anywhere', async () => {
    const { system } = advisor('2027-01-01T01:00:00Z');
    const utc = await system();
    expect(offers(utc)).toEqual(['Today is 2027-01-01.', UNDATED]);
    for (const today of ['2026-12-30', '2027-01-02', '9999-12-31', '2026-12-31T22:00', ' 2026-12-31', 'mañana', '', 20261231, null, ['2026-12-31']]) {
      expect((await system({ today })) === utc, JSON.stringify(today)).toBe(true);
    }
  });
});

describe('the cached prefix', () => {
  it('is the same bytes for every request of a day', async () => {
    const { h, system, setClock } = advisor('2026-12-24T00:00:01Z');
    const first = await system({ today: '2026-12-24' });
    // Almost a day later: another person, another language and a catalog fetched again.
    setClock('2026-12-24T23:59:59Z');
    const last = await system({ today: '2026-12-24', lang: 'en', messages: [{ role: 'user', content: 'Something else' }], profile: { budget_usd: 50 } });
    expect(h.catalogFetches()).toBe(2);
    expect(last === first).toBe(true);
    expect(h.calls[1].body.tools).toEqual(h.calls[0].body.tools);
  });

  it('changes at midnight in an instance that lives on', async () => {
    const { h, system, setClock } = advisor('2026-12-31T23:58:00Z');
    expect(offers(await system({ today: '2026-12-31' }))).toEqual(['Today is 2026-12-31.', DATED, UNDATED]);
    setClock('2027-01-01T00:02:00Z');
    expect(offers(await system({ today: '2027-01-01' }))).toEqual(['Today is 2027-01-01.', UNDATED]);
    // The copy of the catalog in memory was still fresh.
    expect(h.catalogFetches()).toBe(1);
  });

  it('changes at midnight too while the site is down and the last copy keeps serving', async () => {
    let up = true;
    const { system, setClock } = advisor('2026-12-31T20:00:00Z', { catalog: () => (up ? new Response(JSON.stringify(fixture)) : new Response('down', { status: 502 })) });
    expect(offers(await system({ today: '2026-12-31' }))).toEqual(['Today is 2026-12-31.', DATED, UNDATED]);
    up = false;
    setClock('2027-01-01T08:00:00Z');
    expect(offers(await system({ today: '2027-01-01' }))).toEqual(['Today is 2027-01-01.', UNDATED]);
  });
});
