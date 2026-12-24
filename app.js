(function () {
  'use strict';
  const { TOPICS, build, check } = window.Quiz;
  const KEY = 'eleven-plus-maths-v1';
  const AVATARS = ['🦊', '🐼', '🦁', '🐸', '🦉', '🐙', '🦄', '🐢', '🚀', '⚽'];
  const LEVELS = ['Warm-up', '11+ Standard', 'Challenge'];
  const app = document.getElementById('app');

  let store = load(), kid = null, quiz = null, ticker = null;

  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY));
      if (s && Array.isArray(s.kids)) return s;
    } catch (e) { /* unreadable or blocked storage: start fresh */ }
    return { kids: [] };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* private browsing: keep going */ }
  }

  const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const pretty = s => esc(s)
    .replace(/(\d+)\/(\d+)/g, '<span class="fr" role="img" aria-label="$1 over $2"><span>$1</span><span>$2</span></span>')
    .replace(/\n/g, '<br>');
  const topic = id => TOPICS.find(t => t.id === id);
  const pct = (a, b) => (b ? Math.round(100 * a / b) : 0);
  const mins = s => Math.floor(s / 60) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
  const day = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const show = html => { app.innerHTML = html; window.scrollTo(0, 0); };
  const figure = q => (q.svg ? `<div class="fig">${q.svg}</div>` : '');

  // Accuracy uses the latest 20 answers, so it reflects current ability.
  function accuracy(id) {
    const r = (kid.recent[id] || []);
    return r.length ? pct(r.filter(Boolean).length, r.length) : null;
  }
  function weakest() {
    return TOPICS.filter(t => (kid.recent[t.id] || []).length >= 5 && accuracy(t.id) < 85)
      .sort((a, b) => accuracy(a.id) - accuracy(b.id)).slice(0, 3);
  }

  // ---------- Screens ----------
  function home() {
    stopClock(); quiz = null; kid = null;
    show(`<h1>🧮 11+ Maths Practice</h1><p class="soft">Who is practising today?</p>
      <div class="grid">${store.kids.map(k => `<button class="kid" data-act="kid" data-v="${k.id}"><span class="icon">${esc(k.avatar)}</span><b>${esc(k.name)}</b><span class="soft">⭐ ${k.stars}</span></button>`).join('')}</div>
      <form class="card" data-form="add"><h2 style="margin-top:0">Add a child</h2>
        <div class="row"><input type="text" name="name" maxlength="20" placeholder="First name" aria-label="First name" required autocomplete="off">
        <select name="avatar" aria-label="Picture" style="min-height:46px;border-radius:11px;background:var(--card);border:2px solid var(--line)">${AVATARS.map(a => `<option>${a}</option>`).join('')}</select>
        <button class="primary">Add</button></div></form>`);
  }

  function dash() {
    stopClock(); quiz = null;
    const weak = weakest(), s = kid.settings;
    const seg = (act, vals, cur) => vals.map(([v, l]) => `<button data-act="${act}" data-v="${v}" class="${String(v) === String(cur) ? 'on' : ''}" aria-pressed="${String(v) === String(cur)}">${l}</button>`).join('');
    show(`<div class="row between"><h1>${esc(kid.avatar)} Hello, ${esc(kid.name)}!</h1><button class="link" data-act="home">Switch child</button></div>
      <p class="soft">⭐ ${kid.stars} stars · 🔥 ${streak()} day streak</p>
      <div class="card"><b>Level</b><div class="row" style="margin:8px 0 14px">${seg('level', LEVELS.map((l, i) => [i + 1, l]), s.level)}</div>
        <b>Answer by</b><div class="row" style="margin-top:8px">${seg('typed', [['', 'Multiple choice'], ['1', 'Typing the answer']], s.typed ? '1' : '')}</div></div>
      <h2>Timed tests</h2><p class="soft">Mixed questions. Answers are shown at the end.</p>
      <div class="grid">
        <button class="tile" data-act="mock" data-v="10"><b>⚡ Quick test</b><span class="soft">10 questions · 10 minutes</span></button>
        <button class="tile" data-act="mock" data-v="25"><b>📝 Half test</b><span class="soft">25 questions · 25 minutes</span></button>
        <button class="tile" data-act="mock" data-v="50"><b>🏆 Full mock</b><span class="soft">50 questions · 50 minutes</span></button>
      </div>
      <h2>Keep improving</h2><div class="grid">
        <button class="tile" data-act="mistakes" ${kid.mistakes.length ? '' : 'disabled'}><b>🔧 Fix my mistakes</b><span class="soft">${kid.mistakes.length ? kid.mistakes.length + ' to try again' : 'None waiting'}</span></button>
        <button class="tile" data-act="weak" ${weak.length ? '' : 'disabled'}><b>🎯 Practise weak spots</b><span class="soft">${weak.length ? weak.map(t => t.name).join(', ') : 'Unlocks as you answer more'}</span></button>
        <button class="tile" data-act="progress"><b>📈 Progress</b><span class="soft">Scores by topic and past tests</span></button>
      </div>
      <h2>Practise a topic</h2><p class="soft">10 questions, no timer, with help after each one.</p>
      <div class="grid">${TOPICS.map(t => { const a = accuracy(t.id); return `<button class="tile" data-act="topic" data-v="${t.id}"><span class="icon">${t.icon}</span><b>${t.name}</b><span class="soft">${a === null ? 'Not tried yet' : a + '% correct lately'}</span><div class="meter"><i style="width:${a || 0}%"></i></div></button>`; }).join('')}</div>`);
  }

  function streak() {
    const y = new Date(); y.setDate(y.getDate() - 1);
    return kid.lastDay === day() || kid.lastDay === day(y) ? kid.streak : 0;
  }

  function start(kind, title, qs, minutes) {
    quiz = { kind, title, qs, at: 0, given: qs.map(() => null), flags: qs.map(() => false), marked: qs.map(() => false), begun: Date.now(), timed: !!minutes, ends: minutes ? Date.now() + minutes * 60000 : 0 };
    if (minutes) ticker = setInterval(tick, 500);
    ask();
  }
  function stopClock() { clearInterval(ticker); ticker = null; }
  function tick() {
    const left = Math.max(0, (quiz.ends - Date.now()) / 1000), el = document.getElementById('timer');
    if (el) { el.textContent = mins(left); el.classList.toggle('low', left < 60); }
    if (left <= 0) { keepTyped(); finish(); }
  }

  function ask() {
    const i = quiz.at, q = quiz.qs[i], marked = quiz.marked[i], given = quiz.given[i], last = i === quiz.qs.length - 1;
    const typed = kid.settings.typed && !q.choiceOnly;
    const ok = marked && check(q, given);
    const answer = typed
      ? `<form class="typed" data-form="answer"><div class="row"><span>${esc(q.pre)}</span><input type="text" id="typed" aria-label="Your answer" autocomplete="off" value="${esc(given || '')}" ${marked ? 'disabled' : ''}><span>${esc(q.suf)}</span>${quiz.timed || marked ? '' : '<button class="primary">Check</button>'}</div>${q.hint ? `<p class="soft">${esc(q.hint)}</p>` : ''}</form>`
      : `<div class="options">${q.options.map((o, n) => `<button class="option ${marked ? (o === q.a ? 'right' : o === given ? 'wrong' : '') : o === given ? 'on' : ''}" data-act="choose" data-v="${n}" ${marked ? 'disabled' : ''}><span class="key">${'ABCDE'[n]}</span><span>${pretty(o)}</span></button>`).join('')}</div>`;
    show(`<div class="row between"><span class="soft">${esc(quiz.title)} · Question ${i + 1} of ${quiz.qs.length}</span>${quiz.timed ? `<span class="timer" id="timer">${mins(Math.max(0, (quiz.ends - Date.now()) / 1000))}</span>` : ''}<button class="link" data-act="quit">Stop</button></div>
      <div class="meter"><i style="width:${pct(i + (marked ? 1 : 0), quiz.qs.length)}%"></i></div>
      <div class="card"><div class="question">${pretty(q.q)}</div>${figure(q)}${answer}
      ${marked ? `<div class="feedback ${ok ? 'good' : 'bad'}" role="status"><b>${ok ? '✅ Correct! +1 ⭐' : '❌ Not quite. The answer is ' + pretty(q.a)}</b><p>${pretty(q.ex)}</p></div><button class="primary" id="next" data-act="next">${last ? 'See results' : 'Next question'}</button>` : ''}
      ${quiz.timed ? `<div class="row between"><button data-act="go" data-v="${i - 1}" ${i ? '' : 'disabled'}>← Back</button><button data-act="flag" class="${quiz.flags[i] ? 'on' : ''}">🚩 ${quiz.flags[i] ? 'Flagged' : 'Flag'}</button>${last ? '<button class="primary" data-act="submit">Finish test</button>' : `<button class="primary" data-act="go" data-v="${i + 1}">Next →</button>`}</div>` : ''}</div>
      ${quiz.timed ? `<div class="nav" aria-label="Questions">${quiz.qs.map((_, n) => `<button data-act="go" data-v="${n}" class="${quiz.given[n] ? 'done' : ''} ${n === i ? 'here' : ''} ${quiz.flags[n] ? 'flag' : ''}" aria-label="Question ${n + 1}${quiz.given[n] ? ', answered' : ''}${quiz.flags[n] ? ', flagged' : ''}">${n + 1}</button>`).join('')}</div>` : ''}`);
    const box = document.getElementById(marked ? 'next' : 'typed');
    if (box) box.focus();
  }

  function keepTyped() {
    const box = document.getElementById('typed');
    if (box && !quiz.marked[quiz.at]) quiz.given[quiz.at] = box.value.trim() || null;
  }

  // Updates stars, topic accuracy, streak and the mistakes list for one answer.
  function record(i) {
    const q = quiz.qs[i], ok = check(q, quiz.given[i]);
    quiz.marked[i] = true;
    const r = kid.recent[q.topic] = (kid.recent[q.topic] || []).concat(ok ? 1 : 0).slice(-20);
    const t = kid.totals[q.topic] = kid.totals[q.topic] || [0, 0];
    t[1]++;
    if (ok) { t[0]++; kid.stars++; }
    const same = m => m.q === q.q && m.svg === q.svg && m.a === q.a;
    kid.mistakes = kid.mistakes.filter(m => !same(m));
    if (!ok) kid.mistakes = kid.mistakes.concat(q).slice(-60);
    if (kid.lastDay !== day()) { kid.streak = streak() + 1; kid.lastDay = day(); }
    save();
    return r;
  }

  function finish() {
    stopClock();
    if (quiz.timed) quiz.qs.forEach((_, i) => { if (quiz.given[i]) record(i); });
    const score = quiz.qs.filter((q, i) => check(q, quiz.given[i])).length, total = quiz.qs.length;
    const end = quiz.timed ? Math.min(Date.now(), quiz.ends) : Date.now(), secs = Math.round((end - quiz.begun) / 1000);
    kid.tests = kid.tests.concat({ date: day(), title: quiz.title, timed: quiz.timed, level: quiz.level || kid.settings.level, score, total, secs }).slice(-200);
    save();
    const p = pct(score, total), by = {};
    quiz.qs.forEach((q, i) => { const b = by[q.topic] = by[q.topic] || [0, 0]; b[1]++; if (check(q, quiz.given[i])) b[0]++; });
    show(`<h1>${p >= 80 ? '🎉 Brilliant work!' : p >= 50 ? '👏 Good effort!' : '💪 Keep going!'}</h1>
      <div class="card"><div class="score">${score} / ${total}</div><p>${p}% · ${mins(secs)} taken</p>
      <div class="row" style="margin-top:12px"><button class="primary" data-act="dash">Done</button>${kid.mistakes.length ? '<button data-act="mistakes">🔧 Fix my mistakes</button>' : ''}</div></div>
      ${Object.keys(by).length > 1 ? `<h2>By topic</h2><div class="card scroll"><table>${Object.keys(by).map(id => `<tr><td>${topic(id).icon} ${topic(id).name}</td><td>${by[id][0]} / ${by[id][1]}</td></tr>`).join('')}</table></div>` : ''}
      <h2>Your answers</h2>${quiz.qs.map((q, i) => { const ok = check(q, quiz.given[i]); return `<div class="card"><p class="${ok ? 'good-t' : 'bad-t'}">${ok ? '✅' : '❌'} Question ${i + 1}</p><p><b>${pretty(q.q)}</b></p>${figure(q)}<p>Your answer: ${quiz.given[i] ? pretty(quiz.given[i]) : '<i>left blank</i>'}</p>${ok ? '' : `<p>Correct answer: <b>${pretty(q.a)}</b></p><p class="soft">${pretty(q.ex)}</p>`}</div>`; }).join('')}`);
    quiz = null;
  }

  function progress() {
    const tests = kid.tests.slice().reverse();
    show(`<div class="row between"><h1>📈 ${esc(kid.name)}'s progress</h1><button data-act="dash">Back</button></div>
      <h2>Topics</h2><div class="card scroll"><table><tr><th>Topic</th><th>Lately</th><th>All time</th></tr>
      ${TOPICS.map(t => { const a = accuracy(t.id), n = kid.totals[t.id] || [0, 0]; return `<tr><td>${t.icon} ${t.name}</td><td>${a === null ? '–' : a + '%'}</td><td>${n[0]} / ${n[1]}</td></tr>`; }).join('')}</table><p class="soft">"Lately" is the last 20 answers in each topic.</p></div>
      <h2>Tests and practice</h2><div class="card scroll">${tests.length ? `<table><tr><th>Date</th><th>What</th><th>Level</th><th>Score</th><th>Time</th></tr>${tests.slice(0, 40).map(t => `<tr><td>${esc(t.date.split('-').reverse().join('/'))}</td><td>${t.timed ? '⏱️ ' : ''}${esc(t.title)}</td><td>${LEVELS[t.level - 1] || 'Mixed'}</td><td>${t.score}/${t.total} (${pct(t.score, t.total)}%)</td><td>${mins(t.secs)}</td></tr>`).join('')}</table>` : '<p>Nothing yet. Try a quick test!</p>'}</div>
      <button class="link" data-act="remove">Remove ${esc(kid.name)} and all their results</button>`);
  }

  // ---------- Actions ----------
  const actions = {
    home, dash, progress,
    kid(v) { kid = store.kids.find(k => k.id === v); dash(); },
    level(v) { kid.settings.level = +v; save(); dash(); },
    typed(v) { kid.settings.typed = !!v; save(); dash(); },
    topic(v) { start('topic', topic(v).name, build([v], kid.settings.level, 10)); },
    weak() { start('weak', 'Weak spots', build(weakest().map(t => t.id), kid.settings.level, 10)); },
    mistakes() { start('mistakes', 'Fix my mistakes', kid.mistakes.slice(0, 10)); quiz.level = 'mixed'; },
    mock(v) { start('mock', { 10: 'Quick test', 25: 'Half test', 50: 'Full mock' }[v], build(TOPICS.map(t => t.id), kid.settings.level, +v), +v); },
    choose(v) {
      const i = quiz.at;
      if (quiz.marked[i]) return;
      quiz.given[i] = quiz.qs[i].options[+v];
      if (!quiz.timed) record(i);
      ask();
    },
    next() { if (quiz.at === quiz.qs.length - 1) finish(); else { quiz.at++; ask(); } },
    go(v) { keepTyped(); if (quiz.qs[+v]) { quiz.at = +v; ask(); } },
    flag() { keepTyped(); quiz.flags[quiz.at] = !quiz.flags[quiz.at]; ask(); },
    submit() {
      keepTyped();
      const left = quiz.given.filter(g => !g).length;
      if (!left || confirm(`${left} question${left > 1 ? 's are' : ' is'} still blank. Finish anyway?`)) { if (quiz) finish(); }
    },
    quit() { if (confirm('Stop now? This score will not be saved.')) dash(); },
    remove() {
      if (!confirm(`Remove ${kid.name} and all their results? This cannot be undone.`)) return;
      store.kids = store.kids.filter(k => k !== kid); save(); home();
    }
  };

  app.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (b && !b.disabled) actions[b.dataset.act](b.dataset.v);
  });
  app.addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target;
    if (f.dataset.form === 'add') {
      const name = f.elements.name.value.trim();
      if (!name) return;
      store.kids.push({ id: 'k' + Date.now(), name, avatar: f.elements.avatar.value, settings: { level: 2, typed: false }, stars: 0, streak: 0, lastDay: '', recent: {}, totals: {}, tests: [], mistakes: [] });
      save(); home();
    } else if (quiz) {
      keepTyped();
      if (quiz.timed) { if (quiz.at < quiz.qs.length - 1) actions.go(quiz.at + 1); } else if (quiz.given[quiz.at]) { record(quiz.at); ask(); }
    }
  });
  document.addEventListener('keydown', e => {
    if (!quiz || e.ctrlKey || e.metaKey || e.altKey || e.target.tagName === 'INPUT') return;
    const n = 'abcde'.indexOf(e.key.toLowerCase()), opt = app.querySelector(`[data-act=choose][data-v="${n}"]`);
    if (n >= 0 && opt && !opt.disabled) opt.click();
  });
  window.addEventListener('beforeunload', e => { if (quiz) e.preventDefault(); });

  // Offline support works on a website only, not when opened as a local file.
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  }

  home();
})();
