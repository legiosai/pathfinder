import test from 'node:test';
import assert from 'node:assert/strict';
import { duration, fee, perExam, t } from '../site/i18n.js';
import { accessRowsFor, localDay } from '../site/lib/access.js';

for (const [lang, free, varies, practical, expired] of [
  ['en', 'Free', 'Varies by country', 'Practical', 'Expired'],
  ['es', 'Gratis', 'Según el país', 'Práctico', 'Vencida'],
]) {
  test(`exam facts in ${lang}`, () => {
    for (const [usd, text] of [[0, free], [null, varies], [9.5, 'US$9.50'], [12, 'US$12']]) {
      assert.equal(fee({ fee: { usd } }, lang), text);
    }
    assert.equal(duration({ exam: {} }, lang, '—'), '—');
    assert.equal(duration({ exam: {} }, lang), '');
    assert.equal(duration({ exam: { style: 'practical' } }, lang), practical);
    assert.equal(duration({ exam: { minutes: 30 } }, lang), '30 min');
    assert.equal(duration({ exam: { minutes: 90 } }, lang), '1 h 30');
    // Two required exams (CompTIA A+): the length of each, not a single three-hour exam.
    assert.equal(duration({ exam: { minutes: 90, count: 2 } }, lang), '2 × 1 h 30');
    assert.equal(t('access.expired', {}, lang), expired);
  });
}

test('per-exam figures are multiplied only for a certification with several exams', () => {
  assert.equal(perExam({ exam: { count: 2 } }, 90), '2 × 90');
  assert.equal(perExam({ exam: {} }, 90), 90);
});

test('offer end dates use local midnight, keep sources, and leave undated rows alone', () => {
  const today = localDay(new Date(2026, 11, 18, 23, 59, 59).getTime());
  assert.equal(today, '2026-12-18');
  const old = { until: '2026-12-17', url: 'https://example.org/offer' };
  const access = { free_routes: [old, {}], discounts: [{ until: today }, { until: '2026-12-19' }], retake: 'Check' };
  const rows = accessRowsFor(access, today);
  assert.deepEqual(rows.map(r => r.expired), [false, false, false, false, true]);
  assert.equal(rows.at(-1).offer, old);
  assert.equal(accessRowsFor(access, '2026-12-19').filter(r => r.expired).length, 2);
});
