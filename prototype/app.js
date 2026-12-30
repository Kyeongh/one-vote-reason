{
const { criteria, designs, votes, tour } = DATA, L = LOGIC, KEY = 'one-vote-reason-v1';
const app = document.getElementById('app'), live = document.getElementById('live');
const CLS = { ok: '기준에 닿음', out: '기준 밖', hold: '판단 보류', none: '이유 없음' };
const ACT = { keep: '유지', more: '보완 요청', again: '재평가' };
const DID = { keep: '표를 그대로 두었습니다.', more: '투표자에게 이유를 더 써 달라고 요청했습니다. (예시)', again: '같은 조합을 다른 투표자에게 배정했습니다. 원래 표는 그대로 둡니다. (예시)' };
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const q = s => `“${esc(s)}”`;

const fresh = () => ({ mine: [], act: {}, cls: {}, show: {}, open: false, d: 2, fix: {}, draft: null });
let s = fresh(), wipe = false, seen = {};
const accept = x => { if (x && Array.isArray(x.mine)) s = { ...fresh(), ...x }; };
try { accept(JSON.parse(localStorage.getItem(KEY))); } catch {}
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} window.claude?.hot?.snapshot?.(() => s); };

const all = () => votes.concat(s.mine).map(v => L.checkQuotes(L.applyFix(v, s.cls[v.id])));
const say = t => { live.textContent = t; };

