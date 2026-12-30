// 실행: node --test test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import './data.js'; import './logic.js';
const { votes, designs } = DATA, L = LOGIC, at = { win: 1, a: 1, b: 2 };
test('가상 투표 60표: 조합 15개에 4표씩, 설계서마다 20회 비교', () => {
  const n = {}, c = {}; for (const v of votes) { const k = [v.win, v.lose].sort().join('-'); n[k] = (n[k] || 0) + 1; for (const d of [v.win, v.lose]) c[d] = (c[d] || 0) + 1; }
  assert.equal(votes.length, 60); assert.equal(Object.keys(n).length, 15); assert.ok(Object.values(n).every(x => x === 4)); assert.ok(Object.values(c).every(x => x === 20));
});
test('저장된 인용문과 근거 표현은 원문에 그대로 있다', () => { for (const v of votes) { for (const p of v.parts) assert.ok(v.text.includes(p.quote), v.id); assert.ok(v.text.includes(v.mark), v.id); } });
test('한 투표자는 같은 설계서를 두 번 보지 않는다', () => { const s = new Set(); for (const v of votes) for (const d of [v.win, v.lose]) { const k = v.voter + d; assert.ok(!s.has(k)); s.add(k); } });
test('원문과 다른 인용문은 버린다', () => assert.equal(L.checkQuotes({ text: '버튼이 많아요', parts: [{ quote: '버튼이 너무 많아요' }] }).parts.length, 0));
test('기획서 예시 문장이 두 설계서로 나뉜다', () => {
  const r = L.judge('A는 첫 화면에서 할 일이 바로 보이는데 B는 버튼이 많아서 헷갈렸어요', at);
  assert.equal(r.cls, 'ok'); assert.deepEqual(r.parts.map(p => [p.d, p.side, p.crit]), [[1, '+', 'ux'], [2, '-', 'ux']]); assert.equal(r.parts[1].quote, '버튼이 많아서 헷갈렸어요');
});
test('막연하면 한 번만 묻고, 다시 막연하면 판단 보류', () => { const r = L.judge('화면이 보기 좋아서', at); assert.ok(r.ask); const q = L.judge('그냥 좋아서', { ...at, asked: true }); assert.equal(q.cls, 'hold'); assert.equal(q.ask, ''); });
test('분량 이야기는 기준 밖, 되묻지 않음', () => { const r = L.judge('페이지가 더 많고 정성이 들어가 보여서', at); assert.equal(r.cls, 'out'); assert.equal(r.ask, ''); });
test('이유가 없으면 이유 없음', () => assert.equal(L.judge('  ', at).cls, 'none'));
test('ELO: 같은 점수에서 이기면 16점, 총점은 유지', () => { const r = L.elo([{ id: 'x', win: 1, lose: 2 }]); assert.equal(r.score[1], 1516); const s = Object.values(L.elo(votes).score).reduce((a, b) => a + b); assert.ok(Math.abs(s - 9000) < 1e-6); });
test('순위 영향 큼은 낮은 쪽이 이긴 표의 상위 20%', () => { const r = L.elo(votes), up = Object.values(r.gap).filter(g => g > 0).length; assert.equal(r.big.size, Math.ceil(up * .2)); for (const id of r.big) assert.ok(r.gap[id] > 0); });
test('피드백 카드: 책길은 아쉬운 점 7명, 잘한 점 5명', () => { const c = L.card(votes, 2); assert.equal(c.bad[0].who, 7); assert.equal(c.good[0].who, 5); assert.equal(c.compared, 20); });
test('이유가 3건보다 적으면 원문을 숨긴다', () => { const c = L.card(votes.slice(0, 6), 2); assert.equal(c.hidden, true); assert.deepEqual(c.bad, []); });
