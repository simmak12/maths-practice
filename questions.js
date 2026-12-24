// Question engine: every topic has generators that build a fresh question.
// L is the level: 1 = Warm-up, 2 = 11+ Standard, 3 = Challenge.
(function (root) {
  'use strict';

  const int = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = arr => arr[int(0, arr.length - 1)];
  const lv = (L, a, b, c) => [a, b, c][L - 1];
  const clean = v => Math.round(v * 1e6) / 1e6;
  const gcd = (a, b) => (b ? gcd(b, a % b) : a);
  const lcm = (a, b) => (a * b) / gcd(a, b);
  // Random numerator that leaves n/d already in its simplest form.
  const top = d => { let n; do { n = int(1, d - 1); } while (gcd(n, d) > 1); return n; };
  const pad = n => String(n).padStart(2, '0');
  const clock = m => pad(Math.floor(m / 60) % 24) + ':' + pad(m % 60);
  const NAMES = ['Amira', 'Ben', 'Chloe', 'Dev', 'Ella', 'Finn', 'Grace', 'Hugo', 'Isla', 'Jay', 'Leo', 'Maya', 'Noah', 'Priya', 'Zara'];
  const names = n => shuffle(NAMES).slice(0, n);

  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = int(0, i);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function fmt(v, dp) {
    v = clean(v);
    const s = Math.abs(v).toLocaleString('en-GB', dp === undefined
      ? { maximumFractionDigits: 6 }
      : { minimumFractionDigits: dp, maximumFractionDigits: dp });
    return (v < 0 ? '−' : '') + s;
  }
  const gbp = v => '£' + (Number.isInteger(clean(v)) ? fmt(v) : fmt(v, 2));
  const frac = (n, d) => {
    const g = gcd(n, d); n /= g; d /= g;
    if (d === 1) return String(n);
    return n > d ? Math.floor(n / d) + ' ' + (n % d) + '/' + d : n + '/' + d;
  };

  // Numeric answer. wrongs are likely slips; near misses fill any gaps.
  // Options: pre/suf (units), dp (fixed decimals), neg (allow negatives), svg.
  function num(q, v, wrongs, ex, o = {}) {
    v = clean(v);
    const money = o.pre === '£';
    const show = x => (o.pre || '') + (money ? gbp(x).slice(1) : fmt(x, o.dp)) + (o.suf || '');
    const a = show(v);
    const seen = new Set([a]);
    const out = [];
    const add = w => {
      w = clean(w);
      if (!isFinite(w) || (!o.neg && w <= 0)) return;
      if (clean(w * (money ? 100 : 1000)) % 1 !== 0) return;
      if (o.whole !== false && v % 1 === 0 && w % 1 !== 0) return;
      const s = show(w);
      if (!seen.has(s) && out.length < 4) { seen.add(s); out.push(s); }
    };
    wrongs.forEach(add);
    const places = (String(Math.abs(v)).split('.')[1] || '').length;
    const unit = Math.pow(10, -places) * (places === 0 && v >= 200 && v % 10 === 0 ? 10 : 1);
    shuffle([1, -1, 2, -2, 10, -10]).concat([3, 4, 5, 6, 7]).forEach(k => add(v + k * unit));
    return { q, a, options: shuffle([a, ...out]), ex, svg: o.svg || '', pre: o.pre || '', suf: o.suf || '' };
  }

  // Text answer. wrongs must contain at least four distinct alternatives.
  function txt(q, a, wrongs, ex, o = {}) {
    const out = [...new Set(wrongs)].filter(w => w !== a).slice(0, 4);
    return { q, a, options: shuffle([a, ...out]), ex, svg: o.svg || '', pre: '', suf: '', choiceOnly: !!o.choiceOnly, exact: !!o.exact, hint: o.hint || '' };
  }
  const fracQ = (q, n, d, wrongs, ex, o = {}) => {
    const near = [[n + 1, d], [n, d + 1], [n + 1, d + 1], [n + 2, d], [n, d + 2], [n + 3, d]];
    return txt(q, frac(n, d), wrongs.concat(near).filter(w => w[0] > 0 && w[1] > 0).map(w => frac(w[0], w[1])), ex, { hint: 'Type a fraction like 3/4 or 1 3/4', ...o });
  };

  // ---------- Diagrams ----------
  const svg = (w, h, body, label) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${label}" style="max-width:${w * 1.4}px">${body}</svg>`;
  const T = (x, y, s, c = '') => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" class="${c}">${s}</text>`;
  const poly = pts => `<polygon class="shape" points="${pts.map(p => p.map(n => n.toFixed(1)).join(',')).join(' ')}"/>`;
  const line = (a, b, c = 'ln') => `<line class="${c}" x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}"/>`;

  function triangleSvg(A, B, labels) {
    const cot = d => 1 / Math.tan(d * Math.PI / 180);
    const sum = cot(A) + cot(B);
    const w = Math.min(230, 160 * sum), h = w / sum;
    const x0 = (270 - w) / 2;
    const P = [[x0, h + 15], [x0 + w, h + 15], [x0 + h * cot(A), 15]];
    const c = [(P[0][0] + P[1][0] + P[2][0]) / 3, (P[0][1] + P[1][1] + P[2][1]) / 3];
    const body = poly(P) + P.map((p, i) => T(p[0] + (c[0] - p[0]) * 0.4, p[1] + (c[1] - p[1]) * 0.4 + 5, labels[i])).join('');
    return svg(270, h + 30, body, 'Triangle with angles ' + labels.join(', '));
  }

  function raysSvg(angles, labels) {
    const O = [150, 140], pt = (d, r) => [O[0] + r * Math.cos(d * Math.PI / 180), O[1] - r * Math.sin(d * Math.PI / 180)];
    let body = line([15, 140], [285, 140]), at = 0;
    angles.forEach((a, i) => {
      const m = pt(at + a / 2, 72);
      body += T(m[0], m[1] + 5, labels[i]);
      at += a;
      if (i < angles.length - 1) body += line(O, pt(at, 125).map(n => +n.toFixed(1)));
    });
    return svg(300, 155, body, 'Angles on a straight line: ' + labels.join(', '));
  }

  function rectSvg(w, h, lw, lh, extra = '') {
    const s = Math.min(200 / w, 120 / h), W = Math.max(w * s, 45), H = Math.max(h * s, 35);
    return svg(290, H + 45, `<rect class="shape" x="20" y="10" width="${W}" height="${H}"/>` + extra + T(20 + W / 2, H + 32, lw) + T(20 + W + 32, 15 + H / 2, lh), `Rectangle ${lw} by ${lh}`);
  }

  function barSvg(labels, vals, step) {
    const top = Math.ceil(Math.max(...vals) / step) * step, H = 150, y = v => 165 - (v / top) * H;
    let body = '';
    for (let v = 0; v <= top; v += step) body += line([40, y(v)], [310, y(v)], 'grid') + T(22, y(v) + 5, v, 'sm');
    labels.forEach((l, i) => {
      const x = 52 + i * 52;
      body += `<rect class="bar" x="${x}" y="${y(vals[i])}" width="34" height="${165 - y(vals[i])}"/>` + T(x + 17, 183, l, 'sm');
    });
    return svg(320, 192, body, 'Bar chart: ' + labels.map((l, i) => l + ' ' + vals[i]).join(', '));
  }

  function pieSvg(degs, labels) {
    let at = -90, body = '';
    degs.forEach((d, i) => {
      const p = (a, r) => [110 + r * Math.cos(a * Math.PI / 180), 100 + r * Math.sin(a * Math.PI / 180)].map(n => n.toFixed(1));
      body += `<path class="slice s${i}" d="M110 100 L${p(at, 90)} A90 90 0 ${d > 180 ? 1 : 0} 1 ${p(at + d, 90)} Z"/>`;
      const m = p(at + d / 2, 55);
      body += T(+m[0], +m[1], labels[i], 'sm') + T(+m[0], +m[1] + 15, d + '°', 'sm');
      at += d;
    });
    return svg(220, 200, body, 'Pie chart: ' + labels.map((l, i) => l + ' ' + degs[i] + ' degrees').join(', '));
  }

  function gridSvg(points) {
    const X = v => 110 + v * 17, Y = v => 110 - v * 17;
    let body = '';
    for (let i = -6; i <= 6; i++) body += line([X(i), Y(-6)], [X(i), Y(6)], i ? 'grid' : 'ln') + line([X(-6), Y(i)], [X(6), Y(i)], i ? 'grid' : 'ln');
    [-6, -4, -2, 2, 4, 6].forEach(i => { body += T(X(i), Y(0) + 13, i, 'xs') + T(X(0) - 9, Y(i) + 4, i, 'xs'); });
    points.forEach(([x, y, l]) => { body += `<circle class="dot" cx="${X(x)}" cy="${Y(y)}" r="4"/>` + T(X(x) + 11, Y(y) - 6, l); });
    return svg(220, 220, body, 'Coordinate grid with points plotted');
  }

  // ---------- Topics ----------
  const TOPICS = [
    { id: 'arith', name: 'Four operations', icon: '➗', gens: [
      L => { const a = int(...lv(L, [120, 900], [1200, 9000], [12000, 90000])), b = int(...lv(L, [110, 900], [1100, 9000], [11000, 90000])); return num(`${fmt(a)} + ${fmt(b)} = ?`, a + b, [a + b - 10, a + b + 100, a + b - 100], `Line up the columns and add from the right, carrying when a column makes 10 or more.\n${fmt(a)} + ${fmt(b)} = ${fmt(a + b)}`); },
      L => { const b = int(...lv(L, [110, 450], [1100, 4500], [11000, 45000])), d = int(...lv(L, [110, 500], [1100, 5000], [11000, 50000])), a = b + d; return num(`${fmt(a)} − ${fmt(b)} = ?`, d, [d + 10, d - 10, d + 100], `Line up the columns and subtract from the right, exchanging when needed.\nCheck by adding: ${fmt(d)} + ${fmt(b)} = ${fmt(a)}`); },
      L => { const a = int(...lv(L, [23, 99], [112, 489], [213, 987])), b = int(...lv(L, [3, 9], [12, 39], [43, 98])); const t = Math.floor(b / 10) * 10, u = b % 10; return num(`${fmt(a)} × ${b} = ?`, a * b, [a * b + a, a * b - a, a * b + 10], t ? `Split ${b} into ${t} and ${u}.\n${fmt(a)} × ${t} = ${fmt(a * t)}\n${fmt(a)} × ${u} = ${fmt(a * u)}\nTotal = ${fmt(a * b)}` : `Multiply the tens and the ones separately, then add: ${fmt(a * b)}`); },
      L => { const b = int(...lv(L, [3, 9], [6, 12], [13, 32])), c = int(...lv(L, [12, 40], [45, 160], [43, 210])); return num(`${fmt(b * c)} ÷ ${b} = ?`, c, [c + 1, c - 1, c + 10], `Use short or long division.\nCheck by multiplying: ${c} × ${b} = ${fmt(b * c)}`); },
      L => { const a = int(3, lv(L, 10, 20, 40)), b = int(3, 12), c = int(2, 9), d = int(1, 9); return L === 1 || Math.random() < 0.5
        ? num(`${a} + ${b} × ${c} = ?`, a + b * c, [(a + b) * c, a * b + c, a + b + c], `Multiply before you add.\n${b} × ${c} = ${b * c}, then ${a} + ${b * c} = ${a + b * c}`)
        : num(`(${a} + ${b}) × ${c} − ${d} = ?`, (a + b) * c - d, [a + b * c - d, (a + b) * (c - d), (a + b) * c + d], `Brackets first: ${a} + ${b} = ${a + b}\nThen multiply: ${a + b} × ${c} = ${(a + b) * c}\nThen subtract: ${(a + b) * c} − ${d} = ${(a + b) * c - d}`); },
      L => { const a = int(4, lv(L, 9, 12, 25)), b = int(6, lv(L, 12, 40, 80)), c = int(5, 60); return num(`Find the missing number:\n? × ${a} + ${c} = ${fmt(a * b + c)}`, b, [b + 1, a * b, b + c], `Work backwards.\n${fmt(a * b + c)} − ${c} = ${fmt(a * b)}\n${fmt(a * b)} ÷ ${a} = ${b}`); }
    ] },
    { id: 'place', name: 'Place value & rounding', icon: '🔢', gens: [
      L => { const n = lv(L, 4, 6, 7), ds = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, n), i = int(0, n - 2), v = ds[i] * 10 ** (n - 1 - i); return num(`What is the value of the digit ${ds[i]} in ${fmt(+ds.join(''))}?`, v, [v * 10, v / 10, ds[i], v * 100, v / 100], `The ${ds[i]} sits in the ${fmt(10 ** (n - 1 - i))}s column, so it is worth ${fmt(v)}.`); },
      L => { const p = pick(lv(L, [10, 100], [100, 1000], [1000, 10000])), n = p * int(12, 95) + int(1, p - 1), r = Math.floor(n / p + 0.5) * p; return num(`Round ${fmt(n)} to the nearest ${fmt(p)}.`, r, [r + p, r - p, n % p < p / 2 ? r + p / 2 : r - p / 2, r + 2 * p], `${fmt(n)} lies between ${fmt(Math.floor(n / p) * p)} and ${fmt(Math.floor(n / p) * p + p)}.\nIt is ${n % p < p / 2 ? 'below' : 'at or above'} halfway, so it rounds ${n % p < p / 2 ? 'down' : 'up'} to ${fmt(r)}.`); },
      L => { const p = pick(lv(L, [10, 100], [10, 100, 1000], [100, 1000])), n = int(101, 999) / 100, mul = Math.random() < 0.5; const start = mul ? n : clean(n * 100), ans = mul ? n * p : start / p; return num(`${fmt(start)} ${mul ? '×' : '÷'} ${fmt(p)} = ?`, ans, [ans * 10, ans / 10, ans * 100], `${mul ? 'Multiplying' : 'Dividing'} by ${fmt(p)} moves every digit ${String(p).length - 1} place${p > 10 ? 's' : ''} to the ${mul ? 'left' : 'right'}.\nAnswer: ${fmt(ans)}`, { whole: false }); },
      L => { const a = -int(2, lv(L, 9, 15, 30)), b = int(3, lv(L, 10, 20, 40)); return Math.random() < 0.5
        ? num(`At midnight it was ${fmt(a)}°C. By noon the temperature had risen by ${b}°C. What was it at noon?`, a + b, [a - b, b - a, -(a + b)], `Start at ${fmt(a)} and count up ${b}: ${fmt(a)} + ${b} = ${fmt(a + b)}°C`, { neg: true, suf: '°C' })
        : num(`The temperature is ${fmt(a)}°C in Oslo and ${b}°C in Rome. How many degrees warmer is Rome?`, b - a, [Math.abs(a + b), b, -a], `From ${fmt(a)} up to 0 is ${-a}. From 0 up to ${b} is ${b}.\n${-a} + ${b} = ${b - a}`, { suf: '°C' }); },
      L => { const w = int(0, 8), d = int(3, 8), set = [w + d / 10, w + d / 100, w + (d * 10 - 1) / 100, w + (d * 100 - 11) / 1000, w + (d - 1) / 10 + 0.009].map(clean); const big = Math.random() < 0.5 || L === 1, a = big ? Math.max(...set) : Math.min(...set); return txt(`Which of these numbers is the ${big ? 'largest' : 'smallest'}?`, String(a), set.map(String), `Write them all with 3 decimal places and compare: ${set.map(s => s.toFixed(3)).join(', ')}.\nThe ${big ? 'largest' : 'smallest'} is ${a}.`, { choiceOnly: true }); }
    ] },
    { id: 'factors', name: 'Factors, multiples & primes', icon: '🧮', gens: [
      L => { const g = int(...lv(L, [2, 6], [4, 12], [6, 18])); let a, b; do { a = int(2, 7); b = int(2, 9); } while (a === b || gcd(a, b) > 1); return num(`What is the highest common factor (HCF) of ${g * a} and ${g * b}?`, g, [g * a * b, g / 2, g * 2, a, b], `The HCF is the biggest number that divides into both.\n${g * a} = ${g} × ${a} and ${g * b} = ${g} × ${b}, so the HCF is ${g}.`); },
      L => { let a, b; do { a = int(3, lv(L, 8, 12, 18)); b = int(4, lv(L, 10, 15, 24)); } while (a === b); const m = lcm(a, b); return num(`What is the lowest common multiple (LCM) of ${a} and ${b}?`, m, [a * b, gcd(a, b), m * 2, a + b], `List the multiples of ${Math.max(a, b)} until one is also in the ${Math.min(a, b)} times table.\nThe first is ${m}.`); },
      L => { const primes = lv(L, [11, 13, 17, 19, 23], [29, 31, 37, 41, 43, 47], [53, 59, 61, 67, 71, 73, 79, 83, 89, 97]), nots = lv(L, [9, 15, 21, 25, 27], [33, 39, 49, 51, 57], [63, 77, 87, 91, 93, 69]); const p = pick(primes); return txt('Which of these is a prime number?', String(p), shuffle(nots).map(String), `A prime number has exactly two factors: 1 and itself.\nOnly ${p} fits. The others divide by 3, 5 or 7.`, { choiceOnly: true }); },
      L => { const cube = L > 1 && Math.random() < 0.5, n = cube ? int(2, lv(L, 3, 6, 10)) : int(4, lv(L, 10, 13, 20)), v = cube ? n ** 3 : n * n; return num(`What is ${n} ${cube ? 'cubed' : 'squared'} (${n}${cube ? '³' : '²'})?`, v, [n * (cube ? 3 : 2), cube ? n * n : v + n, v - n, v + 1], `${cube ? `${n} × ${n} × ${n}` : `${n} × ${n}`} = ${fmt(v)}`); },
      L => { const n = pick(lv(L, [12, 16, 18, 20], [24, 28, 30, 36, 40], [48, 60, 64, 72, 84, 96])), f = []; for (let i = 1; i <= n; i++) if (n % i === 0) f.push(i); return num(`How many factors does ${n} have?`, f.length, [f.length - 1, f.length - 2, f.length + 1, f.length + 2], `Find them in pairs. The factors of ${n} are ${f.join(', ')}.\nThat is ${f.length} factors.`); }
    ] },
    { id: 'fractions', name: 'Fractions', icon: '🍕', gens: [
      L => { const d = int(3, lv(L, 6, 9, 12)); let n; do { n = L === 1 ? 1 : int(2, d - 1); } while (gcd(n, d) > 1); const u = int(3, lv(L, 9, 15, 35)); return num(`What is ${n}/${d} of ${d * u}?`, n * u, [u, d * u - n * u, (n + 1) * u, n * d], `Divide by the bottom: ${d * u} ÷ ${d} = ${u}\nMultiply by the top: ${u} × ${n} = ${n * u}`); },
      L => { const d1 = int(2, lv(L, 5, 6, 9)), d2 = L === 1 ? d1 * 2 : (() => { let x; do { x = int(3, lv(L, 5, 8, 12)); } while (x === d1); return x; })(), n1 = top(d1), n2 = top(d2), m = lcm(d1, d2), t = n1 * m / d1 + n2 * m / d2; return fracQ(`${n1}/${d1} + ${n2}/${d2} = ?`, t, m, [[n1 + n2, d1 + d2], [n1 + n2, m], [n1 * n2, d1 * d2]], `Use a common denominator of ${m}.\n${n1 * m / d1}/${m} + ${n2 * m / d2}/${m} = ${t}/${m}${frac(t, m) === t + '/' + m ? '' : '\nThis simplifies to ' + frac(t, m)}`); },
      L => { let n, d; do { d = int(3, lv(L, 7, 11, 13)); n = int(2, d - 1); } while (gcd(n, d) > 1); const k = int(2, lv(L, 5, 9, 14)); return fracQ(`Write ${n * k}/${d * k} in its simplest form.`, n, d, [[n + 1, d], [n, d + 1], [n - 1, d], [n + 1, d + 1]], `Both numbers divide by ${k}.\n${n * k} ÷ ${k} = ${n} and ${d * k} ÷ ${k} = ${d}`, { exact: true, hint: 'Type a fraction like 3/4' }); },
      L => { const d = int(3, lv(L, 6, 9, 12)), w = int(2, lv(L, 4, 7, 12)), n = int(1, d - 1), t = w * d + n; return txt(`Write ${w} ${n}/${d} as an improper (top-heavy) fraction.`, `${t}/${d}`, [`${w * d}/${d}`, `${w + n}/${d}`, `${w * n + d}/${d}`, `${w}${n}/${d}`, `${t + 1}/${d}`, `${t + d}/${d}`].filter(s => s !== `${t}/${d}`), `${w} wholes make ${w} × ${d} = ${w * d} parts. Add the ${n}: ${t}.\nSo it is ${t}/${d}.`, { exact: true, hint: 'Type a fraction like 11/4' }); },
      L => { const b = int(2, 7), d = int(3, 9), a = top(b), c = top(d); return L === 3 && Math.random() < 0.6
        ? fracQ(`${a}/${b} ÷ ${c}/${d} = ?`, a * d, b * c, [[a * c, b * d], [b * c, a * d]], `Keep the first fraction, change ÷ to ×, flip the second.\n${a}/${b} × ${d}/${c} = ${a * d}/${b * c}${frac(a * d, b * c) === `${a * d}/${b * c}` ? '' : ' = ' + frac(a * d, b * c)}`)
        : fracQ(`${a}/${b} × ${c}/${d} = ?`, a * c, b * d, [[a * d, b * c], [a + c, b + d]], `Multiply the tops and multiply the bottoms.\n${a * c}/${b * d}${frac(a * c, b * d) === `${a * c}/${b * d}` ? '' : ' = ' + frac(a * c, b * d)}`); },
      L => { const sets = [[[1, 2], [2, 5], [3, 8], [3, 10], [1, 4]], [[2, 3], [3, 5], [5, 8], [7, 12], [1, 2]], [[5, 6], [3, 4], [7, 9], [4, 5], [2, 3]], [[7, 8], [5, 6], [4, 5], [6, 7], [3, 4]]], s = pick(sets.slice(0, L + 1)), m = s.reduce((x, y) => lcm(x, y[1]), 1), big = Math.random() < 0.5, o = s.slice().sort((x, y) => x[0] / x[1] - y[0] / y[1]), a = big ? o[4] : o[0], f = x => x.join('/'); return txt(`Which fraction is the ${big ? 'largest' : 'smallest'}?`, f(a), s.map(f), `Change them all to the same denominator, ${m}:\n${s.map(x => `${f(x)} = ${x[0] * m / x[1]}/${m}`).join(', ')}\nThe ${big ? 'largest' : 'smallest'} is ${f(a)}.`, { choiceOnly: true }); }
    ] },
    { id: 'percent', name: 'Decimals & percentages', icon: '💯', gens: [
      L => { const p = pick(lv(L, [10, 20, 25, 50], [5, 15, 30, 35, 40, 60, 75], [12, 17, 35, 45, 65, 85])), n = L === 3 ? 100 * int(2, 9) : 20 * int(2, 30), a = p * n / 100; return num(`What is ${p}% of ${n}?`, a, [n - a, n / p, a * 2, a / 2, a + 10], `10% of ${n} is ${fmt(n / 10)} and 1% is ${fmt(n / 100)}.\nBuild up to ${p}%: ${fmt(a)}`); },
      L => { const up = Math.random() < 0.5, p = pick(lv(L, [10, 50], [15, 20, 25, 30, 40], [5, 15, 35, 45, 65])), n = 20 * int(2, lv(L, 10, 20, 40)), c = p * n / 100, a = up ? n + c : n - c; return num(up ? `A train ticket costs £${n}. The price goes up by ${p}%. What is the new price?` : `A coat costs £${n}. In a sale it is reduced by ${p}%. What is the sale price?`, a, [c, up ? n - c : n + c, up ? n + p : n - p], `${p}% of £${n} = ${gbp(c)}\n£${n} ${up ? '+' : '−'} ${gbp(c)} = ${gbp(a)}`, { pre: '£' }); },
      L => { const d = pick(lv(L, [2, 4, 5, 10], [5, 10, 20, 25], [8, 20, 25, 40])), n = (() => { let x; do { x = int(1, d - 1); } while (gcd(x, d) > 1); return x; })(), a = n / d * 100; return num(`Write ${n}/${d} as a percentage.`, a, [n * 10 + d, 100 - a, n * d, a / 10, a + 5, a - 5], `Divide the top by the bottom and multiply by 100.\n${n} ÷ ${d} × 100 = ${fmt(a)}%`, { suf: '%', whole: false }); },
      L => { const a = int(2, lv(L, 9, 49, 99)) / 10, b = int(2, 9) / (L === 1 ? 1 : 10), v = a * b, dp = L === 1 ? 1 : 2; return num(`${fmt(a)} × ${fmt(b)} = ?`, v, [v * 10, v / 10, v * 100, a + b], `Ignore the decimal points: ${clean(a * 10)} × ${clean(L === 1 ? b : b * 10)} = ${clean(v * 10 ** dp)}\nThe question has ${dp} decimal place${dp > 1 ? 's' : ''} in total, so the answer is ${fmt(v)}.`, { whole: false }); },
      L => { const a = int(100, 999) / 100, b = (int(1, 9) * 10 + int(1, 9)) / 10, v = a + b; return num(`${fmt(a, 2)} + ${fmt(b)} = ?`, v, [a + b / 10, v + 0.1, v - 1, v + 0.9], `Line up the decimal points and write ${fmt(b)} as ${fmt(b, 2)}.\n${fmt(a, 2)} + ${fmt(b, 2)} = ${fmt(v, 2)}`, { whole: false, dp: 2 }); },
      L => { if (L < 3) { const t = pick([20, 25, 40, 50]), s = int(Math.ceil(t * 0.4), t - 1), a = s / t * 100; return num(`${pick(NAMES)} scores ${s} out of ${t} in a test. What percentage is that?`, a, [s, a + 5, a - 5, 100 - a], `${s} ÷ ${t} × 100 = ${fmt(a)}%`, { suf: '%', whole: false }); } const p = pick([10, 20, 25, 40]), n = 20 * int(2, 15), s = n * (100 - p) / 100; return num(`In a sale, prices are reduced by ${p}%. A game now costs £${s}. What was the original price?`, n, [s * (100 + p) / 100, s + p, s - p, s * p / 100], `The sale price is ${100 - p}% of the original.\n1% = £${s} ÷ ${100 - p} = ${gbp(s / (100 - p))}\n100% = £${n}`, { pre: '£', whole: false }); }
    ] },
    { id: 'ratio', name: 'Ratio & proportion', icon: '⚖️', gens: [
      L => { let a, b; do { a = int(1, lv(L, 4, 7, 9)); b = int(2, lv(L, 5, 8, 11)); } while (a >= b || gcd(a, b) > 1); const k = int(3, lv(L, 8, 12, 25)), [x, y] = names(2); return num(`${x} and ${y} share £${(a + b) * k} in the ratio ${a}:${b}. How much does ${y} get?`, b * k, [a * k, (a + b) * k / b, (a + b) * k / 2, k], `There are ${a} + ${b} = ${a + b} parts.\nOne part = £${(a + b) * k} ÷ ${a + b} = £${k}\n${y} gets ${b} × £${k} = £${b * k}`, { pre: '£', whole: true }); },
      L => { let a, b; do { a = int(2, lv(L, 5, 9, 12)); b = int(2, lv(L, 6, 9, 13)); } while (a === b || gcd(a, b) > 1); const k = int(2, lv(L, 5, 9, 15)); return txt(`Write the ratio ${a * k}:${b * k} in its simplest form.`, `${a}:${b}`, [`${b}:${a}`, `${a + 1}:${b}`, `${a}:${b + 1}`, `${a}:${a + b}`, `${a + 1}:${b + 1}`, `${a + 2}:${b}`], `Divide both sides by ${k}.\n${a * k} ÷ ${k} = ${a} and ${b * k} ÷ ${k} = ${b}, so ${a}:${b}`, { exact: true, hint: 'Type a ratio like 3:4' }); },
      L => { const p = pick([2, 4, 5, 6]), u = int(2, 9) * 10, q = p + int(1, lv(L, 4, 9, 20)); const it = pick(['flour', 'sugar', 'butter', 'oats']); return num(`A recipe for ${p} people uses ${p * u} g of ${it}. How many grams of ${it} are needed for ${q} people?`, q * u, [p * u + q, (q + 1) * u, p * u * 2, (q - 1) * u], `One person needs ${p * u} ÷ ${p} = ${u} g\n${q} people need ${q} × ${u} = ${fmt(q * u)} g`, { suf: ' g' }); },
      L => { const s = pick(lv(L, [2, 5, 10], [4, 5, 20], [0.5, 2.5, 1.5])), c = int(3, 14) * (L === 3 ? 2 : 1); return num(`On a map, 1 cm represents ${s} km. Two towns are ${c} cm apart on the map. How far apart are they really?`, c * s, [c + s, c / s, c * s * 10, c * s + s], `${c} × ${s} km = ${fmt(c * s)} km`, { suf: ' km' }); },
      L => { let a, b; do { a = int(2, 5); b = int(3, 8); } while (a === b || gcd(a, b) > 1); const k = int(3, lv(L, 7, 12, 20)); return num(`The ratio of red to blue beads in a box is ${a}:${b}. There are ${a * k} red beads. How many beads are there altogether?`, (a + b) * k, [b * k, a * k + b, a * b * k, (a + b) * a], `${a} parts = ${a * k}, so 1 part = ${k}.\nAltogether there are ${a + b} parts: ${a + b} × ${k} = ${(a + b) * k}`); }
    ] },
    { id: 'algebra', name: 'Algebra', icon: '🔤', gens: [
      L => { const a = int(2, lv(L, 5, 9, 12)), x = int(2, lv(L, 10, 12, 15)), b = int(1, 20); return num(`Solve: ${a}x + ${b} = ${a * x + b}\nWhat is x?`, x, [x + 1, a * x, x + b, x - 1], `Subtract ${b} from both sides: ${a}x = ${a * x}\nDivide both sides by ${a}: x = ${x}`); },
      L => { const a = int(2, 6), b = int(2, 6), p = int(2, lv(L, 6, 9, 12)), q = int(1, 5), sq = L === 3; const v = sq ? a * p * p - b * q : a * p + b * q; if (sq && v <= 0) return TOPICS[6].gens[1](2); return num(`If p = ${p} and q = ${q}, what is the value of ${a}p${sq ? '²' : ''} ${sq ? '−' : '+'} ${b}q?`, v, sq ? [(a * p) ** 2 - b * q, a * p * 2 - b * q, a * p * p + b * q] : [a + p + b + q, (a + b) * (p + q), a * q + b * p], sq ? `p² = ${p * p}, so ${a}p² = ${a * p * p}\n${b}q = ${b * q}\n${a * p * p} − ${b * q} = ${v}` : `${a}p = ${a * p} and ${b}q = ${b * q}\n${a * p} + ${b * q} = ${v}`); },
      L => { const n = int(3, lv(L, 12, 20, 40)), a = int(2, 8), b = int(2, 20), r = n * a + b; return num(`${pick(NAMES)} thinks of a number, multiplies it by ${a} and adds ${b}. The answer is ${r}. What was the number?`, n, [r * a + b, n + b, n + 2, r - b], `Undo each step in reverse.\n${r} − ${b} = ${n * a}\n${n * a} ÷ ${a} = ${n}`); },
      L => { const a = int(3, 9), b = int(2, 9), c = int(1, a - 1), d = int(1, 9), y = b + d; return L === 1
        ? txt(`Simplify: ${a}a + ${b}a`, `${a + b}a`, [`${a * b}a`, `${a + b}a²`, `${a + b}`, `${a + b + 1}a`, `${a + b + 2}a`], `Add the numbers in front of the letter: ${a} + ${b} = ${a + b}, so ${a + b}a`, { choiceOnly: true })
        : txt(`Simplify: ${a}a + ${b}b − ${c === 1 ? '' : c}a + ${d}b`, `${a - c === 1 ? '' : a - c}a + ${y}b`, [`${a + c}a + ${y}b`, `${a - c + y}ab`, `${a - c + 2}a + ${y}b`, `${a - c + 1}a + ${y}b`, `${a + c}a + ${y + 1}b`, `${a - c + 1}a + ${y + 1}b`], `Collect the like terms.\na terms: ${a} − ${c} = ${a - c}\nb terms: ${b} + ${d} = ${y}`, { choiceOnly: true }); },
      L => { const a = int(3, lv(L, 5, 7, 9)), c = int(1, a - 1), x = int(2, 12), b = int(1, 9), d = (a - c) * x + b; return L === 1
        ? num(`If y − ${b} = ${x}, what is y?`, x + b, [Math.abs(x - b), x * b, x + b + 2], `Add ${b} to both sides: y = ${x} + ${b} = ${x + b}`)
        : num(`Solve: ${a}x + ${b} = ${c === 1 ? '' : c}x + ${d}\nWhat is x?`, x, [x + 1, d - b, x + 2, x - 1], `Subtract ${c === 1 ? '' : c}x from both sides: ${a - c === 1 ? '' : a - c}x + ${b} = ${d}\nSubtract ${b}: ${a - c === 1 ? '' : a - c}x = ${d - b}\nSo x = ${x}`); }
    ] },
    { id: 'sequences', name: 'Sequences & patterns', icon: '🔁', gens: [
      L => { const down = L > 1 && Math.random() < 0.5, d = int(3, lv(L, 9, 15, 24)), s = down ? int(5 * d - 10, 6 * d + 20) : int(1, 30), k = down ? -d : d, t = [0, 1, 2, 3].map(i => s + i * k), v = s + 4 * k; return num(`What comes next?\n${t.map(x => fmt(x)).join(', ')}, ?`, v, [v + 1, v - 1, v + k, v - k], `The rule is ${down ? 'subtract' : 'add'} ${d} each time.\n${fmt(t[3])} ${down ? '−' : '+'} ${d} = ${fmt(v)}`, { neg: down }); },
      L => { const r = L === 1 ? 2 : pick([2, 3]), s = int(1, lv(L, 5, 6, 9)), t = [0, 1, 2, 3].map(i => s * r ** i), v = s * r ** 4; return num(`What comes next?\n${t.join(', ')}, ?`, v, [t[3] + t[2], v + r, t[3] + (t[3] - t[2]), v - r], `Each number is ${r} times the one before.\n${t[3]} × ${r} = ${v}`); },
      L => { const s = int(1, 20), d = int(1, lv(L, 3, 5, 8)), t = [s]; for (let i = 0; i < 5; i++) t.push(t[i] + d + i); return num(`What comes next?\n${t.slice(0, 5).join(', ')}, ?`, t[5], [t[4] + d + 3, t[5] + 1, t[5] + 2], `Look at the gaps: ${[0, 1, 2, 3].map(i => d + i).join(', ')}. The gap grows by 1 each time.\nThe next gap is ${d + 4}: ${t[4]} + ${d + 4} = ${t[5]}`); },
      L => { const a = int(2, lv(L, 6, 9, 12)), b = int(1, 9), n = lv(L, 10, 20, pick([50, 100])), f = i => a * i + b; return num(`A sequence begins ${[1, 2, 3, 4].map(f).join(', ')}, …\nWhat is the ${n}th term?`, f(n), [a * n, f(n - 1), f(n + 1), (a + b) * n], `The sequence goes up in ${a}s, so the rule is ${a}n + ${b}.\n${a} × ${n} + ${b} = ${f(n)}`); },
      L => { const a = int(2, 9), b = int(1, 9), t = i => a * i + b; if (L === 1) { const m = int(1, 3), q = [1, 2, 3, 4, 5].map(i => (i === m + 1 ? '?' : t(i))); return num(`Find the missing number:\n${q.join(', ')}`, t(m + 1), [t(m + 1) + 1, t(m + 1) - 1, t(m + 1) + a], `The numbers go up by ${a} each time, so the missing number is ${t(m)} + ${a} = ${t(m + 1)}.`); } return txt(`What is the rule for the nth term of this sequence?\n${[1, 2, 3, 4].map(t).join(', ')}, …`, `${a}n + ${b}`, [`${a + b}n`, `n + ${a}`, `${a}n + ${b + a}`, `${b}n + ${a}`, `${a}n − ${b}`, `${a + 1}n + ${b}`], `The terms go up by ${a}, so the rule starts with ${a}n.\nWhen n = 1, ${a} × 1 = ${a}, but the first term is ${a + b}, so add ${b}: ${a}n + ${b}`, { choiceOnly: true }); }
    ] },
    { id: 'angles', name: 'Shapes & angles', icon: '📐', gens: [
      L => { const A = int(7, 15) * 5 + (L > 1 ? int(0, 4) : 0), B = int(7, 15) * 5 + (L === 3 ? int(0, 4) : 0), C = 180 - A - B; return num('Work out the size of angle x.', C, [180 - A, 180 - B, 360 - A - B, A + B], `Angles in a triangle add up to 180°.\n180 − ${A} − ${B} = ${C}°`, { suf: '°', svg: triangleSvg(A, B, [A + '°', B + '°', 'x']) }); },
      L => { const n = L === 1 ? 2 : 3; let a; do { a = Array.from({ length: n - 1 }, () => int(5, 24) * 5 + (L === 3 ? int(0, 4) : 0)); } while (180 - a.reduce((x, y) => x + y) < 25); const x = 180 - a.reduce((p, q) => p + q); return num('The angles lie on a straight line. Work out angle x.', x, [360 - (180 - x), x + 10, Math.abs(90 - x), 180 - a[0]], `Angles on a straight line add up to 180°.\n180 − ${a.join(' − ')} = ${x}°`, { suf: '°', svg: raysSvg([...a, x], [...a.map(v => v + '°'), 'x']) }); },
      L => { const top = Math.random() < 0.5, b = int(35, 75), t = 180 - 2 * b; return top
        ? num(`An isosceles triangle has two equal angles of ${b}°. What is the third angle?`, t, [180 - b, b, 90 - b, 360 - 2 * b], `180 − ${b} − ${b} = ${t}°`, { suf: '°' })
        : num(`The angle at the top of an isosceles triangle, between the two equal sides, is ${t}°. How big is each of the other angles?`, b, [180 - t, t, 2 * b, b / 2], `The other two angles are equal.\n180 − ${t} = ${180 - t}, then ${180 - t} ÷ 2 = ${b}°`, { suf: '°' }); },
      L => { const s = pick(lv(L, [['triangle', 3], ['hexagon', 6], ['pentagon', 5], ['octagon', 8]], [['pentagon', 5], ['hexagon', 6], ['octagon', 8]], [['pentagon', 5], ['hexagon', 6], ['octagon', 8], ['nonagon', 9], ['decagon', 10]])); if (L === 1) return num(`How many lines of symmetry does a regular ${s[0]} have?`, s[1], [1, 2, 4, s[1] * 2], `A regular shape has as many lines of symmetry as it has sides: ${s[1]}.`); const t = (s[1] - 2) * 180; return num(`What is the size of each interior angle of a regular ${s[0]}?`, t / s[1], [360 / s[1], t, 180 / s[1], t / s[1] + 10, t / s[1] - 12], `It has ${s[1]} sides. The angles add up to (${s[1]} − 2) × 180 = ${fmt(t)}°\n${fmt(t)} ÷ ${s[1]} = ${t / s[1]}°`, { suf: '°' }); },
      L => { const half = L > 1 && Math.random() < 0.7, h = half ? int(1, 11) : pick([1, 2, 3, 4, 5, 7, 8, 9, 10, 11]), d = Math.abs(h * 30 + (half ? 15 : 0) - (half ? 180 : 0)), a = d > 180 ? 360 - d : d; return num(`What is the smaller angle between the hands of a clock at ${half ? 'half past ' + h : h + " o'clock"}?`, a, [a + 15, a - 15, a + 30, 360 - a], half ? `Each hour is 30°. At half past, the minute hand is on 6 and the hour hand is halfway between ${h} and ${h + 1}.\nThe gap is ${a}°.` : `Each hour on the clock is 360 ÷ 12 = 30°.\nThe smaller gap is ${a / 30} hour${a > 30 ? 's' : ''}: ${a / 30} × 30 = ${a}°`, { suf: '°' }); },
      L => { const s = pick([['cube', 6, 12, 8], ['triangular prism', 5, 9, 6], ['square-based pyramid', 5, 8, 5], ['cuboid', 6, 12, 8], ['hexagonal prism', 8, 18, 12], ['tetrahedron', 4, 6, 4]]), i = int(1, 3), w = ['', 'faces', 'edges', 'vertices (corners)'][i]; return num(`How many ${w} does a ${s[0]} have?`, s[i], [s[1], s[2], s[3], s[i] + 1, s[i] + 2], `A ${s[0]} has ${s[1]} faces, ${s[2]} edges and ${s[3]} vertices.`); }
    ] },
    { id: 'area', name: 'Area, perimeter & volume', icon: '🟦', gens: [
      L => { const h = int(3, lv(L, 9, 16, 28)), w = h + int(2, lv(L, 6, 12, 20)), per = Math.random() < 0.5, u = pick(['cm', 'm']), a = w * h, p = 2 * (w + h); return per ? num('What is the perimeter of this rectangle?', p, [a, w + h, p + 2, 2 * w + h], `Add all four sides: ${w} + ${h} + ${w} + ${h} = ${p} ${u}`, { suf: ' ' + u, svg: rectSvg(w, h, w + ' ' + u, h + ' ' + u) }) : num('What is the area of this rectangle?', a, [p, w + h, a + w, a - h], `Area = length × width = ${w} × ${h} = ${a} ${u}²`, { suf: ' ' + u + '²', svg: rectSvg(w, h, w + ' ' + u, h + ' ' + u) }); },
      L => { const b = 2 * int(2, lv(L, 6, 12, 20)), h = int(3, lv(L, 10, 15, 25)), a = b * h / 2; return num(`A triangle has a base of ${b} cm and a height of ${h} cm. What is its area?`, a, [b * h, b + h, a + b, a * 4], `Area = base × height ÷ 2\n${b} × ${h} = ${b * h}, then ÷ 2 = ${a} cm²`, { suf: ' cm²' }); },
      L => { const W = int(8, lv(L, 10, 14, 20)), H = int(7, lv(L, 9, 12, 18)), w = int(3, W - 4), h = int(3, H - 3), a = W * h + w * (H - h), s = Math.min(180 / W, 130 / H), x0 = 40, y0 = 15; const P = [[0, 0], [w, 0], [w, H - h], [W, H - h], [W, H], [0, H]].map(p => [x0 + p[0] * s, y0 + p[1] * s]); const body = poly(P) + T(x0 + w * s / 2, y0 - 3, w + ' cm', 'sm') + T(x0 - 20, y0 + H * s / 2, H + ' cm', 'sm') + T(x0 + W * s / 2, y0 + H * s + 16, W + ' cm', 'sm') + T(x0 + W * s + 22, y0 + (H - h / 2) * s + 4, h + ' cm', 'sm'); return num('What is the area of this L-shape?', a, [W * H, W * h + w * H, 2 * (W + H), (W - w) * (H - h)], `Split it into two rectangles.\nBottom: ${W} × ${h} = ${W * h}\nTop: ${w} × (${H} − ${h}) = ${w} × ${H - h} = ${w * (H - h)}\nTotal = ${a} cm²`, { suf: ' cm²', svg: svg(270, y0 + H * s + 24, body, `L-shape: height ${H} cm, base ${W} cm, right side ${h} cm, top ${w} cm`) }); },
      L => { const a = int(3, lv(L, 6, 10, 15)), b = int(2, lv(L, 5, 9, 12)), c = int(2, lv(L, 5, 8, 12)), v = a * b * c; return L > 1 && Math.random() < 0.5
        ? num(`A cuboid has a volume of ${fmt(v)} cm³. It is ${a} cm long and ${b} cm wide. How tall is it?`, c, [v / a, a * b, c + 1, c + 2], `Volume = length × width × height\n${a} × ${b} = ${a * b}, then ${fmt(v)} ÷ ${a * b} = ${c} cm`, { suf: ' cm' })
        : num(`What is the volume of a cuboid measuring ${a} cm by ${b} cm by ${c} cm?`, v, [a + b + c, 2 * (a * b + b * c + a * c), a * b, v + a * b], `Volume = length × width × height\n${a} × ${b} × ${c} = ${fmt(v)} cm³`, { suf: ' cm³' }); },
      L => { const s = int(4, lv(L, 9, 12, 20)); return Math.random() < 0.5
        ? num(`A square has a perimeter of ${4 * s} cm. What is its area?`, s * s, [4 * s, 16 * s, s * 2, s * s + s], `One side = ${4 * s} ÷ 4 = ${s} cm\nArea = ${s} × ${s} = ${s * s} cm²`, { suf: ' cm²' })
        : num(`A square has an area of ${s * s} cm². What is its perimeter?`, 4 * s, [s, s * s, 2 * s, 4 * s + 4], `Which number times itself makes ${s * s}? ${s}.\nPerimeter = 4 × ${s} = ${4 * s} cm`, { suf: ' cm' }); },
      L => { const t = pick([20, 25, 50]), nx = int(4, lv(L, 8, 14, 20)), ny = int(3, lv(L, 6, 10, 16)); return num(`A wall is ${fmt(nx * t / 100)} m long and ${fmt(ny * t / 100)} m high. How many square tiles with sides of ${t} cm are needed to cover it?`, nx * ny, [nx + ny, 2 * (nx + ny), nx * ny + nx, nx * ny - ny], `Work in cm: ${nx * t} ÷ ${t} = ${nx} tiles along, ${ny * t} ÷ ${t} = ${ny} tiles up.\n${nx} × ${ny} = ${nx * ny} tiles`); }
    ] },
    { id: 'measure', name: 'Measures, time & money', icon: '⏰', gens: [
      L => { const c = pick([['km', 'm', 1000], ['kg', 'g', 1000], ['litres', 'ml', 1000], ['m', 'cm', 100], ['cm', 'mm', 10]]), v = L === 1 ? int(2, 19) / 2 : int(11, 989) / 100, big = v * c[2]; const n = c[2] === 10 && L > 1 ? clean(Math.round(v * 10) / 10) : v; const b = clean(n * c[2]); return L > 1 && Math.random() < 0.5 ? num(`Change ${fmt(b)} ${c[1]} into ${c[0]}.`, n, [n * 10, n / 10, n * 100], `There are ${fmt(c[2])} ${c[1]} in 1 ${c[0].replace('litres', 'litre')}.\n${fmt(b)} ÷ ${fmt(c[2])} = ${fmt(n)}`, { suf: ' ' + c[0], whole: false }) : num(`Change ${fmt(n)} ${c[0]} into ${c[1]}.`, b, [b * 10, b / 10, b / 100, b * 100], `There are ${fmt(c[2])} ${c[1]} in 1 ${c[0].replace('litres', 'litre')}.\n${fmt(n)} × ${fmt(c[2])} = ${fmt(b)}`, { suf: ' ' + c[1] }); },
      L => { const s = int(8 * 12, 19 * 12) * 5, d = L === 1 ? int(3, 18) * 5 : int(16, lv(L, 18, 40, 59)) * 5 + (L === 3 ? int(1, 4) : 0), e = s + d; return txt(`A film starts at ${clock(s)} and lasts ${d} minutes. What time does it finish?`, clock(e), [clock(e + 10), clock(e - 10), clock(e + 60), clock(e - 60), clock(e + 40)], `${d} minutes = ${Math.floor(d / 60)} h ${d % 60} min\n${clock(s)} + ${Math.floor(d / 60)} h ${d % 60} min = ${clock(e)}`, { exact: true, hint: 'Type a 24-hour time like 14:35' }); },
      L => { const s = int(7 * 60, 17 * 60), d = int(...lv(L, [15, 55], [65, 175], [130, 390])), e = s + d; return num(`A train leaves at ${clock(s)} and arrives at ${clock(e)}. How many minutes does the journey take?`, d, [d + 10, d - 10, d + 40, d - 40, d + 60], `Count on from ${clock(s)}: ${Math.floor(d / 60)} h ${d % 60} min\n${Math.floor(d / 60)} × 60 + ${d % 60} = ${d} minutes`, { suf: ' min' }); },
      L => { const v = int(...lv(L, [3, 6], [4, 12], [8, 18])) * 5, h = L === 1 ? int(2, 5) : int(3, 9) / 2, d = v * h; if (d % 1) return num(`A car travels at ${v} mph for 2 hours. How far does it go?`, v * 2, [v / 2, v + 2, v * 3], `Distance = speed × time = ${v} × 2 = ${v * 2} miles`, { suf: ' miles' }); return Math.random() < 0.5
        ? num(`A car travels ${d} miles in ${h} hours. What is its average speed?`, v, [d, v + 5, v - 5, v + 10], `Speed = distance ÷ time\n${d} ÷ ${h} = ${v} mph`, { suf: ' mph' })
        : num(`A car travels at ${v} mph for ${h} hours. How far does it go?`, d, [v + h, d + v, d - v, d + 10], `Distance = speed × time\n${v} × ${h} = ${d} miles`, { suf: ' miles' }); },
      L => { const n = int(2, lv(L, 4, 7, 9)), p = int(12, lv(L, 60, 180, 290)) * 5 / 100, t = n * p, note = [5, 10, 20, 50, 100, 200].find(x => x > t), a = note - t; return num(`${pick(NAMES)} buys ${n} notebooks costing ${gbp(p)} each and pays with £${note}. How much change is there?`, a, [t, a + 1, a - 0.1, a + 0.1, note - p], `${n} × ${gbp(p)} = ${gbp(t)}\n£${note} − ${gbp(t)} = ${gbp(a)}`, { pre: '£', whole: false }); }
    ] },
    { id: 'data', name: 'Data, averages & probability', icon: '📊', gens: [
      L => { const n = lv(L, 4, 5, 6), m = int(5, lv(L, 12, 25, 50)); let a, last; do { a = Array.from({ length: n - 1 }, () => int(Math.max(1, m - 8), m + 8)); last = m * n - a.reduce((x, y) => x + y); } while (last < 1 || last > m + 20); a.push(last); return num(`What is the mean of these numbers?\n${a.join(', ')}`, m, [m + 1, m - 1, m * n, Math.max(...a) - Math.min(...a)], `Add them up: ${m * n}\nDivide by how many there are: ${m * n} ÷ ${n} = ${m}`); },
      L => { const n = L === 1 ? 5 : 7, a = Array.from({ length: n }, () => int(2, lv(L, 15, 40, 90))), s = a.slice().sort((x, y) => x - y), med = Math.random() < 0.5, r = s[n - 1] - s[0], v = med ? s[(n - 1) / 2] : r; if (!r) return TOPICS[11].gens[0](L); return num(`What is the ${med ? 'median' : 'range'} of these numbers?\n${a.join(', ')}`, v, [a[(n - 1) / 2], s[n - 1], r, s[(n - 1) / 2 + 1], s[0]], med ? `Put them in order: ${s.join(', ')}\nThe middle number is ${v}.` : `Range = largest − smallest\n${s[n - 1]} − ${s[0]} = ${v}`); },
      L => { const n = int(4, 6), m = int(6, lv(L, 12, 20, 40)), x = m + int(2, 9) * 1, tot = m * n; const newMean = clean((tot + x) / (n + 1)); return L < 3 || newMean % 1
        ? num(`The mean of ${n} numbers is ${m}. ${n - 1} of the numbers add up to ${tot - x}. What is the other number?`, x, [m, tot, x + m, x - 1], `All ${n} numbers add up to ${n} × ${m} = ${tot}\n${tot} − ${tot - x} = ${x}`)
        : num(`The mean of ${n} numbers is ${m}. Another number, ${x}, is added to the list. What is the new mean?`, newMean, [m, (m + x) / 2, newMean + 1, m + x], `Old total = ${n} × ${m} = ${tot}\nNew total = ${tot} + ${x} = ${tot + x}\nNew mean = ${tot + x} ÷ ${n + 1} = ${newMean}`); },
      L => { const step = lv(L, 2, 5, 10), labels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'], v = labels.map(() => int(1, 8) * step), tot = v.reduce((a, b) => a + b); const s = { svg: barSvg(labels, v, step) }; const i = int(0, 3); return L === 1 || Math.random() < 0.5
        ? num('The bar chart shows books borrowed from a library. How many were borrowed altogether?', tot, [tot + step, tot - step, Math.max(...v), tot + 2 * step], `${v.join(' + ')} = ${tot}`, s)
        : num(`The bar chart shows books borrowed from a library. How many were borrowed on ${labels[i]} and ${labels[i + 1]} together?`, v[i] + v[i + 1], [v[i], v[i + 1], v[i] + v[i + 1] + step, tot], `${labels[i]} = ${v[i]} and ${labels[i + 1]} = ${v[i + 1]}\n${v[i]} + ${v[i + 1]} = ${v[i] + v[i + 1]}`, s); },
      L => { const d = pick([[90, 120, 150], [60, 120, 180], [90, 90, 180], [120, 150, 90], [60, 150, 150]]), n = 12 * int(2, lv(L, 6, 15, 30)), l = ['Walk', 'Bus', 'Car'], i = int(0, 2), v = n * d[i] / 360; return num(`The pie chart shows how ${n} children travel to school. How many come by ${['walking', 'bus', 'car'][i]}?`.replace('come by walking', 'walk'), v, [d[i], n / 2, n / 3, n / 4, v + 2], `${l[i]} is ${d[i]}° out of 360°, which is ${frac(d[i], 360)}.\n${frac(d[i], 360)} of ${n} = ${v}`, { svg: pieSvg(d, l) }); },
      L => { const r = int(2, 8), b = int(2, 8), g = int(1, 8), t = r + b + g, not = L > 1 && Math.random() < 0.6, n = not ? t - r : r; return fracQ(`A bag holds ${r} red, ${b} blue and ${g} green counters. One is picked at random. What is the probability that it is ${not ? 'not ' : ''}red?`, n, t, [[r, b + g], [t - n, t], [b, t]].concat(shuffle(Array.from({ length: t - 1 }, (_, i) => [i + 1, t]))).filter(w => w[0] < w[1]), `There are ${t} counters altogether and ${n} ${not ? 'are not' : 'are'} red.\n${n}/${t}${frac(n, t) === `${n}/${t}` ? '' : ' = ' + frac(n, t)}`); }
    ] },
    { id: 'coords', name: 'Coordinates', icon: '🗺️', gens: [
      L => { const [x, y] = nz(L), p = (a, b) => `(${fmt(a)}, ${fmt(b)})`; return txt('What are the coordinates of point A?', p(x, y), [p(y, x), p(-x, y), p(x, -y), p(-x, -y), p(x + 1, y), p(x, y + 1)], `Go along first, then up or down.\nA is ${p(x, y)}.`, { svg: gridSvg([[x, y, 'A']]), hint: 'Type like (3, -2)' }); },
      L => { const [x, y] = nz(L), p = (a, b) => `(${fmt(a)}, ${fmt(b)})`, ax = Math.random() < 0.5; const a = ax ? p(x, -y) : p(-x, y); return txt(`Point A is reflected in the ${ax ? 'x-axis (the horizontal axis)' : 'y-axis (the vertical axis)'}. What are its new coordinates?`, a, [p(x, y), p(-x, y), p(x, -y), p(-x, -y), p(y, x), p(-y, x)], `A is ${p(x, y)}. Reflecting in the ${ax ? 'x-axis changes the sign of the y' : 'y-axis changes the sign of the x'} coordinate.\nNew position: ${a}`, { svg: gridSvg([[x, y, 'A']]), hint: 'Type like (3, -2)' }); },
      L => { const [x, y] = nz(L), dx = int(1, 5) * (L > 1 ? pick([1, -1]) : 1), dy = int(1, 5) * (L > 1 ? pick([1, -1]) : 1), p = (a, b) => `(${fmt(a)}, ${fmt(b)})`; return txt(`Point P is at ${p(x, y)}. It moves ${Math.abs(dx)} ${dx > 0 ? 'right' : 'left'} and ${Math.abs(dy)} ${dy > 0 ? 'up' : 'down'}. Where is it now?`, p(x + dx, y + dy), [p(x - dx, y - dy), p(x + dy, y + dx), p(x + dx, y - dy), p(x - dx, y + dy), p(x + dx + 1, y + dy), p(x + dx, y + dy + 1)], `Left and right change the first number, up and down change the second.\n${p(x, y)} becomes ${p(x + dx, y + dy)}`, { hint: 'Type like (3, -2)' }); },
      L => { const x = int(L === 1 ? 0 : -5, 0), y = int(L === 1 ? 0 : -5, 0), w = int(3, 5), h = w === 3 ? 5 : w - 1, p = (a, b) => `(${fmt(a)}, ${fmt(b)})`; return txt('A, B and C are three corners of a rectangle. What are the coordinates of the fourth corner?', p(x, y + h), [p(x + w, y), p(y + h, x), p(x, y + h + 1), p(x + 1, y + h), p(x - 1, y + h), p(x, y + h - 1)], `The missing corner is directly above A and level with C.\nSo it is ${p(x, y + h)}.`, { svg: gridSvg([[x, y, 'A'], [x + w, y, 'B'], [x + w, y + h, 'C']]), hint: 'Type like (3, -2)' }); }
    ] },
    { id: 'words', name: 'Problem solving', icon: '🧩', gens: [
      L => { const c = int(3, 9), a = c + int(2, 6), na = int(2, 4), nc = int(2, lv(L, 4, 9, 25)), t = na * a + nc * c; return num(`Adult tickets cost £${a} and child tickets cost £${c}. What is the total cost for ${na} adults and ${nc} children?`, t, [(a + c) * (na + nc), na * c + nc * a, t + c, t - a], `Adults: ${na} × £${a} = £${na * a}\nChildren: ${nc} × £${c} = £${nc * c}\nTotal = £${t}`, { pre: '£' }); },
      L => { const s = pick(lv(L, [8, 10, 12], [24, 32, 45], [48, 52, 56])), k = int(3, lv(L, 6, 9, 14)), n = s * k + int(1, s - 1); return num(`${n} pupils are going on a trip. Each coach holds ${s} pupils. How many coaches are needed?`, k + 1, [k, k + 2, k - 1, n % s], `${n} ÷ ${s} = ${k} remainder ${n % s}\nThe ${n % s} left over still need a coach, so ${k + 1}.`); },
      L => { const [x, y] = names(2), d = int(2, 12), b = int(5, 20 * L), t = 2 * b + d; return num(`${x} and ${y} have ${t} stickers between them. ${x} has ${d} more than ${y}. How many does ${y} have?`, b, [b + d, t / 2, t - d, b + 1], `Take off the extra ${d}: ${t} − ${d} = ${2 * b}\nHalve it: ${2 * b} ÷ 2 = ${b}`); },
      L => { let y, k; do { y = int(4, 12); k = int(3, 7); } while (k * y < 26 || k * y > 45); const n = int(2, 6); return num(`A mother is ${k} times as old as her son, who is ${y}. How old will she be in ${n} years?`, k * y + n, [k * (y + n), k * y, k * y - n, k + y + n], `Now she is ${k} × ${y} = ${k * y}\nIn ${n} years: ${k * y} + ${n} = ${k * y + n}`); },
      L => { const p = int(3, 12) * 10, r = int(2, 9) * 10, a = int(3, 5), b = int(2, 4), t1 = a * p + b * r, t2 = p + b * r; if (L === 1) return num(`A pen costs ${p}p and a ruler costs ${r}p. How much do ${a} pens and ${b} rulers cost?`, t1 / 100, [t2 / 100, t1 / 100 + 0.1, (p + r) / 100], `${a} × ${p}p = ${a * p}p and ${b} × ${r}p = ${b * r}p\n${a * p}p + ${b * r}p = ${t1}p = ${gbp(t1 / 100)}`, { pre: '£', whole: false }); return num(`${a} pens and ${b} rulers cost ${gbp(t1 / 100)}. One pen and ${b} rulers cost ${gbp(t2 / 100)}. How much does one pen cost?`, p / 100, [(t1 - t2) / 100, r / 100, p / 100 + 0.1, p / 100 - 0.1], `The difference is ${a - 1} pens: ${gbp(t1 / 100)} − ${gbp(t2 / 100)} = ${gbp((t1 - t2) / 100)}\nOne pen = ${gbp((t1 - t2) / 100)} ÷ ${a - 1} = ${gbp(p / 100)}`, { pre: '£', whole: false }); },
      L => { const [w1, w2, d1] = pick(lv(L, [[2, 4, 6], [3, 6, 4], [2, 1, 5]], [[4, 6, 9], [3, 5, 10], [6, 4, 8], [8, 12, 9]], [[6, 9, 12], [8, 10, 15], [5, 12, 24], [12, 9, 6]])), t = w1 * d1 / w2; return num(`${w1} builders take ${d1} days to build a wall. How long would ${w2} builder${w2 > 1 ? 's' : ''} take, working at the same rate?`, t, [d1 * w2 / w1, d1 + (w2 - w1), w1 * d1, t + 1, d1], `The job is ${w1} × ${d1} = ${w1 * d1} days of work for one builder.\n${w1 * d1} ÷ ${w2} = ${t} days`, { suf: ' days' }); },
      L => { if (L === 1) { const a = int(3, 6), b = int(2, 5); return num(`${pick(NAMES)} has ${a} T-shirts and ${b} pairs of shorts. How many different outfits of one T-shirt and one pair of shorts can be made?`, a * b, [a + b, a * b + 1, 2 * (a + b)], `Each T-shirt goes with ${b} pairs of shorts: ${a} × ${b} = ${a * b}`); } const n = int(5, lv(L, 6, 8, 12)); return num(`${n} friends meet and each shakes hands once with every other friend. How many handshakes are there?`, n * (n - 1) / 2, [n * (n - 1), n * n, n, n * (n + 1) / 2], `Each of the ${n} shakes ${n - 1} hands: ${n} × ${n - 1} = ${n * (n - 1)}\nThat counts every handshake twice, so halve it: ${n * (n - 1) / 2}`); }
    ] }
  ];

  // Non-zero grid point; |x| ≠ |y| so that swapped or reflected options differ.
  function nz(L) {
    let x, y;
    do { x = int(L === 1 ? 1 : -5, 5); y = int(L === 1 ? 1 : -5, 5); } while (!x || !y || Math.abs(x) === Math.abs(y));
    return [x, y];
  }

  // ---------- More question types, added to the topics above ----------
  const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const pt = (a, b) => `(${fmt(a)}, ${fmt(b)})`;
  const coef = n => (n === 1 ? '' : n);
  const some = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const sum = a => a.reduce((x, y) => x + y, 0);
  const simp = (n, d) => (frac(n, d) === `${n}/${d}` ? '' : ' = ' + frac(n, d));

  // British number words up to 999,999.
  function inWords(n) {
    const ones = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
    const tens = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');
    if (n < 20) return ones[n];
    if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? '-' + ones[n % 10] : '');
    const size = n < 1000 ? 100 : 1000, r = n % size;
    return inWords(Math.floor(n / size)) + (size === 100 ? ' hundred' : ' thousand') + (r ? (r < 100 ? ' and ' : ' ') + inWords(r) : '');
  }

  function cellsSvg(rows, cols, n) {
    const on = shuffle(some(rows * cols, i => i)).slice(0, n);
    const body = some(rows * cols, i => `<rect class="shape" x="${10 + (i % cols) * 34}" y="${10 + Math.floor(i / cols) * 34}" width="34" height="34" style="stroke:var(--ink);fill:var(${on.includes(i) ? '--main' : '--card'});fill-opacity:.6"/>`).join('');
    return svg(cols * 34 + 20, rows * 34 + 20, body, `${n} of ${rows * cols} equal squares shaded`);
  }

  function tableSvg(rows) {
    const w = 78, h = 30;
    const body = rows.map((r, y) => r.map((c, x) => `<rect x="${5 + x * w}" y="${5 + y * h}" width="${w}" height="${h}" style="fill:var(${x && y ? '--card' : '--tint'});stroke:var(--line)"/>` + T(5 + x * w + w / 2, 25 + y * h, c, 'sm')).join('')).join('');
    return svg(rows[0].length * w + 10, rows.length * h + 10, body, 'Table: ' + rows.map(r => r.join(' ')).join('; '));
  }

  const MORE = {
    arith: [
      L => { const n = L + 2, lo = 10 ** (n - 1), a = int(lo, 5 * lo - 1), b = int(lo, 5 * lo - 1), i = int(1, n - 1), s = String(a), d = +s[i]; return num(`Find the missing digit:\n${s.slice(0, i)}▢${s.slice(i + 1)} + ${b} = ${a + b}`, d, shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]), `Work backwards by subtracting.\n${a + b} − ${b} = ${a}\nThe missing digit is ${d}.`); },
      L => { const k = int(2, 9), m = int(2, lv(L, 4, 8, 9)), a = k * 100 + pick([-4, -3, -2, 2, 3, 4]), b = m * 10 + pick([-1, 1]), v = k * m * 1000; return txt(`Which is the best estimate for ${a} × ${b}?`, fmt(v), [v / 10, v * 10, v * 2, v / 2, v * 3].map(x => fmt(x)), `Round each number first: ${a} is about ${k * 100} and ${b} is about ${m * 10}.\n${k * 100} × ${m * 10} = ${fmt(v)}`, { choiceOnly: true }); },
      L => { const d = int(...lv(L, [6, 9], [7, 12], [13, 25])), k = int(...lv(L, [5, 12], [15, 60], [15, 60])), r = int(1, d - 1); return num(`What is the remainder when ${fmt(d * k + r)} is divided by ${d}?`, r, shuffle(some(d - 1, i => i + 1)), `${d} × ${k} = ${fmt(d * k)}\n${fmt(d * k + r)} − ${fmt(d * k)} = ${r}`); },
      L => { const tens = () => int(1, 9) * 10 + int(1, 9), a = tens(), b = tens(), p = a * b, [x, y] = pick(lv(L, [[a * 10, b], [a, b * 10], [a * 10, b * 10]], [[a / 10, b], [a, b / 10], [a * 10, b]], [[a / 10, b / 10], [a / 100, b], [a * 10, b / 100]])), v = clean(x * y); return num(`Use the fact that ${a} × ${b} = ${fmt(p)}.\nWhat is ${fmt(x)} × ${fmt(y)}?`, v, [v * 10, v / 10, v * 100, v / 100], `Compare each number with the fact and move the digits to match.\n${fmt(x)} × ${fmt(y)} = ${fmt(v)}`, { whole: false }); },
      L => { const a = int(...lv(L, [3, 9], [12, 25], [15, 48])), b = int(4, lv(L, 9, 12, 19)), top = Math.ceil((a * b + 1) / 100) * 100, v = top - a * b; return num(`What must be added to ${a} × ${b} to make ${fmt(top)}?`, v, [a * b, v + 10, v - 10, v + 100], `${a} × ${b} = ${a * b}\n${fmt(top)} − ${a * b} = ${v}`); }
    ],
    place: [
      L => { const th = int(...lv(L, [2, 9], [11, 99], [101, 899])), r = L === 1 ? int(1, 9) * 100 + int(1, 99) : pick([int(1, 9), int(11, 99), int(1, 9) * 100]), v = th * 1000 + r; return num(`Write this number in figures:\n${inWords(v)}`, v, [th * 100 + r, th * 10000 + r, r < 100 && th * 1000 + r * 10, th * 1000 + r * 100].filter(Boolean), `There are ${th} thousands, so write ${th} then three more digits for ${r}: ${String(r).padStart(3, '0')}\n${fmt(v)}`); },
      L => { const g = int(2, lv(L, 10, 40, 60)), a = L === 1 ? int(3, 50) : L === 2 ? int(100, 900) : -int(5, 40), b = a + 2 * g, v = a + g; return num(`Which number is exactly halfway between ${fmt(a)} and ${fmt(b)}?`, v, [v + 1, v - 1, 2 * g, v + 2], `The gap is ${2 * g}, and half of that is ${g}.\n${fmt(a)} + ${g} = ${fmt(v)}`, { neg: L === 3 }); },
      L => { const N = int(1001, 9999), dp = L === 1 ? 1 : pick([1, 2]), p = dp === 1 ? 100 : 10, v = Math.round(N / p) * p / 1000, s = 1 / 10 ** dp; return num(`Round ${(N / 1000).toFixed(3)} to ${dp} decimal place${dp > 1 ? 's' : ''}.`, v, [v + s, v - s, v + 2 * s, v - 2 * s], `Look at the digit in decimal place ${dp + 1}: it is ${String(N)[dp + 1]}.\n${+String(N)[dp + 1] >= 5 ? '5 or more rounds up' : 'Less than 5 stays the same'}, giving ${fmt(v, dp)}`, { whole: false, dp }); },
      L => { let ds; do { ds = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, L === 1 ? 3 : 4); } while (!ds.some(d => d % 2) || ds.every(d => d % 2)); const perms = a => (a.length < 2 ? [a] : a.flatMap((x, i) => perms(a.filter((_, j) => j !== i)).map(p => [x, ...p]))); const all = perms(ds).map(p => +p.join('')).sort((x, y) => x - y), odd = pick([0, 1]), big = Math.random() < 0.5, ok = all.filter(x => L === 1 || x % 2 === odd); if (big) { ok.reverse(); all.reverse(); } const kind = L === 1 ? '' : odd ? 'odd ' : 'even '; return num(`Use each of the digits ${ds.join(', ')} once. What is the ${big ? 'largest' : 'smallest'} ${kind}number you can make?`, ok[0], [all[0], all[1], ok[1], all[2], all[3]].filter(x => x), `${kind ? `The last digit must be ${kind.trim()}. ` : ''}Put the ${big ? 'largest' : 'smallest'} digits first wherever you can.\nAnswer: ${fmt(ok[0])}`); },
      L => { const step = lv(L, 10, 100, 1000), start = step * int(12, 60) + int(0, step - 1), k = int(3, 8), up = Math.random() < 0.5, v = start + (up ? 1 : -1) * k * step; return num(`Start at ${fmt(start)} and count ${up ? 'on' : 'back'} in ${fmt(step)}s, ${k} times. What number do you reach?`, v, [v + step, v - step, start - (v - start), v + 10 * step], `${k} × ${fmt(step)} = ${fmt(k * step)}\n${fmt(start)} ${up ? '+' : '−'} ${fmt(k * step)} = ${fmt(v)}`); }
    ],
    factors: [
      L => { const p = some(lv(L, 3, 3, 4), () => pick(lv(L, [2, 3], [2, 3, 5], [2, 3, 5]))).concat(L === 1 ? [] : pick([[], [7]])).sort((x, y) => x - y), n = p.reduce((x, y) => x * y), k = p.length, j = a => a.join(' × '); return txt(`Write ${n} as a product of prime factors.`, j(p), [j([p[0] * p[1], ...p.slice(2)]), j([...p.slice(0, k - 2), p[k - 2] * p[k - 1]]), j([...p.slice(0, k - 1), p[k - 1] + 2]), j([2, ...p]), `1 × ${n}`], `Keep dividing by prime numbers until you reach 1.\n${j(p)} = ${n}, and every number in it is prime.`, { choiceOnly: true }); },
      L => { let a, b; do { a = int(4, lv(L, 10, 15, 24)); b = int(5, lv(L, 12, 20, 30)); } while (a >= b || b % a === 0 || lcm(a, b) > lv(L, 60, 120, 240)); const m = lcm(a, b), s = int(8, 14) * 60; return txt(`Bus A leaves every ${a} minutes and bus B leaves every ${b} minutes. They both leave at ${clock(s)}. When do they next leave together?`, clock(s + m), [clock(s + a + b), clock(s + 2 * m), clock(s + m + a), clock(s + m - a), clock(s + m + b), clock(s + m + 5)], `The lowest common multiple of ${a} and ${b} is ${m}.\n${m} minutes after ${clock(s)} is ${clock(s + m)}.`, { exact: true, hint: 'Type a 24-hour time like 14:35' }); },
      L => { let a, b; do { a = int(2, 7); b = int(3, 9); } while (a >= b || gcd(a, b) > 1); const g = int(...lv(L, [3, 8], [6, 15], [12, 24])); return num(`Two ribbons are ${g * a} cm and ${g * b} cm long. They are cut into pieces that are all the same length, with none left over. What is the longest each piece can be?`, g, [g * 2, g / 2, a + b, g * (b - a), a], `Find the highest common factor of ${g * a} and ${g * b}.\n${g * a} = ${g} × ${a} and ${g * b} = ${g} × ${b}, so the answer is ${g} cm.`, { suf: ' cm' }); },
      L => { const k = pick(lv(L, [3, 4, 6], [6, 8, 9], [7, 11, 12])), v = k * int(...lv(L, [7, 15], [14, 40], [25, 80])); return txt(`Which of these numbers is a multiple of ${k}?`, String(v), shuffle(some(k - 1, i => v + i + 1).concat(some(k - 1, i => v - i - 1))).map(String), `${v} ÷ ${k} = ${v / k} exactly. The others all leave a remainder.`, { choiceOnly: true }); },
      L => { const n = int(...lv(L, [3, 10], [7, 13], [11, 25])); return num(`What is the square root of ${n * n}?`, n, [n * n / 2, n + 1, n - 1, n * 2], `Which number times itself makes ${n * n}?\n${n} × ${n} = ${n * n}`); }
    ],
    fractions: [
      L => { let b, d, a, c; do { b = int(2, lv(L, 5, 8, 12)); d = L === 1 ? b * 2 : int(2, lv(L, 5, 8, 12)); a = top(b); c = top(d); } while (b === d || a / b <= c / d); const m = lcm(b, d), x = a * m / b, y = c * m / d; return fracQ(`${a}/${b} − ${c}/${d} = ?`, x - y, m, [[Math.abs(a - c), Math.abs(b - d)], [x + y, m], [a, m]], `Use a common denominator of ${m}.\n${x}/${m} − ${y}/${m} = ${x - y}/${m}${simp(x - y, m)}`); },
      L => { const d = int(3, lv(L, 5, 8, 11)), n = L === 1 ? 1 : top(d), u = int(3, lv(L, 10, 12, 25)); return num(`${n}/${d} of a number is ${n * u}. What is the number?`, d * u, [n * u * n, u, n * u + d, (d - n) * u], `Divide by the top: ${n * u} ÷ ${n} = ${u}\nMultiply by the bottom: ${u} × ${d} = ${d * u}`); },
      L => { const r = int(2, 4), c = int(3, lv(L, 4, 5, 6)), n = int(1, r * c - 1); return fracQ('What fraction of this shape is shaded? Give your answer in its simplest form.', n, r * c, [[r * c - n, r * c], [n, r * c + n], [n + 1, r * c]], `${n} out of ${r * c} equal squares are shaded.\n${n}/${r * c}${simp(n, r * c)}`, { exact: true, hint: 'Type a fraction like 3/4', svg: cellsSvg(r, c, n) }); },
      L => { let b, d, a, c; do { b = int(3, lv(L, 5, 6, 10)); d = L === 1 ? b * 2 : int(3, lv(L, 5, 8, 10)); a = L === 1 ? 1 : top(b); c = L === 1 ? 1 : top(d); } while (b === d || a / b + c / d >= 1); const m = lcm(b, d), x = a * m / b, y = c * m / d; return fracQ(`${pick(NAMES)} spends ${a}/${b} of some pocket money and saves ${c}/${d} of it. What fraction is left?`, m - x - y, m, [[x + y, m], [a + c, b + d], [b + d - a - c, b + d]], `Spent and saved: ${x}/${m} + ${y}/${m} = ${x + y}/${m}\nLeft: 1 − ${x + y}/${m} = ${m - x - y}/${m}${simp(m - x - y, m)}`); },
      L => { const d = pick(lv(L, [2, 4, 5, 10], [4, 5, 20, 25], [8, 40, 20, 25])), n = top(d), v = n / d; return num(`Write ${n}/${d} as a decimal.`, v, [n / 10, v * 10, v / 10, n + d / 10, 1 - v], `Divide the top by the bottom.\n${n} ÷ ${d} = ${fmt(v)}`, { whole: false }); }
    ],
    percent: [
      L => { const n = L === 1 ? int(1, 9) * 10 + int(1, 9) : L === 2 ? int(1, 9) : int(11, 99) / 10, v = n; return num(`Write ${fmt(n / 100)} as a percentage.`, v, [v * 10, v / 10, v / 100, v * 100], `Multiply by 100.\n${fmt(n / 100)} × 100 = ${fmt(v)}%`, { suf: '%', whole: false }); },
      L => { const b = int(2, 9) / (L === 3 ? 100 : 10), v = int(3, lv(L, 9, 12, 25)), a = clean(b * v), k = L === 3 ? 100 : 10; return num(`${fmt(a)} ÷ ${fmt(b)} = ?`, v, [v / 10, v * 10, v / 100, v * 100], `Multiply both numbers by ${k} to get rid of the decimals.\n${clean(a * k)} ÷ ${clean(b * k)} = ${v}`, { whole: false }); },
      L => { const p = pick(lv(L, [10, 50], [10, 20, 25, 30], [5, 15, 35, 40, 45])), n = 20 * int(2, 15), c = n * p / 100, up = Math.random() < 0.5, now = up ? n + c : n - c; return num(`The price of a bike ${up ? 'rises' : 'falls'} from £${n} to £${now}. What is the percentage ${up ? 'increase' : 'decrease'}?`, p, [c, p + 5, p * 2, 100 - p, p + 10], `The change is £${c}.\nDivide by the original price: ${c} ÷ ${n} × 100 = ${p}%`, { suf: '%' }); },
      L => { const p = L === 1 ? pick([10, 20, 25, 30, 40, 50, 60, 70, 75, 80, 90]) : L === 2 ? 5 * int(1, 19) : 2 * int(1, 49), g = gcd(p, 100); return fracQ(`Write ${p}% as a fraction in its simplest form.`, p, 100, [[p, 1000], [100 - p, 100], [p + 5, 100], [p, 110]], `${p}% means ${p}/100.\nDivide top and bottom by ${g}: ${frac(p, 100)}`, { exact: true, hint: 'Type a fraction like 3/4' }); },
      L => { const p = pick(lv(L, [10, 20, 25, 40], [35, 45, 55, 60, 65], [15, 35, 45, 65, 85])), n = 20 * int(2, lv(L, 10, 20, 45)), g = n * p / 100; return num(`There are ${n} pupils in a school. ${p}% of them walk to school. How many do not walk?`, n - g, [g, n - p, n - g + 10, n - g - 10], `${p}% of ${n} = ${g}\n${n} − ${g} = ${n - g}`); }
    ],
    ratio: [
      L => { let a, b; do { a = int(1, lv(L, 3, 6, 9)); b = int(2, lv(L, 5, 9, 13)); } while (a >= b || gcd(a, b) > 1); const k = int(2, lv(L, 8, 12, 20)), [x, y] = names(2); return num(`${x} and ${y} share some sweets in the ratio ${a}:${b}. ${y} gets ${(b - a) * k} more than ${x}. How many sweets are there altogether?`, (a + b) * k, [b * k, a * k, (b - a) * k * 2, (a + b) * (b - a) * k], `The difference is ${b} − ${a} = ${b - a} part${b - a > 1 ? 's' : ''}, so one part = ${k}.\nThere are ${a + b} parts altogether: ${a + b} × ${k} = ${(a + b) * k}`); },
      L => { const sizes = [2, 3, 4, 5, 6], base = int(6, 12) * lv(L, 5, 3, 2), unit = shuffle(some(5, i => base + i * lv(L, 5, 3, 2))), best = unit.indexOf(Math.min(...unit)), f = i => `${sizes[i]} for ${gbp(sizes[i] * unit[i] / 100)}`; return txt('Which pack of apples is the best value?', f(best), sizes.map((_, i) => f(i)), `Find the price of one apple in each pack:\n${sizes.map((s, i) => `${f(i)} is ${unit[i]}p each`).join('\n')}`, { choiceOnly: true }); },
      L => { const s = pick(lv(L, [10, 100], [20, 50, 25], [40, 72, 24])), c = L === 3 ? 5 * int(2, 12) : 4 * int(2, 12), v = c * s / 100; return num(`A model is built to a scale of 1:${s}. The model is ${c} cm long. How long is the real object in metres?`, v, [v * 10, v / 10, v * 100, c + s], `${c} × ${s} = ${fmt(c * s)} cm\n${fmt(c * s)} ÷ 100 = ${fmt(v)} m`, { suf: ' m', whole: false }); },
      L => { const p = shuffle([1, 2, 3, 4, 5, 6, 7].slice(0, lv(L, 4, 5, 7))).slice(0, 3), k = int(2, lv(L, 8, 12, 25)), t = sum(p), hi = Math.max(...p); return num(`£${t * k} is shared between three people in the ratio ${p.join(':')}. How much is the largest share?`, hi * k, [Math.min(...p) * k, k, t * k / 3, (hi - 1) * k, (hi + 1) * k], `There are ${p.join(' + ')} = ${t} parts.\nOne part = £${t * k} ÷ ${t} = £${k}\nLargest share = ${hi} × £${k} = £${hi * k}`, { pre: '£' }); },
      L => { const u = 5 * int(...lv(L, [4, 12], [7, 30], [21, 60])), n = int(3, 6), m = n + int(1, lv(L, 3, 6, 9)); return num(`${n} identical pens cost ${gbp(n * u / 100)}. How much do ${m} of these pens cost?`, m * u / 100, [(m - 1) * u / 100, (m + 1) * u / 100, u / 100, n * u / 100 + (m - n)], `One pen costs ${gbp(n * u / 100)} ÷ ${n} = ${gbp(u / 100)}\n${m} × ${gbp(u / 100)} = ${gbp(m * u / 100)}`, { pre: '£', whole: false }); }
    ],
    algebra: [
      L => { let a, b; do { a = int(2, 5); b = int(2, 9); } while (a === b); const less = L > 1 && Math.random() < 0.5, s = less ? '−' : '+', o = less ? '+' : '−', [x, y] = names(2); return txt(`${x} is n years old. ${y}'s age is ${b} ${less ? 'less' : 'more'} than ${a} times ${x}'s age. Which expression gives ${y}'s age?`, `${a}n ${s} ${b}`, [`${a}(n ${s} ${b})`, `${a}n ${o} ${b}`, `${b}n ${s} ${a}`, `n ${s} ${a * b}`], `${a} times n is ${a}n.\n${b} ${less ? 'less' : 'more'} than that is ${a}n ${s} ${b}.`, { choiceOnly: true }); },
      L => { const a = int(2, lv(L, 5, 9, 9)), c = int(2, 9), b = L === 3 ? int(2, 5) : 1, s = L > 1 && Math.random() < 0.5 ? '−' : '+'; return txt(`Expand the brackets: ${a}(${coef(b)}x ${s} ${c})`, `${a * b}x ${s} ${a * c}`, [`${a * b}x ${s} ${c}`, `${coef(b)}x ${s} ${a * c}`, `${a * b}x ${s} ${a * c + a}`, `${a + b}x ${s} ${a * c + 1}`, `${a * b + 1}x ${s} ${a * c}`], `Multiply everything inside the brackets by ${a}.\n${a} × ${coef(b)}x is ${a * b}x\n${a} × ${c} = ${a * c}`, { choiceOnly: true }); },
      L => { const x = int(3, lv(L, 10, 15, 25)), d = int(1, lv(L, 5, 9, 15)), P = 4 * x + 2 * d; return num(`A rectangle is x cm wide and (x + ${d}) cm long. Its perimeter is ${P} cm. What is x?`, x, [x + d, (P - d) / 4, x + 1, P / 4], `The four sides add up to 4x + ${2 * d}.\n${P} − ${2 * d} = ${4 * x}\n${4 * x} ÷ 4 = ${x}`); },
      L => { const a = int(2, lv(L, 5, 9, 12)), i = int(3, lv(L, 10, 12, 20)), b = int(1, a * i - 1 > 20 ? 20 : a * i - 1), o = a * i - b; return L === 1
        ? num(`A function machine multiplies by ${a}, then subtracts ${b}. If ${i} goes in, what comes out?`, o, [a * i + b, a * i, o + a, Math.abs(i - b) * a], `${i} × ${a} = ${a * i}\n${a * i} − ${b} = ${o}`)
        : num(`A function machine multiplies by ${a}, then subtracts ${b}. If ${o} comes out, what went in?`, i, [o * a - b, o, i + 1, o + b], `Go backwards and do the opposite.\n${o} + ${b} = ${a * i}\n${a * i} ÷ ${a} = ${i}`); },
      L => { const s = int(2, lv(L, 9, 15, 30)), c = int(2, lv(L, 9, 15, 30)), k = lv(L, 2, 3, 3), ask = L === 3; return num(`★ and ● stand for numbers.\n${some(k, () => '★').join(' + ')} + ● = ${k * s + c}\n★ + ● = ${s + c}\nWhat is ${ask ? '●' : '★'}?`, ask ? c : s, [ask ? s : c, (k - 1) * s, s + c, s + 1], `The first line has ${k - 1} more ★ than the second.\n${k * s + c} − ${s + c} = ${(k - 1) * s}\nSo ★ = ${s}${ask ? ` and ● = ${s + c} − ${s} = ${c}` : ''}`); }
    ],
    sequences: [
      L => { const t = [int(1, lv(L, 4, 9, 20)), int(2, lv(L, 5, 12, 30))]; while (t.length < 6) t.push(t[t.length - 1] + t[t.length - 2]); return num(`What comes next?\n${t.slice(0, 5).join(', ')}, ?`, t[5], [2 * t[4] - t[3], t[4] * 2, t[5] + 1, t[5] - 1], `Each number is the sum of the two before it.\n${t[3]} + ${t[4]} = ${t[5]}`); },
      L => { const a = int(1, 20), d = int(2, lv(L, 5, 9, 12)), e = int(1, 6), b = int(3 * e + 1, 40), t = [a, b, a + d, b - e, a + 2 * d, b - 2 * e], first = Math.random() < 0.5, v = first ? a + 3 * d : b - 2 * e, s = first ? t : t.slice(0, 5); return num(`Two sequences take turns here. What comes next?\n${s.join(', ')}, ?`, v, [s[s.length - 1] + d, v + 1, v + d, v - 1, v + 2], `Look at every other number.\n${first ? `${a}, ${a + d}, ${a + 2 * d} goes up by ${d}: ${a + 2 * d} + ${d} = ${v}` : `${b}, ${b - e} goes down by ${e}: ${b - e} − ${e} = ${v}`}`); },
      L => { const d = int(...lv(L, [4, 6], [6, 9], [7, 12])), c = int(1, d - 1), t = i => d * i + c, v = t(int(...lv(L, [8, 15], [12, 30], [20, 60]))); return txt(`A sequence begins ${[0, 1, 2, 3].map(t).join(', ')}, …\nWhich of these numbers is also in it?`, String(v), shuffle(some(d - 1, i => v + i + 1).concat(some(d - 1, i => v - i - 1))).map(String), `The numbers go up in ${d}s from ${c}, so take away ${c} and see if ${d} divides exactly.\n${v} − ${c} = ${v - c}\n${v - c} ÷ ${d} = ${(v - c) / d}`, { choiceOnly: true }); },
      L => { const [s, k] = pick([['triangles', 3], ['squares', 4], ['hexagons', 6], ['pentagons', 5]]), n = int(...lv(L, [5, 8], [10, 25], [30, 80])), v = (k - 1) * n + 1; return L === 3
        ? num(`Matchsticks make a row of ${s}, each sharing a side with the next. 1 uses ${k} sticks and 2 use ${2 * k - 1}. How many ${s} can be made with ${v} sticks?`, n, [n + 1, n - 1, n + 2, n - 2], `Every extra shape adds ${k - 1} sticks, so n shapes use ${k - 1}n + 1.\n${v} − 1 = ${v - 1}\n${v - 1} ÷ ${k - 1} = ${n}`)
        : num(`Matchsticks make a row of ${s}, each sharing a side with the next. 1 uses ${k} sticks and 2 use ${2 * k - 1}. How many sticks are needed for ${n}?`, v, [k * n, (k - 1) * n, k * n + 1, v + k - 1], `The first uses ${k} and each of the other ${n - 1} adds ${k - 1}.\n${k} + ${n - 1} × ${k - 1} = ${v}`); },
      L => { const c = L === 1 ? 0 : int(1, 9), s = int(1, lv(L, 3, 5, 8)), t = i => (s + i) ** 2 + c, v = t(4); return num(`What comes next?\n${[0, 1, 2, 3].map(t).join(', ')}, ?`, v, [t(3) + t(3) - t(2), v + 1, v - 1, v + 2], `These are square numbers${c ? ` with ${c} added` : ''}.\n${s + 4} × ${s + 4}${c ? ` + ${c}` : ''} = ${v}`); }
    ],
    angles: [
      L => { let a; do { a = some(3, () => int(8, 26) * 5 + (L === 3 ? int(0, 4) : 0)); } while (360 - sum(a) < 30 || 360 - sum(a) > 170); const x = 360 - sum(a); return num(`Three angles of a quadrilateral are ${a[0]}°, ${a[1]}° and ${a[2]}°. What is the fourth angle?`, x, [Math.abs(180 - x), x + 10, x - 10, sum(a)], `Angles in a quadrilateral add up to 360°.\n360 − ${a.join(' − ')} = ${x}°`, { suf: '°' }); },
      L => { const n = lv(L, 2, 3, 4); let a; do { a = some(n, () => int(6, 30) * 5 + (L > 1 ? int(0, 4) : 0)); } while (360 - sum(a) < 25); const x = 360 - sum(a); return num(`${n + 1} angles meet at a point and make a full turn. ${n === 2 ? 'Two' : n === 3 ? 'Three' : 'Four'} of them are ${a.map(v => v + '°').join(', ')}. What is the other angle?`, x, [Math.abs(180 - x), x + 10, x - 10, sum(a)], `Angles around a point add up to 360°.\n360 − ${a.join(' − ')} = ${x}°`, { suf: '°' }); },
      L => { const D = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], s = L === 1 ? 2 * int(0, 3) : int(0, 7), k = L === 1 ? 2 * int(1, 3) : int(1, 7), cw = Math.random() < 0.5, at = i => D[(i + 16) % 8], e = cw ? s + k : s - k; return txt(`${pick(NAMES)} faces ${D[s]} and turns ${k * 45}° ${cw ? 'clockwise' : 'anticlockwise'}. Which direction is that now?`, at(e), [at(cw ? s - k : s + k), at(e + 1), at(e - 1), at(e + 4), at(e + 2), at(e - 2)], `Each step between the 8 compass directions is 45°.\n${k * 45} ÷ 45 = ${k} steps ${cw ? 'clockwise' : 'anticlockwise'} from ${D[s]} is ${at(e)}.`, { choiceOnly: true }); },
      L => { if (L === 1) { const kinds = ['acute angle', 'right angle', 'obtuse angle', 'straight line', 'reflex angle'], i = pick([0, 2, 4, 0, 2, 4, 1]), d = [int(5, 85), 90, int(95, 175), 180, int(185, 355)][i]; return txt(`What do we call an angle of ${d}°?`, kinds[i], kinds, 'Acute is less than 90°, right is exactly 90°, obtuse is between 90° and 180°, and reflex is more than 180°.', { choiceOnly: true }); } const n = pick(lv(L, [], [4, 5, 6, 8, 9, 10], [5, 6, 8, 9, 10, 12, 15])), e = 360 / n, inside = L === 3; return num(inside ? `Each interior angle of a regular polygon is ${180 - e}°. How many sides does it have?` : `Each exterior angle of a regular polygon is ${e}°. How many sides does it have?`, n, [n + 1, n - 1, n + 2, n - 2], `${inside ? `Exterior angle: 180 − ${180 - e} = ${e}\n` : ''}Exterior angles always add up to 360°.\n360 ÷ ${e} = ${n}`); },
      () => { const f = [['trapezium', 'exactly one pair of parallel sides'], ['rhombus', 'four equal sides but no right angles'], ['kite', 'two pairs of equal sides that are next to each other, but no parallel sides'], ['parallelogram', 'two pairs of parallel sides, but no right angles and sides that are not all equal'], ['rectangle', 'four right angles, but sides that are not all equal'], ['square', 'four equal sides and four right angles']], s = pick(f); return txt(`Which quadrilateral has ${s[1]}?`, s[0], shuffle(f).map(x => x[0]), `A ${s[0]} has ${s[1]}.`, { choiceOnly: true }); }
    ],
    area: [
      L => { const w = int(3, lv(L, 9, 12, 18)), l = w + int(1, lv(L, 6, 12, 20)), per = Math.random() < 0.5; return per
        ? num(`A rectangle has a perimeter of ${2 * (l + w)} cm. It is ${w} cm wide. How long is it?`, l, [2 * (l + w) - w, l + w, 2 * l, l + 1], `Length + width is half the perimeter: ${2 * (l + w)} ÷ 2 = ${l + w}\n${l + w} − ${w} = ${l} cm`, { suf: ' cm' })
        : num(`A rectangle has an area of ${l * w} cm². It is ${w} cm wide. How long is it?`, l, [l * w - w, l + 1, l - 1, l * 2], `Length = area ÷ width\n${l * w} ÷ ${w} = ${l} cm`, { suf: ' cm' }); },
      L => { const b = int(5, lv(L, 12, 18, 28)), h = int(3, lv(L, 9, 12, 20)), s = h + int(1, 3); return num(`A parallelogram has a base of ${b} cm, a sloping side of ${s} cm and a perpendicular height of ${h} cm. What is its area?`, b * h, [b * s, 2 * (b + s), b * h / 2, b * h + b], `Area = base × perpendicular height. Ignore the sloping side.\n${b} × ${h} = ${b * h} cm²`, { suf: ' cm²' }); },
      L => { const h = int(4, lv(L, 8, 12, 20)), w = h + int(1, 8), t = lv(L, 1, int(1, 2), int(2, 4)), W = w + 2 * t, H = h + 2 * t, v = W * H - w * h; return num(`A garden is ${w} m long and ${h} m wide. A path ${t} m wide goes all the way around the outside. What is the area of the path?`, v, [(w + t) * (h + t) - w * h, W * H, w * h, 2 * (w + h) * t], `With the path it measures ${W} m by ${H} m.\n${W} × ${H} = ${W * H}\n${w} × ${h} = ${w * h}\n${W * H} − ${w * h} = ${v} m²`, { suf: ' m²' }); },
      L => { const a = int(2, lv(L, 6, 8, 12)), b = int(2, lv(L, 6, 8, 12)), c = int(2, lv(L, 6, 6, 10)); return L === 1
        ? num(`What is the total surface area of a cube with edges of ${a} cm?`, 6 * a * a, [a ** 3, 4 * a * a, a * a, 12 * a], `One face is ${a} × ${a} = ${a * a}\nA cube has 6 faces: 6 × ${a * a} = ${6 * a * a} cm²`, { suf: ' cm²' })
        : num(`What is the total surface area of a cuboid measuring ${a} cm by ${b} cm by ${c} cm?`, 2 * (a * b + b * c + a * c), [a * b * c, a * b + b * c + a * c, 4 * (a + b + c), 2 * (a * b + b * c)], `The three different faces are ${a * b}, ${b * c} and ${a * c} cm².\nThere are two of each: 2 × (${a * b} + ${b * c} + ${a * c}) = ${2 * (a * b + b * c + a * c)} cm²`, { suf: ' cm²' }); },
      L => { const s = int(2, lv(L, 2, 4, 5)), n = some(3, () => int(2, lv(L, 4, 6, 8))), v = n[0] * n[1] * n[2]; return num(`How many cubes with edges of ${s} cm fit exactly into a box measuring ${n.map(x => x * s + ' cm').join(' by ')}?`, v, [v * s, v * s ** 3, v * s * s, sum(n), v + n[0]], `Along each edge you can fit ${n.join(', ')} cubes.\n${n.join(' × ')} = ${v}`); }
    ],
    measure: [
      L => { const k = int(2, lv(L, 6, 12, 25)), toKm = Math.random() < 0.5, a = toKm ? 5 * k : 8 * k, v = toKm ? 8 * k : 5 * k; return num(`5 miles is about 8 km. About how many ${toKm ? 'km is ' + a + ' miles' : 'miles is ' + a + ' km'}?`, v, [a + 3, a * 2, v + 5, v - 5, a], `${a} ÷ ${toKm ? 5 : 8} = ${k}\n${k} × ${toKm ? 8 : 5} = ${v}`, { suf: toKm ? ' km' : ' miles' }); },
      L => { const [c, h] = pick([['New York', -5], ['Tokyo', 9], ['Dubai', 4], ['Los Angeles', -8], ['Beijing', 8]]), f = L === 1 ? 0 : int(2, 11) * (L === 3 ? 60 : 30), t = int(L === 1 && h < 0 ? 10 : 8, L === 1 ? 13 : 20) * 60 + int(0, 11) * 5, at = m => clock((m + 2880) % 1440), v = t + f + h * 60; return txt(`${c} is ${Math.abs(h)} hours ${h > 0 ? 'ahead of' : 'behind'} London. ${f ? `A video call starts at ${clock(t)} London time, and a recording is posted ${f} minutes later. What is the time in ${c} when it is posted?` : `When it is ${clock(t)} in London, what time is it in ${c}?`}`, at(v), [at(t + f - h * 60), at(v + 60), at(v - 60), at(v + 30), at(v + 120)], `${f ? `London time when posted: ${at(t + f)}\n` : ''}${h > 0 ? 'Add' : 'Take away'} ${Math.abs(h)} hours: ${at(v)}`, { exact: true, hint: 'Type a 24-hour time like 14:35' }); },
      L => { const g = pick(lv(L, [10, 15, 20], [12, 18, 25], [14, 22, 35])), s = int(7, 9) * 60 + 5 * int(0, 6), k = int(2, lv(L, 3, 5, 8)), r = int(1, g - 1), w = g - r; return num(`Buses leave every ${g} minutes, starting at ${clock(s)}. ${pick(NAMES)} reaches the stop at ${clock(s + k * g + r)}. How many minutes is the wait for the next bus?`, w, [r, g, w + 1, w + 2, w - 1], `Count on in ${g}s from ${clock(s)}. The next bus is at ${clock(s + (k + 1) * g)}.\nFrom ${clock(s + k * g + r)} to ${clock(s + (k + 1) * g)} is ${w} minutes.`, { suf: ' min' }); },
      L => { const m = pick(['January', 'March', 'May', 'July', 'August', 'October', 'December']), a = int(1, 9), n = int(...lv(L, [8, 13], [10, 21], [15, 21])), i = int(0, 6), back = L === 3 && Math.random() < 0.5, v = DAYS[(i + (back ? -n : n) + 70) % 7], from = back ? a + n : a, to = back ? a : a + n; return txt(`${from} ${m} is a ${DAYS[i]}. What day of the week is ${to} ${m} in the same year?`, v, shuffle(DAYS), `${n} days ${back ? 'earlier' : 'later'} is ${Math.floor(n / 7)} full week${n > 13 ? 's' : ''} and ${n % 7} day${n % 7 === 1 ? '' : 's'}.\n${n % 7 ? `Count ${back ? 'back' : 'on'} ${n % 7} from ${DAYS[i]}: ${v}` : `It is the same day: ${v}`}`, { choiceOnly: true }); },
      L => { const n = int(...lv(L, [2, 6], [6, 15], [12, 36])), g = 50 * int(3, 17), v = n * g / 1000; return num(`A box holds ${n} tins. Each tin weighs ${g} g. What is the total weight of the tins in kilograms?`, v, [v * 10, v / 10, v * 100, v + 1], `${n} × ${g} = ${fmt(n * g)} g\n${fmt(n * g)} ÷ 1,000 = ${fmt(v)} kg`, { suf: ' kg', whole: false }); }
    ],
    data: [
      L => { const s = shuffle(some(lv(L, 12, 20, 40), i => i + 2)).slice(0, 5), a = shuffle([s[0], s[0], s[0], s[1], s[1], s[2], s[3], s[4]]); return num(`What is the mode of these numbers?\n${a.join(', ')}`, s[0], [s[1], s[2], s[3], s[4]], `The mode is the number that appears most often.\n${s[0]} appears 3 times.`); },
      L => { const g = [int(5, lv(L, 15, 30, 60)), int(5, lv(L, 15, 30, 60))], b = [int(5, lv(L, 15, 30, 60)), int(5, lv(L, 15, 30, 60))], tot = sum(g) + sum(b), rows = [['', 'Swimming', 'Football', 'Total'], ['Year 5', g[0], g[1], sum(g)], ['Year 6', L === 1 ? '?' : '', L === 1 ? b[1] : '?', L === 1 ? sum(b) : ''], ['Total', L === 1 ? '' : g[0] + b[0], '', tot]]; if (L === 1) return num('The table shows the sport each pupil chose. What number should replace the question mark?', b[0], [sum(b), b[1], b[0] + 1, b[0] + 2, sum(b) + b[1]], `Year 6 total minus Year 6 football:\n${sum(b)} − ${b[1]} = ${b[0]}`, { svg: tableSvg(rows) }); const f = tot - g[0] - b[0]; return num('The table shows the sport each pupil chose. What number should replace the question mark?', b[1], [f, sum(b), b[0], b[1] + 1, b[1] + 2], `Football total: ${tot} − ${g[0] + b[0]} = ${f}\nTake away Year 5 football: ${f} − ${g[1]} = ${b[1]}`, { svg: tableSvg(rows) }); },
      L => { const n = L === 1 ? 6 : int(8, lv(L, 6, 12, 20)), k = int(2, n - 2), e = pick([['an even number', x => x % 2 === 0], ['a number greater than ' + k, x => x > k], ['a multiple of 3', x => x % 3 === 0], ['a prime number', x => x > 1 && some(x, i => i + 1).filter(i => x % i === 0).length === 2], ['a factor of ' + n, x => n % x === 0]]), hit = some(n, i => i + 1).filter(e[1]), c = hit.length; return fracQ(`${L === 1 ? 'A fair dice is rolled' : `A fair spinner has equal sections numbered 1 to ${n}. It is spun`} once. What is the probability of getting ${e[0]}?`, c, n, [[n - c, n], [1, n]].concat(shuffle(some(n - 1, i => [i + 1, n]))), `The numbers that work are ${hit.join(', ')}: ${c} out of ${n}.\n${c}/${n}${simp(c, n)}`); },
      L => { const d = int(3, lv(L, 6, 10, 12)), n = L === 1 ? 1 : top(d), k = int(4, lv(L, 12, 20, 30)), lose = L === 3; return num(`The probability of winning a game is ${n}/${d}. If it is played ${d * k} times, about how many ${lose ? 'losses' : 'wins'} would you expect?`, (lose ? d - n : n) * k, [(lose ? n : d - n) * k, k, d, (lose ? d - n : n) * k + d], `${lose ? `The probability of losing is ${d - n}/${d}.\n` : ''}${d * k} ÷ ${d} = ${k}\n${k} × ${lose ? d - n : n} = ${(lose ? d - n : n) * k}`); },
      L => { const k = pick(lv(L, [2, 10], [4, 6, 20], [8, 12, 50])), h = some(3, () => int(3, 11)), days = ['Friday', 'Saturday', 'Sunday'], v = h.map(x => x * k / 2), i = int(0, 2), all = L > 1, ans = all ? sum(v) : v[i]; return num(`Each ● stands for ${k} ice creams sold, and ◐ stands for half as many.\n${days.map((d, j) => `${d}: ${'●'.repeat(Math.floor(h[j] / 2))}${h[j] % 2 ? '◐' : ''}`).join('\n')}\nHow many were sold ${all ? 'altogether' : 'on ' + days[i]}?`, ans, [ans + k / 2, ans - k / 2, ans + k, ans - k], all ? `${days.map((d, j) => `${d}: ${v[j]}`).join(', ')}\n${v.join(' + ')} = ${ans}` : `${fmt(h[i] / 2)} × ${k} = ${ans}`); }
    ],
    coords: [
      L => { const [x, y] = nz(L), dx = int(1, 4), dy = int(1, 4) * (L > 1 ? pick([1, -1]) : 1), m = [x + dx, y + dy]; return txt(`A is at ${pt(x, y)} and B is at ${pt(x + 2 * dx, y + 2 * dy)}. What are the coordinates of the point halfway between them?`, pt(...m), [pt(m[1], m[0]), pt(m[0] + 1, m[1]), pt(m[0], m[1] + 1), pt(2 * dx, 2 * dy), pt(m[0] - 1, m[1]), pt(m[0], m[1] - 1), pt(m[0] + 1, m[1] + 1)], `Halfway from ${fmt(x)} to ${fmt(x + 2 * dx)} is ${fmt(m[0])}.\nHalfway from ${fmt(y)} to ${fmt(y + 2 * dy)} is ${fmt(m[1])}.`, { hint: 'Type like (3, -2)' }); },
      L => { const lo = L === 1 ? 0 : -5; let a, b, dx, dy; do { a = [int(lo, 5), int(lo, 5)]; b = [int(lo, 5), int(lo, 5)]; dx = b[0] - a[0]; dy = b[1] - a[1]; } while (!dx || !dy || Math.abs(dx) === Math.abs(dy)); const say = (p, q) => `${Math.abs(p)} ${p > 0 ? 'right' : 'left'}, ${Math.abs(q)} ${q > 0 ? 'up' : 'down'}`; return txt('Which move takes point A to point B?', say(dx, dy), [say(-dx, -dy), say(dy, dx), say(dx, -dy), say(-dx, dy)], `Start at A ${pt(...a)} and count squares to B ${pt(...b)}.\nThat is ${say(dx, dy)}.`, { choiceOnly: true, svg: gridSvg([[...a, 'A'], [...b, 'B']]) }); },
      L => { const lo = L === 1 ? 0 : -6, x = int(lo, 2), y = int(lo, 2), w = int(2, lv(L, 6, 8, 12)), h = int(2, lv(L, 6, 8, 12)), per = Math.random() < 0.5; return num(`A rectangle has corners at ${pt(x, y)}, ${pt(x + w, y)}, ${pt(x + w, y + h)} and ${pt(x, y + h)}. What is its ${per ? 'perimeter in units' : 'area in square units'}?`, per ? 2 * (w + h) : w * h, [per ? w * h : 2 * (w + h), w + h, per ? 2 * (w + h) + 2 : w * h + w, per ? 2 * (w + h) - 2 : w * h + h], `It is ${w} units wide and ${h} units tall.\n${per ? `${w} + ${h} + ${w} + ${h} = ${2 * (w + h)}` : `${w} × ${h} = ${w * h}`}`); },
      L => { const same = int(L === 1 ? 1 : -9, 9), a = int(L === 1 ? 1 : -12, L === 1 ? 6 : -1), d = int(4, lv(L, 9, 15, 25)), b = a + d, across = Math.random() < 0.5, p = v => (across ? pt(v, same) : pt(same, v)); return num(`How many units apart are the points ${p(a)} and ${p(b)}?`, d, [Math.abs(a + b), Math.abs(b), d + 1, d - 1], `The ${across ? 'second' : 'first'} number is the same, so count from ${fmt(a)} to ${fmt(b)}.\nThat is ${d} units.`); },
      L => { const a = L === 1 ? 1 : int(2, lv(L, 1, 3, 5)), c = int(1, 9), x = int(L === 3 ? -4 : 1, 6), y = a * x + c; return txt(`Which of these points lies on the line y = ${coef(a)}x + ${c}?`, pt(x, y), [pt(x, y + 1), pt(x, y - 1), pt(x + 1, y), pt(x + 2, y + 1), pt(x - 1, y)], `Put the first number in as x and see if you get the second.\n${a} × ${fmt(x)} + ${c} = ${fmt(y)}`, { choiceOnly: true }); }
    ],
    words: [
      L => { const s = int(2, lv(L, 8, 15, 30)), c = int(2, lv(L, 8, 15, 30)), h = s + c, l = 4 * s + 2 * c; return num(`A farm has chickens and sheep. There are ${h} heads and ${l} legs altogether. How many sheep are there?`, s, [c, l / 4, h / 2, s + 1, s - 1], `If all ${h} were chickens there would be ${h} × 2 = ${2 * h} legs.\nThere are ${l} − ${2 * h} = ${2 * s} extra legs, and each sheep has 2 extra.\n${2 * s} ÷ 2 = ${s}`); },
      L => { const o = L === 3 ? int(2, 6) : 0, r = int(3, lv(L, 9, 15, 20)), t = int(4, lv(L, 12, 20, 30)), i = r + o; return num(`A tap fills a tank at ${i} litres per minute${o ? `, but ${o} litres per minute leak out` : ''}. The empty tank holds ${r * t} litres. How long does it take to fill?`, t, [t + 1, t - 1, t + o, t * 2, r], `${o ? `Each minute the tank gains ${i} − ${o} = ${r} litres.\n` : ''}${r * t} ÷ ${r} = ${t} minutes`, { suf: ' min' }); },
      L => { const k = lv(L, 3, 3, 5), step = L === 2 ? 2 : 1, m = int(5, lv(L, 15, 40, 60)), S = k * m, half = (k - 1) / 2 * step, kind = step === 1 ? 'consecutive numbers' : `consecutive ${m % 2 ? 'odd' : 'even'} numbers`; return num(`${k === 3 ? 'Three' : 'Five'} ${kind} add up to ${S}. What is the largest of them?`, m + half, [m, m - half, m + half + step, S / k + k], `The middle number is ${S} ÷ ${k} = ${m}\nThe largest is ${m} + ${half} = ${m + half}`); },
      L => { const d = int(2, lv(L, 5, 8, 12)), n = int(5, lv(L, 10, 20, 40)), ring = L > 1 && Math.random() < 0.4; return num(ring ? `Trees are planted ${d} m apart all the way around a circular lake. The distance around the lake is ${d * n} m. How many trees are there?` : `Fence posts are placed ${d} m apart in a straight line ${d * n} m long, with a post at each end. How many posts are there?`, ring ? n : n + 1, [ring ? n + 1 : n, n - 1, n + 2, d * n], ring ? `In a loop there are as many trees as gaps.\n${d * n} ÷ ${d} = ${n}` : `There are ${d * n} ÷ ${d} = ${n} gaps.\nThere is one more post than there are gaps: ${n} + 1 = ${n + 1}`); },
      L => { const a = int(8, lv(L, 15, 25, 40)), n = int(2, 6), m = int(2, lv(L, 5, 8, 12)), b = int(6, lv(L, 15, 30, 45)), P = a * n + m * b; return num(`A book has ${P} pages. ${pick(NAMES)} reads ${a} pages a day for ${n} days, then finishes the rest in ${m} days, reading the same amount each day. How many pages a day is that?`, b, [m * b, a, b + 1, b + 2, b - 1], `Already read: ${a} × ${n} = ${a * n}\nLeft: ${P} − ${a * n} = ${m * b}\n${m * b} ÷ ${m} = ${b}`); }
    ]
  };
  TOPICS.forEach(t => t.gens.push(...MORE[t.id]));

  // Build n questions, spreading them across topics and generators.
  function build(topicIds, level, n) {
    const topics = TOPICS.filter(t => topicIds.includes(t.id));
    const seen = new Set(), out = [], decks = {};
    let order = [], tries = 0;
    while (out.length < n && tries++ < n * 60) {
      if (!order.length) order = shuffle(topics);
      const t = order.pop();
      if (!decks[t.id] || !decks[t.id].length) decks[t.id] = shuffle(t.gens);
      const q = decks[t.id].pop()(level), key = q.q + q.svg + (q.choiceOnly ? q.a : '');
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ ...q, topic: t.id, level });
    }
    return out;
  }

  // Marks typed or chosen answers. Equal values count (0.5 = 1/2), unless the
  // question asks for one particular form, such as simplest form.
  const norm = s => String(s).toLowerCase().replace(/[−–]/g, '-').replace(/°c/g, '').replace(/[£,°%()\s]/g, '').replace(/(mph|miles|mile|litres|litre|days|day|min|km|kg|cm|mm|ml|g|m)[²³23]?$/, '');
  function value(s) {
    s = String(s).trim().toLowerCase().replace(/[−–]/g, '-');
    const m = s.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);
    if (m) return +m[3] ? (+(m[1] || 0)) + m[2] / m[3] : NaN;
    const t = norm(s);
    return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? +t : NaN;
  }
  function check(q, given) {
    if (given === null || given === undefined || !String(given).trim()) return false;
    if (given === q.a) return true;
    if (q.options.includes(given) && q.choiceOnly) return false;
    if (/^\(/.test(q.a)) {
      const nums = s => (String(s).replace(/[−–]/g, '-').match(/-?\d+/g) || []).join();
      return nums(given) === nums(q.a);
    }
    if (q.exact) return String(given).replace(/\s/g, '') === q.a.replace(/\s/g, '');
    const a = value(q.a), b = value(given);
    return !isNaN(a) && !isNaN(b) && Math.abs(a - b) < 1e-9;
  }

  root.Quiz = { TOPICS, build, check };
})(typeof window === 'undefined' ? globalThis : window);