// ---------- 1. 투표 ----------
const SHOT = {
  seat: '<b>지금 빈자리 23석</b><s>자리 예약하기</s>',
  map: '<b>책길</b><s>책 검색</s><s>서가 지도</s><s>층별 안내</s><s>최근 찾은 책</s><s>도서관 정보</s>',
  back: '<b>내일 반납할 책 2권</b><span>여행의 이유 외 1권</span><s>무인 반납함</s><s>창구 반납</s><s>반납일 미루기</s><span>처리되면 바로 알려 드려요</span>',
  club: '<b>내 모임 책장</b><s>소설 읽는 밤<br>이번 주 42쪽</s><s>아침 독서<br>이번 주 18쪽</s><s>책장 꾸미기</s>',
  pick: '<b>오늘의 추천 3권</b><span>관심사로 고른 역사와 여행을 바탕으로 최근 석 달 동안 대출이 많았던 책 중에서 골랐습니다. 추천 기준은 아래에 적었습니다.</span><s>1. 역사 분야에서 이번 달에 가장 많이 빌린 책입니다. 관심사 두 개와 겹칩니다.</s><s>2. 여행 분야의 새 책입니다. 지난번에 빌린 책과 글쓴이가 같습니다.</s><s>3. 두 분야를 함께 다룬 책입니다. 지금 바로 빌릴 수 있습니다.</s><span>추천을 10권에서 3권으로 줄인 까닭 보기</span>',
  room: '<b>모임방 예약 1 / 6</b><span>도서관을 골라 주세요</span><s>중앙 도서관<span>›</span></s><s>강변 도서관<span>›</span></s><s>숲속 도서관<span>›</span></s><span>다음: 층 고르기</span>',
};
function work(d, side) {
  const x = designs[d], on = s.draft?.pick === side;
  return `<article class="work ${on ? 'sel' : ''}"><div class="shot" role="img" aria-label="제출물 ${side}의 첫 화면 그림"><div class="ph ${x.screen}" aria-hidden="true">${SHOT[x.screen]}</div></div>
  <div class="body"><h3>제출물 ${side}</h3><dl><dt>문제</dt><dd>${x.problem}</dd><dt>이용 흐름</dt><dd>${x.flow}</dd><dt>상태 안내</dt><dd>${x.state}</dd><dt>바꾼 점</dt><dd>${x.change}</dd><dt>분량</dt><dd>${x.pages}쪽</dd></dl></div>
  <button data-pick="${side}" aria-pressed="${on}">${on ? `제출물 ${side} 선택함` : `제출물 ${side} 선택`}</button></article>`;
}
function doneLine() {
  const v = s.mine.at(-1); if (!v) return '';
  const what = { ok: `기준에 닿음 (${[...new Set(v.parts.map(p => criteria[p.crit]))].join(', ')})`, out: '기준 밖으로 표시되어 운영자가 확인합니다', hold: '판단 보류로 표시되어 운영자가 확인합니다', none: '이유 없음' }[v.cls];
  return `<div class="done"><p><b>표가 반영됐어요.</b> ${v.text ? q(v.text) + ' ' : ''}판정: ${what}</p></div>`;
}
function viewVote() {
  const n = s.mine.length;
  if (n >= tour.length) return `${doneLine()}<h2>${tour.length}번의 비교를 마쳤습니다</h2><p>쓴 이유가 운영자 화면과 피드백 카드에 어떻게 나타나는지 볼 수 있습니다.</p><div class="row"><button class="pri" data-go="check">운영자 화면 보기</button><button data-go="feedback">피드백 카드 보기</button></div>`;
  const [a, b] = tour[n], t = s.draft;
  const why = !t?.pick ? '<div class="empty">먼저 A 또는 B를 골라 주세요. 키보드 ← → 로도 고를 수 있습니다.</div>' : `<form class="why" id="why">
    <label for="reason">${t.pick}를 고른 이유를 한 줄로 알려 주세요</label><p class="sub">익명으로 두 제출물의 작성자에게 전달될 수 있어요.</p>
    ${t.ask ? `<div class="ask"><p><span class="tag ai">되묻기</span> ${t.ask}</p><p class="sub">관련 항목을 고르고 아래 이유를 고쳐 써 주세요. 그대로 결정해도 됩니다.</p><div class="row">${Object.entries(criteria).map(([k, c]) => `<button type="button" data-chip="${k}" aria-pressed="${t.chip === k}">${c}</button>`).join('')}</div></div>` : ''}
    <input type="text" id="reason" maxlength="100" autocomplete="off" value="${esc(t.text || '')}" placeholder="예: 첫 화면에서 할 일이 바로 보여서">
    <div class="row end" style="margin-top:12px"><button type="button" data-skip>이유 없이 결정</button><button class="pri" id="send" ${t.text?.trim() ? '' : 'disabled'}>${t.pick}로 결정</button></div></form>`;
  return `${doneLine()}<div class="head"><div><h2>어느 설계서가 더 나은가요?</h2><p class="sub" style="margin:0">가상 대회: 동네 도서관 이용 개선, UX/UI 설계 평가</p></div>
    <div><b>상호평가 ${n + 1} / ${tour.length}</b><div class="steps" aria-hidden="true">${tour.map((_, i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</div></div></div>
    <details><summary>평가 기준 보기</summary><p>${Object.values(criteria).join(' · ')}</p></details>
    <div class="pair">${work(a, 'A')}${work(b, 'B')}</div>${why}`;
}
function decide(text) {
  const [a, b] = tour[s.mine.length], t = s.draft, win = t.pick === 'A' ? a : b;
  const r = L.judge(text, { win, a, b, chip: t.chip, asked: !!t.ask });
  if (r.ask) { s.draft = { ...t, text, ask: r.ask }; draw('#reason'); say(r.ask); return; }
  s.mine.push(L.checkQuotes({ id: 'm' + (s.mine.length + 1), voter: 'me', win, lose: win === a ? b : a, text: text.trim(), cls: r.cls, parts: r.parts, mark: r.mark, rude: r.rude }));
  s.draft = null; draw(); scrollTo(0, 0); say('표가 반영됐어요.');
}

