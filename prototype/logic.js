// 화면과 상관없는 규칙만 모은 파일입니다. test.mjs가 이 파일을 시험합니다.
globalThis.LOGIC = (() => {
  const { criteria, designs } = DATA;

  // ---- 새로 쓴 이유 판정 (간단한 규칙) ----
  // 3차 프로토타입에서 이 judge 함수를 Claude API 호출로 바꿉니다. 돌려주는 칸은 그대로 둡니다.
  const TARGET = [
    ['state', /오류|실패|완료|처리 중|안내|알림|상태|연체|취소|없을 때/],
    ['why', /바꾼|바꿨|달라진|고친|고쳤|근거|의도|개선|까닭|이유/],
    ['task', /문제|과제|불편|목적|목표|기능|꾸미|주제/],
    ['ui', /글자|글씨|색|간격|배치|대비|아이콘|정렬|카드|여백|크기/],
    ['ux', /첫 화면|처음 화면|버튼|메뉴|단계|흐름|동선|순서|시작|할 일|지도|검색|이동/],
  ];
  const OUTSIDE = /쪽수|페이지|분량|정성|노력|열심히|표지|이름|팀|글이 길/;
  const NEG = /헷갈|어렵|어려|힘들|복잡|많아서|모르겠|없어서|없고|없어요|안 보|안 읽|작아|작고|연해|길어|답답|불편했|아쉬|부족|빽빽|빠져|별로|어지러|망설|한심|쓰레기/;
  const POS = /바로|쉽|쉬워|쉬웠|분명|편했|편하|편해|잘 보|잘 읽|잘 이어|이어져|이어지|통일|일관|같아서|구분|명확|짧|빠르|빨라|한눈|하나라|풀|있어서|있어요|있고|보여|보이|알 수|알겠|적혀|나와|집중|줄여|줄었/;
  const RUDE = /쓰레기|한심|멍청|바보|형편없|성의 없|최악/;

  const split = t => t.split(/(?<=[.!?])\s+|,\s+(?=[AB](?:는|은|가|의)|상대)|(?<=는데|지만)\s+/).map(s => s.trim()).filter(Boolean);
  const strip = s => s.replace(/^(?:[AB]는|[AB]은|[AB]가|상대는|다른 쪽은|이쪽은)\s+/, '').replace(/[.!?]+$/, '');

  function judge(text, { win, a, b, chip = '', asked = false }) {
    text = text.trim();
    const base = { cls: 'none', parts: [], mark: '', ask: '', rude: RUDE.test(text) };
    if (!text) return base;
    const lose = win === a ? b : a, parts = [];
    let target = false, cause = false;
    for (const s of split(text)) {
      const crit = (TARGET.find(([, re]) => re.test(s)) || [])[0] || chip;
      const neg = NEG.test(s), why = neg || POS.test(s);
      if (TARGET.some(([, re]) => re.test(s))) target = true;
      if (why) cause = true;
      if (!crit || !why) continue;
      const m = s.match(/^([AB])(?:는|은|가|의)/), d = m ? (m[1] === 'A' ? a : b) : /^(상대|다른 쪽)/.test(s) ? lose : neg ? lose : win;
      const side = neg ? '-' : '+', known = designs[d][neg ? 'bad' : 'good'];
      parts.push({ d, side, crit, quote: strip(s), topic: known[0] === crit && known[2].test(s) });
    }
    if (!parts.length && OUTSIDE.test(text)) return { ...base, cls: 'out', mark: text.match(OUTSIDE)[0] };
    if (parts.length) return { ...base, cls: 'ok', parts };
    if (asked) return { ...base, cls: 'hold', mark: text };
    const ask = target ? '그 부분이 왜 좋았거나 아쉬웠나요?' : cause ? '어느 부분을 보고 그렇게 느꼈나요?' : '어느 부분이 왜 좋았나요?';
    return { ...base, cls: 'hold', mark: text, ask };
  }

  // 인용문이 원문과 글자까지 같을 때만 남깁니다.
  const checkQuotes = v => ({ ...v, parts: v.parts.filter(p => p.quote && v.text.includes(p.quote)) });

  // ---- ELO: 모두 1500점에서 시작, K=32 ----
  function elo(votes) {
    const score = Object.fromEntries(Object.keys(designs).map(d => [d, 1500])), gap = {};
    for (const v of votes) {
      const w = score[v.win], l = score[v.lose], delta = 32 * (1 - 1 / (1 + 10 ** ((l - w) / 400)));
      gap[v.id] = l - w; // 0보다 크면 점수가 낮은 쪽이 이긴 표
      score[v.win] += delta; score[v.lose] -= delta;
    }
    const up = Object.entries(gap).filter(([, g]) => g > 0).sort((x, y) => y[1] - x[1]);
    return { score, gap, big: new Set(up.slice(0, Math.ceil(up.length * .2)).map(([id]) => id)) };
  }

  // 운영자가 고친 분류를 반영합니다. value: 'out', 'hold', 또는 평가 항목 키
  function applyFix(v, value) {
    if (!value) return v;
    if (criteria[value]) return { ...v, cls: 'ok', mark: '', parts: [{ d: v.win, side: '+', crit: value, quote: v.text, topic: false }] };
    return { ...v, cls: value, parts: [], mark: v.mark || v.text };
  }

  const needsCheck = (v, big) => v.cls === 'out' || v.cls === 'hold' || (v.cls === 'none' && big.has(v.id));

  // 참가자 한 명의 피드백 카드
  function card(votes, d) {
    const seen = votes.filter(v => v.win === d || v.lose === d), usable = seen.filter(v => v.cls === 'ok');
    const mine = usable.filter(v => v.parts.some(p => p.d === d)), out = { compared: seen.length, reasons: mine.length, hidden: mine.length < 3, bad: [], good: [], rival: [] };
    if (out.hidden) return out;
    for (const side of ['-', '+']) {
      const groups = {}, name = side === '-' ? 'bad' : 'good';
      for (const v of mine) for (const p of v.parts) {
        if (p.d !== d || p.side !== side) continue;
        const key = p.topic ? 'topic' : v.id + p.quote;
        (groups[key] ||= { key: name + ':' + key, crit: p.crit, title: p.topic ? designs[d][name][1] : p.quote, grouped: p.topic, quotes: [], who: new Set() });
        groups[key].quotes.push({ text: p.quote, me: v.voter === 'me' });
        groups[key].who.add(v.voter);
      }
      out[name] = Object.values(groups).map(g => ({ ...g, who: g.who.size, grouped: g.grouped && g.quotes.length > 1 })).sort((x, y) => y.who - x.who);
    }
    out.rival = usable.filter(v => v.lose === d).flatMap(v => v.parts.filter(p => p.d === v.win && p.side === '+').map(p => p.quote));
    return out;
  }
  return { judge, checkQuotes, elo, applyFix, needsCheck, card };
})();