// ---------- 2. 투표 점검 ----------
const underline = v => { if (!v.text) return '(이유 없음)'; const i = v.mark ? v.text.indexOf(v.mark) : -1; return i < 0 ? q(v.text) : `“${esc(v.text.slice(0, i))}<mark>${esc(v.mark)}</mark>${esc(v.text.slice(i + v.mark.length))}”`; };
const rudeList = list => list.filter(v => v.rude && v.cls === 'ok');
function voteRow(v, e) {
  const act = s.act[v.id], fixed = s.cls[v.id], big = e.big.has(v.id);
  const effect = big ? '<span class="tag big">순위 영향 큼</span><small>낮은 점수가 승리</small>' : '<span class="tag">순위 영향 보통</span>';
  const sel = v.text ? `<select data-cls="${v.id}" aria-label="분류 고치기"><option value="">분류 고치기</option>${[['out', '기준 밖'], ['hold', '판단 보류'], ...Object.entries(criteria).map(([k, c]) => [k, '기준에 닿음: ' + c])].map(([k, c]) => `<option value="${k}" ${fixed === k ? 'selected' : ''}>${c}</option>`).join('')}</select>` : '';
  const did = act ? DID[act] : fixed && v.cls === 'ok' ? '기준에 닿는 이유로 고쳤습니다. 피드백 후보에 들어갑니다.' : '';
  return `<div class="vote ${did ? 'did' : ''}" id="row-${v.id}"><div>${effect}</div><div><p class="txt">${underline(v)}</p><div class="row"><span class="tag ${v.cls}">${CLS[v.cls]}</span>${v.voter === 'me' ? '<span class="me">방금 내가 쓴 표</span>' : ''}${did ? '' : sel}</div>${did ? `<small>${act ? `<b>${ACT[act]}</b> ` : ''}${did}</small>` : ''}</div>
  <div class="row">${did ? `<button data-undo="${v.id}">결정 취소</button>` : Object.entries(ACT).map(([k, t]) => `<button data-act="${k}:${v.id}">${t}</button>`).join('')}</div></div>`;
}
function viewCheck() {
  const list = all(), e = L.elo(list), raw = votes.concat(s.mine), n = { ok: 0, out: 0, hold: 0, none: 0 };
  list.forEach(v => n[v.cls]++);
  const todo = list.filter((v, i) => L.needsCheck(raw[i], e.big) || s.act[v.id] || s.cls[v.id]).sort((x, y) => e.big.has(y.id) - e.big.has(x.id) || (y.voter === 'me') - (x.voter === 'me') || e.gap[y.id] - e.gap[x.id]);
  const handled = v => s.act[v.id] || (s.cls[v.id] && v.cls === 'ok'), left = todo.filter(v => !handled(v)).length;
  const rude = rudeList(list), rudeLeft = rude.filter(v => !s.show[v.id]).length;
  return `<h2>${list.length}표 중 ${todo.length}표만 확인하면 됩니다</h2><p class="sub">순위 영향이 큰 표부터 보여줍니다. 공정하게 판단하도록 제출물 이름과 현재 순위는 가렸습니다.</p>
  <div class="stats"><div><b>${list.length}</b><span>전체</span></div>${Object.keys(CLS).map(k => `<div><b>${n[k]}</b><span>${CLS[k]}</span></div>`).join('')}</div>
  <section><h3>확인할 표 <span class="sub">처리 ${todo.length - left} · 남음 ${left}</span></h3>${todo.map(v => voteRow(v, e)).join('')}</section>
  <section><h3>공개 전에 확인할 이유 <span class="sub">남음 ${rudeLeft}</span></h3><p class="sub">공격적인 표현이 있는 이유입니다. 비공개로 두면 피드백 카드에 나오지 않습니다.</p>
  ${rude.map(v => `<div class="vote"><div><span class="tag big">공격적 표현</span></div><p class="txt">${q(v.text)}</p><div class="row"><button data-show="no:${v.id}" aria-pressed="${s.show[v.id] === 'no'}">비공개</button><button data-show="yes:${v.id}" aria-pressed="${s.show[v.id] === 'yes'}">공개</button></div></div>`).join('')}
  <div class="pub">${s.open ? '<p><b>피드백 카드를 공개했습니다.</b> 참가자가 자기 카드를 볼 수 있습니다.</p><button class="pri" data-go="feedback">피드백 카드 보기</button>' : `<p>${rudeLeft ? `위의 이유 ${rudeLeft}건을 정하면 카드를 공개할 수 있습니다.` : '이제 참가자에게 카드를 공개할 수 있습니다.'}</p><button class="pri" data-open ${rudeLeft ? 'disabled' : ''}>피드백 카드 공개</button>`}</div></section>`;
}

// ---------- 3. 피드백 카드 ----------
function opinion(g, i) {
  const full = seen[g.key], quotes = full ? g.quotes : g.quotes.slice(0, 2), id = s.d + '|' + g.key;
  return `<div class="op ${i ? '' : 'first'}"><h4>${esc(g.title)}</h4><div class="row"><span class="tag">${criteria[g.crit]}</span><span class="num">${g.who}명</span>${g.grouped ? '' : '<span class="sub">개별 의견</span>'}</div>
  ${g.grouped ? quotes.map(x => `<blockquote>${q(x.text)}${x.me ? ' <span class="me">방금 내가 쓴 이유</span>' : ''}</blockquote>`).join('') : g.quotes.some(x => x.me) ? '<span class="me">방금 내가 쓴 이유</span>' : ''}
  <div class="row">${g.grouped && g.quotes.length > 2 ? `<button data-more="${g.key}" aria-expanded="${!!full}">${full ? '원문 접기' : `원문 ${g.quotes.length}개 보기`}</button>` : ''}${g.key.startsWith('bad') ? `<button data-fix="${esc(id)}" data-title="${esc(g.title)}" class="${id in s.fix ? '' : 'pri'}" ${id in s.fix ? 'disabled' : ''}>${id in s.fix ? '고칠 점에 넣음' : '고칠 점에 넣기'}</button>` : ''}</div></div>`;
}
function viewFeedback() {
  const list = all(), pick = `<div class="pickd"><label for="mine" class="sub">내 제출물 (체험용으로 바꿔 볼 수 있습니다)</label><select id="mine">${Object.entries(designs).map(([d, x]) => `<option value="${d}" ${+d === s.d ? 'selected' : ''}>${x.name}</option>`).join('')}</select></div>`;
  if (!s.open) return `<h2>내 제출물 피드백</h2>${pick}<div class="wait"><h3>운영자가 확인하고 있어요</h3><p>공격적인 표현을 확인한 뒤 카드가 공개됩니다. 지금은 운영자 역할로 직접 확인하거나, 바로 카드로 넘어갈 수 있습니다.</p><div class="row"><button class="pri" data-go="check">운영자 화면에서 확인하기</button><button data-fast>공격적 표현은 비공개로 하고 카드 보기</button></div></div>`;
  const c = L.card(list.filter(v => !v.rude || s.show[v.id] === 'yes'), s.d), e = L.elo(list), x = designs[s.d], total = list.filter(v => v.win === s.d || v.lose === s.d).length;
  const top = `<div class="head"><div><h2>${x.name}: 내 제출물 피드백</h2><p class="sub" style="margin:0">ELO ${Math.round(e.score[s.d])}점 · 비교 ${total}회 · 내 제출물을 말한 이유 ${c.reasons}건 · 익명</p></div>${pick}</div>`;
  if (c.hidden) return top + '<div class="wait"><h3>아직 보여드릴 만큼 의견이 모이지 않았어요</h3><p>이유가 3건보다 적으면 누가 썼는지 짐작할 수 있어 원문을 숨깁니다.</p></div>';
  const fix = Object.entries(s.fix).filter(([k]) => k.startsWith(s.d + '|'));
  return `${top}<div class="cols"><section><h3>아쉬운 점</h3>${c.bad.map(opinion).join('') || '<p class="sub">아쉬운 점으로 나온 이유가 없습니다.</p>'}</section>
  <div><section class="fix"><h3>내 고칠 점 ${fix.length}개</h3>${fix.length ? `<ol>${fix.map(([k, f], i) => `<li><label for="fix-${i}">${esc(f.title)}</label><input type="text" id="fix-${i}" data-memo="${esc(k)}" maxlength="120" value="${esc(f.memo)}" placeholder="어떻게 고칠지 적어 주세요"><button class="link" data-drop="${esc(k)}">목록에서 빼기</button></li>`).join('')}</ol>` : '<p style="margin:0">아쉬운 점에서 ‘고칠 점에 넣기’를 누르면 여기에 모입니다.</p>'}</section>
  <section style="margin-top:28px"><h3>잘한 점</h3>${c.good.map(opinion).join('') || '<p class="sub">잘한 점으로 나온 이유가 없습니다.</p>'}</section>
  ${c.rival.length ? `<section style="margin-top:28px"><details><summary>상대를 고른 이유 ${c.rival.length}건</summary><p class="sub">내 제출물이 선택되지 않은 비교에서 상대의 좋은 점으로 적힌 내용입니다.</p>${c.rival.map(t => `<blockquote>${q(t)}</blockquote>`).join('')}</details></section>` : ''}</div></div>`;
}

// ---------- 화면 바꾸기와 조작 ----------
const VIEWS = { vote: viewVote, check: viewCheck, feedback: viewFeedback };
const here = () => VIEWS[location.hash.slice(1)] ? location.hash.slice(1) : 'vote';
const resetBtn = document.getElementById('reset');
function draw(focus) {
  const v = here(); save();
  app.innerHTML = VIEWS[v]();
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + v ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  resetBtn.textContent = wipe ? '정말 지울까요? 한 번 더 누르기' : '처음부터 다시';
  if (focus) { const el = app.querySelector(focus); el?.focus({ preventScroll: focus !== '#reason' }); if (el?.type === 'text') el.setSelectionRange(el.value.length, el.value.length); }
}
const go = v => { if (here() === v) draw(); else location.hash = v; };
const choose = side => { s.draft = { ...s.draft, pick: side, ask: '', chip: '' }; draw('#reason'); };
const publish = () => { s.open = true; };

addEventListener('hashchange', () => { wipe = false; draw(); scrollTo(0, 0); app.focus({ preventScroll: true }); });
resetBtn.onclick = () => { if (wipe) { s = fresh(); seen = {}; wipe = false; go('vote'); draw(); say('처음 상태로 돌렸습니다.'); } else { wipe = true; draw(); } };
app.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const x = b.dataset; wipe = false;
  if (x.pick) choose(x.pick);
  else if (x.chip) { s.draft.chip = s.draft.chip === x.chip ? '' : x.chip; draw(`[data-chip=${x.chip}]`); }
  else if ('skip' in x) decide('');
  else if (x.go) go(x.go);
  else if (x.act) { const [k, id] = x.act.split(':'); s.act[id] = k; draw(`[data-undo=${id}]`); say(DID[k]); }
  else if (x.undo) { delete s.act[x.undo]; delete s.cls[x.undo]; draw(`#row-${x.undo} button`); say('결정을 취소했습니다.'); }
  else if (x.show) { const [k, id] = x.show.split(':'); s.show[id] = k; draw(`[data-show="${x.show}"]`); }
  else if ('open' in x) { publish(); draw('[data-go=feedback]'); say('피드백 카드를 공개했습니다.'); }
  else if ('fast' in x) { rudeList(all()).forEach(v => { s.show[v.id] ||= 'no'; }); publish(); draw(); }
  else if (x.more) { seen[x.more] = !seen[x.more]; draw(`[data-more="${x.more}"]`); }
  else if (x.fix) { s.fix[x.fix] = { title: x.title, memo: '' }; draw(`[data-memo="${CSS.escape(x.fix)}"]`); }
  else if (x.drop) { delete s.fix[x.drop]; draw(); }
});
app.addEventListener('submit', e => { e.preventDefault(); const t = document.getElementById('reason').value; if (t.trim()) decide(t); });
app.addEventListener('input', e => {
  if (e.target.id === 'reason') { s.draft.text = e.target.value; document.getElementById('send').disabled = !e.target.value.trim(); save(); }
  if (e.target.dataset.memo) { s.fix[e.target.dataset.memo].memo = e.target.value; save(); }
});
app.addEventListener('change', e => {
  if (e.target.id === 'mine') { s.d = +e.target.value; seen = {}; draw('#mine'); }
  if (e.target.dataset.cls) { const id = e.target.dataset.cls; if (e.target.value) s.cls[id] = e.target.value; else delete s.cls[id]; draw(`#row-${id} button`); say('분류를 고쳤습니다.'); }
});
addEventListener('keydown', e => {
  if (here() !== 'vote' || s.mine.length >= tour.length || /INPUT|SELECT/.test(e.target.tagName) || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === 'ArrowLeft') choose('A'); if (e.key === 'ArrowRight') choose('B');
});
window.claude?.hot?.ready ? window.claude.hot.ready(d => { accept(d); draw(); }) : draw();
}
