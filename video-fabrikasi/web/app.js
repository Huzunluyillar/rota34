// Fon Krizi — deterministik kare render motoru.
// window.renderAt(t) çağrıldığında sahnenin t anındaki görüntüsü çizilir (zaman tabanlı, rastgelelik tohumlu).
import * as THREE from 'three';
import { RoomEnvironment } from './node_modules/three/examples/jsm/environments/RoomEnvironment.js';

const TL = await (await fetch('timeline.json')).json();
const FX = await (await fetch('fx.json')).json();
const C = {}; for (const k in TL.cues) C[k] = TL.cues[k].t0;
const SC = {}; TL.scenes.forEach(s => SC[s.id] = s);
const S = (id, k) => SC[id].sentences[k].t0;
const DUR = TL.duration;

// ---------- yardımcılar ----------
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const p = (t, a, d) => clamp((t - a) / d);
const lerp = (a, b, k) => a + (b - a) * k;
const E = {
  out: x => 1 - Math.pow(1 - x, 3),
  out5: x => 1 - Math.pow(1 - x, 5),
  inOut: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
  in: x => x * x * x,
  back: x => { const c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); },
  expo: x => x >= 1 ? 1 : 1 - Math.pow(2, -10 * x),
};
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const fmt = n => Math.round(n).toLocaleString('tr-TR');
const fmt1 = n => n.toFixed(1).replace('.', ',');
// giriş/çıkış zarfı: a'da girer, b'de çıkar
const env = (t, a, b, din = .35, dout = .3) => Math.min(E.out(p(t, a, din)), 1 - E.inOut(p(t, b, dout)));
const count = (t, name, target) => { const c = FX.counts[name]; return target * E.expo(p(t, c.t, c.dur)); };

function el(parent, cls, html = '', style = '') {
  const d = document.createElement('div'); d.className = cls; d.innerHTML = html; if (style) d.style.cssText = style; parent.appendChild(d); return d;
}
function st(e, o = 1, x = 0, y = 0, s = 1, extra = '', blur = 0) {
  e.style.opacity = o.toFixed(3);
  e.style.visibility = o <= 0.002 ? 'hidden' : 'visible';
  e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) ${extra} scale(${typeof s === 'number' ? s.toFixed(4) : s})`;
  e.style.filter = blur > 0.05 ? `blur(${blur.toFixed(1)}px)` : 'none';
}
// standart "patlayarak gir" animasyonu
function pop(e, t, a, b, { dy = 40, s0 = .85, din = .4, dout = .28, extra = '' } = {}) {
  const k = p(t, a, din), o = env(t, a, b, din * .6, dout);
  st(e, o, 0, (1 - E.out(k)) * dy - (1 - o) * 0, lerp(s0, 1, E.back(k)), extra, (1 - E.out(k)) * 8);
}

// ---------- sarsıntı & flaş ----------
const impacts = FX.events.filter(e => e.type === 'impact');
function shake(t) {
  let x = 0, y = 0, r = 0, f = 0;
  for (const im of impacts) {
    const d = t - im.t; if (d < 0 || d > 0.9) continue;
    const dec = Math.exp(-d * 7) * im.a;
    x += Math.sin(d * 63 + im.t) * 22 * dec; y += Math.cos(d * 57 + im.t * 2) * 18 * dec; r += Math.sin(d * 41) * .5 * dec;
    f = Math.max(f, Math.exp(-d * 14) * im.a * .55);
  }
  return { x, y, r, f };
}

// ---------- sahne kökleri ----------
const ROOT = document.getElementById('scenes');
const scenes = {};
for (const s of TL.scenes) scenes[s.id] = el(ROOT, 'scene');
const sceneVis = (t, id) => {
  const s = SC[id]; const k = env(t, s.t0 - .06, s.t1 - .18, .26, .3);
  return k;
};
const chapter = (root, num, txt) => el(root, 'chapter abs', `${num}<span>${txt}</span>`);
const src = (root, html) => el(root, 'src abs', html);

// ============ 1. HOOK ============
const H = scenes.hook;
const hDate = el(H, 'abs center anton', '15 EYLÜL', 'top:300px;font-size:200px;color:#fff;text-shadow:0 0 50px rgba(255,59,59,.5),0 10px 0 #000');
const hBar = el(H, 'abs', '', 'left:300px;width:480px;top:500px;height:14px;background:var(--red);transform-origin:left;box-shadow:0 0 30px var(--red)');
const hYear = el(H, 'abs center mono', '2026', 'top:530px;font-size:40px;font-weight:700;letter-spacing:22px;color:var(--mute)');
const hNum = el(H, 'abs center bigN', '0', 'top:570px;font-size:240px');
const hLbl = el(H, 'abs center lbl', 'YATIRIMCI', 'top:800px');
const hLock = el(H, 'abs', `<svg width="180" height="207" viewBox="0 0 200 230">
  <g id="shk"><path d="M50 110 V70 a50 50 0 0 1 100 0 V110" fill="none" stroke="#e8ecf4" stroke-width="22" stroke-linecap="round"/></g>
  <rect id="lbody" x="20" y="100" width="160" height="125" rx="26" fill="#e8ecf4"/>
  <circle cx="100" cy="152" r="16" fill="#06080d"/><rect x="92" y="156" width="16" height="36" rx="6" fill="#06080d"/></svg>`, 'left:450px;top:880px;width:180px;height:207px');
const hStamp = el(H, 'abs stamp', 'KİLİTLENDİ', 'left:330px;top:905px;font-size:100px');
src(H, '<b>Kaynak:</b> Hükümet ortak açıklaması (26.11.2026) · Vikipedi');
const shk = hLock.querySelector('#shk'), lbody = hLock.querySelector('#lbody');
function hook(t) {
  const k = p(t, 0.04, .3);
  st(hDate, 1, 0, 0, lerp(2.4, 1, E.expo(k)), '', (1 - k) * 14);
  hBar.style.transform = `scaleX(${E.out(p(t, .25, .5)).toFixed(3)})`;
  st(hYear, E.out(p(t, .5, .4)), 0, (1 - E.out(p(t, .5, .4))) * 20);
  const kn = p(t, C.investors - .12, .3);
  st(hNum, E.out(kn), 0, (1 - E.out(kn)) * 60, lerp(.7, 1, E.back(kn)));
  hNum.textContent = fmt(count(t, 'investors', 455000));
  st(hLbl, E.out(p(t, C.investors + .3, .4)), 0, (1 - E.out(p(t, C.investors + .3, .4))) * 30);
  const kl = p(t, C.lock - 1.1, .4);
  st(hLock, E.out(kl), 0, (1 - E.out(kl)) * 50, lerp(.6, 1, E.back(kl)));
  const close = E.in(p(t, C.lock - .14, .14));
  shk.setAttribute('transform', `translate(0 ${(-38 * (1 - close)).toFixed(1)})`);
  const red = p(t, C.lock, .05);
  lbody.setAttribute('fill', red > 0 ? '#ff3b3b' : '#e8ecf4');
  const ks = p(t, C.lock + .1, .22);
  st(hStamp, ks > 0 ? 1 : 0, 0, 0, lerp(2.2, 1, E.expo(ks)), 'rotate(-8deg)');
  // kilit kapanınca kilit simgesi yana kayar, damga ortaya
  if (t > C.lock) { st(hLock, 1, -330 * E.out(p(t, C.lock + .05, .3)), 0, 1 - .1 * E.out(p(t, C.lock + .05, .3))); }
}

// ============ 2. BAŞLIK ============
const T = scenes.title;
const tWrap = el(T, 'abs', '', 'left:0;right:0;top:290px;height:600px;transform-origin:50% 0');
const tFon = el(tWrap, 'abs center anton', 'FON', 'top:0;font-size:330px;color:#fff;text-shadow:6px 0 0 rgba(255,59,59,.85),-6px 0 0 rgba(76,141,255,.6),0 14px 0 #000');
const tKriz = el(tWrap, 'abs center anton', 'KRİZİ', 'top:290px;font-size:330px;color:var(--red);text-shadow:0 0 70px rgba(255,59,59,.55),0 14px 0 #000');
const tTag = el(tWrap, 'abs tag', '2026', 'left:760px;top:40px;color:var(--gold);transform-origin:center');
const tSub = el(T, 'abs center sub', 'Son yılların en büyük fon skandalı', 'top:930px');
const qs = ['NE OLDU?', 'KİM KAYBETTİ?', 'NEDEN KAPANMIYOR?'].map((q, i) =>
  el(T, 'abs qrow', `<div class="n">0${i + 1}</div><div class="t">${q}</div>`, `top:${700 + i * 128}px`));
function title(t) {
  const t0 = SC.title.t0;
  const g = p(t, t0, .5);
  const gl = (1 - g) * (Math.sin(t * 90) > 0 ? 1 : -1);
  const shrink = E.inOut(p(t, C.q1 - .45, .45));
  st(tWrap, 1, 0, -40 * shrink, lerp(1, .62, shrink));
  st(tFon, E.out(g), gl * 40, (1 - E.out(g)) * -80, lerp(1.3, 1, E.out(g)));
  st(tKriz, E.out(p(t, t0 + .12, .5)), -gl * 40, (1 - E.out(p(t, t0 + .12, .5))) * 80, lerp(1.3, 1, E.out(p(t, t0 + .12, .5))));
  st(tTag, E.out(p(t, t0 + .45, .3)), 0, 0, lerp(2, 1, E.expo(p(t, t0 + .45, .3))), 'rotate(-10deg)');
  const ksub = p(t, C.title - .1, .4);
  st(tSub, E.out(ksub) * (1 - shrink), 0, (1 - E.out(ksub)) * 30);
  ['q1', 'q2', 'q3'].forEach((q, i) => {
    const k = p(t, C[q] - .05, .4);
    const hi = (i === 2 && t > C.q3) ? 1 : 0;
    st(qs[i], E.out(k), (1 - E.out(k)) * 120, 0, 1);
    qs[i].querySelector('.n').style.background = (t > C[q] && (i === 2 || t < C[['q2', 'q3', 'q3'][i]])) ? 'var(--red)' : '#2a3142';
    qs[i].querySelector('.t').style.color = hi || (t > C[q] && t < C[['q2', 'q3', 'q3'][i]]) ? '#fff' : '#9aa3b8';
  });
}

// ============ 3. NE OLDU ============
const W = scenes.what;
chapter(W, '01', 'NE OLDU?');
// A: ödeme akışı borusu
const wA = el(W, 'abs layer');
el(wA, 'abs center sub', 'Hisse değerleri <b style="color:#fff">şişirildiği iddia edilen</b> fonlar', 'top:400px;font-size:42px');
const pipe = el(wA, 'abs', '', 'left:70px;width:940px;top:560px;height:150px;border-radius:75px;background:linear-gradient(180deg,#151b2b,#0b0f19);border:3px solid #ffffff22;overflow:hidden;box-shadow:inset 0 10px 30px rgba(0,0,0,.6)');
const coinsDom = [];
for (let i = 0; i < 9; i++) coinsDom.push(el(pipe, 'abs', '₺', 'top:25px;width:100px;height:100px;border-radius:50%;background:radial-gradient(circle at 35% 30%,#ffe7a1,#ffc53d 45%,#b07a10);color:#5a3a00;font:900 58px Inter;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,.5)'));
el(wA, 'abs mono', 'YATIRIMCI', 'left:80px;top:730px;font-size:26px;color:var(--mute);letter-spacing:3px');
el(wA, 'abs mono', 'İADE', 'right:80px;top:730px;font-size:26px;color:var(--mute);letter-spacing:3px');
const valve = el(wA, 'abs', `<svg width="190" height="190" viewBox="0 0 190 190"><circle cx="95" cy="95" r="88" fill="#ff3b3b"/><path d="M58 58 L132 132 M132 58 L58 132" stroke="#fff" stroke-width="22" stroke-linecap="round"/></svg>`, 'left:445px;top:540px;width:190px;height:190px;filter:drop-shadow(0 0 30px rgba(255,59,59,.7))');
const wStop = el(wA, 'abs center anton', 'ÖDEMELER DURDU', 'top:820px;font-size:150px;color:var(--red);text-shadow:0 0 50px rgba(255,59,59,.45),0 10px 0 #000');
// B: borsa grafiği
const wB = el(W, 'abs layer');
const chartW = 940, chartH = 420;
const pts = []; { const r = rng(7); let v = 100; for (let i = 0; i <= 60; i++) { if (i < 44) v += (r() - .45) * 1.1; else v -= (i < 52 ? 1.15 : .15) + r() * .25; pts.push(v); } }
const vmin = Math.min(...pts) - 1, vmax = Math.max(...pts) + 1;
const X = i => i / 60 * chartW, Y = v => chartH - (v - vmin) / (vmax - vmin) * chartH;
const dPath = pts.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
const dropIdx = 44;
const dArea = `M${X(dropIdx)} ${Y(pts[dropIdx])} ` + pts.slice(dropIdx).map((v, i) => `L${X(dropIdx + i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ') + ` L${X(60)} ${chartH} L${X(dropIdx)} ${chartH} Z`;
const chart = el(wB, 'abs', `<svg width="${chartW}" height="${chartH + 60}" viewBox="0 -10 ${chartW} ${chartH + 70}" overflow="visible">
 <defs><linearGradient id="ga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff3b3b" stop-opacity=".55"/><stop offset="1" stop-color="#ff3b3b" stop-opacity="0"/></linearGradient></defs>
 ${[0, 1, 2, 3, 4].map(i => `<line x1="0" x2="${chartW}" y1="${i * chartH / 4}" y2="${i * chartH / 4}" stroke="#ffffff14" stroke-width="2"/>`).join('')}
 <rect x="${X(dropIdx)}" y="0" width="${X(60) - X(dropIdx)}" height="${chartH}" fill="#ff3b3b" opacity=".07"/>
 <path id="area" d="${dArea}" fill="url(#ga)"/>
 <path id="line" d="${dPath}" fill="none" stroke="#e8ecf4" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/>
 <path id="lineR" d="${'M' + X(dropIdx) + ' ' + Y(pts[dropIdx]) + ' ' + pts.slice(dropIdx).map((v, i) => `L${X(dropIdx + i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ')}" fill="none" stroke="#ff3b3b" stroke-width="9" stroke-linejoin="round" stroke-linecap="round"/>
 <circle id="head" r="14" fill="#ff3b3b"/>
 <text x="${X(dropIdx) + 10}" y="${chartH + 50}" fill="#ff8080" font-family="JBM" font-weight="700" font-size="28" letter-spacing="2">15–16 EYLÜL</text>
 <text x="0" y="${chartH + 50}" fill="#8b93a7" font-family="JBM" font-size="24">temsili grafik</text>
</svg>`, `left:70px;top:590px;width:${chartW}px;height:${chartH + 60}px`);
el(wB, 'abs mono', 'BORSA İSTANBUL', 'left:70px;top:330px;font-size:34px;font-weight:700;letter-spacing:4px');
const crashN = el(wB, 'abs anton', '', 'right:70px;top:310px;font-size:170px;color:var(--red);text-align:right;text-shadow:0 0 50px rgba(255,59,59,.5),0 10px 0 #000');
const crashL = el(wB, 'abs', 'VARAN DÜŞÜŞ · 2 GÜN', 'right:72px;top:480px;font:900 34px Inter;letter-spacing:3px;color:#fff;text-align:right');
const line = chart.querySelector('#line'), lineR = chart.querySelector('#lineR'), area = chart.querySelector('#area'), head = chart.querySelector('#head');
const lineLen = line.getTotalLength(), lineRLen = lineR.getTotalLength();
line.style.strokeDasharray = lineLen; lineR.style.strokeDasharray = lineRLen;
// C: 131 fon (3D küpler + sayaç)
const wC = el(W, 'abs layer');
const fN = el(wC, 'abs anton', '0', 'left:70px;top:300px;font-size:260px;color:var(--red);text-shadow:0 0 60px rgba(255,59,59,.5),0 10px 0 #000');
const fL = el(wC, 'abs', 'FON<br>TASFİYEYE<br>ALINDI', 'left:470px;top:320px;font:900 62px/1.02 Inter;letter-spacing:1px');
const fP = el(wC, 'abs pill', '<span style="color:var(--red)">●</span> 7 portföy yönetim şirketi', 'left:70px;top:560px');
const wSrc = src(W, '<b>Kaynak:</b> Euronews · SPK bültenleri 2026/60-61 · Vikipedi');
function what(t) {
  const sB = S('what', 1), sC = S('what', 2), t1 = SC.what.t1;
  // A
  st(wA, env(t, SC.what.t0, sB - .15, .3, .3));
  const stopK = p(t, C.stop - .65, .65);
  // boru akışı: hız durana kadar yavaşlar; konumu entegre ederek hesapla (sıçrama yok)
  const v0 = 520, tA = SC.what.t0 - .3;
  const tt = Math.max(0, t - tA), tStop0 = C.stop - .65 - tA, dStop = .65;
  let dist;
  if (tt < tStop0) dist = v0 * tt; else { const u = Math.min(tt - tStop0, dStop); dist = v0 * tStop0 + v0 * (u - u * u / (2 * dStop)); }
  coinsDom.forEach((c, i) => { const x = ((dist + i * 130) % 1170) - 130; c.style.transform = `translateX(${x.toFixed(1)}px) rotate(${(x * .25).toFixed(1)}deg)`; });
  const vk = p(t, C.stop - .05, .25);
  st(valve, vk > 0 ? 1 : 0, 0, 0, lerp(2.4, 1, E.expo(vk)));
  st(wStop, E.out(p(t, C.stop + .05, .3)), 0, 0, lerp(1.5, 1, E.expo(p(t, C.stop + .05, .3))));
  // B
  st(wB, env(t, sB - .1, sC - .15, .35, .3));
  const dk = E.inOut(p(t, sB, 1.1));
  line.style.strokeDashoffset = (lineLen * (1 - dk)).toFixed(1);
  const rk = E.out(p(t, C.crash - .35, .9));
  lineR.style.strokeDashoffset = (lineRLen * (1 - rk)).toFixed(1);
  area.style.opacity = rk.toFixed(3);
  const hi = rk > 0 ? Math.min(60, dropIdx + rk * 16) : dk * dropIdx;
  const i0 = Math.floor(hi), fr = hi - i0, hv = lerp(pts[i0], pts[Math.min(60, i0 + 1)], fr);
  head.setAttribute('cx', X(hi).toFixed(1)); head.setAttribute('cy', Y(hv).toFixed(1));
  head.setAttribute('fill', rk > 0 ? '#ff3b3b' : '#e8ecf4');
  const ck = p(t, C.crash - .1, .3);
  st(crashN, E.out(ck), 0, (1 - E.out(ck)) * -30, lerp(1.4, 1, E.expo(ck)));
  crashN.innerHTML = '−<span class="pc">%</span>' + Math.round(count(t, 'crash', 10));
  st(crashL, E.out(p(t, C.crash + .3, .3)), 0, 0);
  // C
  st(wC, env(t, sC - .1, t1 - .2, .35, .3));
  const fk = p(t, C.funds - .1, .3);
  st(fN, E.out(fk), 0, 0, lerp(1.4, 1, E.expo(fk)));
  fN.textContent = Math.round(count(t, 'funds', 131));
  st(fL, E.out(p(t, C.funds + .2, .4)), (1 - E.out(p(t, C.funds + .2, .4))) * 60, 0);
  pop(fP, t, sC + .2, 999);
}

// ============ 4. BİLANÇO ============
const B = scenes.bill;
chapter(B, '02', 'KİM KAYBETTİ?');
const bA = el(B, 'abs layer');
const bCard = el(bA, 'abs card', '', 'left:70px;right:70px;top:340px;height:700px');
el(bA, 'abs center mono', 'HAKSIZ KAZANÇ', 'top:400px;font-size:40px;font-weight:700;letter-spacing:10px;color:var(--mute)');
const gN = el(bA, 'abs center bigN', '0', 'top:480px;font-size:300px');
el(bA, 'abs center anton', 'MİLYAR ₺', 'top:770px;font-size:120px;color:#fff');
el(bA, 'abs center', '<span class="tag" style="color:var(--mute)">ADALET BAKANLIĞI</span>', 'top:930px');
const bB = el(B, 'abs layer');
const R = 200, CIRC = 2 * Math.PI * R;
const ring = el(bB, 'abs', `<svg width="480" height="480" viewBox="0 0 480 480"><circle cx="240" cy="240" r="${R}" fill="none" stroke="#ffffff14" stroke-width="40"/>
  <circle id="arc" cx="240" cy="240" r="${R}" fill="none" stroke="#3ddc97" stroke-width="40" stroke-linecap="round" transform="rotate(-90 240 240)" stroke-dasharray="${CIRC}" stroke-dashoffset="${CIRC}" style="filter:drop-shadow(0 0 18px rgba(61,220,151,.6))"/></svg>`, 'left:300px;top:310px;width:480px;height:480px');
const arc = ring.querySelector('#arc');
const pN = el(bB, 'abs center anton', '%0', 'top:440px;font-size:170px;color:#fff');
el(bB, 'abs center mono', 'YATIRIMCIYA', 'top:610px;font-size:30px;font-weight:700;letter-spacing:6px;color:var(--mute)');
const paidN = el(bB, 'abs center bigN', '0', 'top:820px;font-size:190px');
const paidL = el(bB, 'abs center', '<span style="font:900 46px Inter;letter-spacing:4px">MİLYAR ₺ ÖDENDİ</span>', 'top:1010px');
const bSrc = src(B, '<b>Kaynak:</b> Adalet Bakanı açıklaması · Yılmaz–Şimşek–Gürlek ortak açıklaması (26.11)');
function bill(t) {
  const sB = S('bill', 1), t1 = SC.bill.t1;
  st(bA, env(t, SC.bill.t0 - .05, sB - .15, .35, .3));
  pop(bCard, t, SC.bill.t0, 999, { dy: 80, s0: .9 });
  const gk = p(t, C.gain - .1, .3);
  st(gN, E.out(gk), 0, 0, lerp(1.3, 1, E.expo(gk)));
  gN.textContent = fmt1(count(t, 'gain', 187.6));
  st(bB, env(t, sB - .1, t1 - .2, .35, .3));
  const ak = E.expo(p(t, C.pct98, FX.counts.pct98.dur));
  arc.setAttribute('stroke-dashoffset', (CIRC * (1 - .98 * ak)).toFixed(1));
  pN.innerHTML = '<span class="pc">%</span>' + Math.round(98 * ak);
  pop(ring, t, sB - .05, 999, { dy: 0, s0: .7 });
  st(pN, E.out(p(t, sB, .3)));
  const pk = p(t, C.paid - .1, .3);
  st(paidN, E.out(pk), 0, (1 - E.out(pk)) * 40, lerp(1.3, 1, E.expo(pk)));
  paidN.textContent = fmt(count(t, 'paid', 199));
  st(paidL, E.out(p(t, C.paid + .5, .35)));
}

// ============ 5. SİYASİ FATURA ============
const P = scenes.politics;
chapter(P, '03', 'SİYASİ FATURA');
const pA = el(P, 'abs layer');
const pAsil = el(pA, 'abs center anton', 'ASIL FATURA', 'top:440px;font-size:170px;color:#fff;text-shadow:0 10px 0 #000');
const pSiy = el(pA, 'abs center anton', 'SİYASİ', 'top:620px;font-size:330px;color:var(--red);text-shadow:0 0 80px rgba(255,59,59,.55),0 14px 0 #000');
const pB = el(P, 'abs layer');
el(pB, 'abs center', '<span style="font:900 50px Inter;letter-spacing:4px">AK PARTİ OY ORANI</span>', 'top:320px');
el(pB, 'abs center mono', 'ASAL Araştırma · Eylül → Kasım 2026', 'top:392px;font-size:28px;color:var(--mute)');
const base = 930, maxH = 380, sc = maxH / 36;
const bar1 = el(pB, 'abs', '', `left:190px;width:220px;top:${base}px;height:${33.8 * sc}px;background:linear-gradient(180deg,#e8ecf4,#9aa3b8);border-radius:18px 18px 4px 4px;transform-origin:bottom;margin-top:-${33.8 * sc}px`);
const bar2 = el(pB, 'abs', '', `left:670px;width:220px;top:${base}px;height:${29.7 * sc}px;background:linear-gradient(180deg,#ff5a5a,#a50e22);border-radius:18px 18px 4px 4px;transform-origin:bottom;margin-top:-${29.7 * sc}px;box-shadow:0 0 50px rgba(255,59,59,.35)`);
const v1 = el(pB, 'abs anton', '<span class="pc">%</span>33,8', `left:150px;width:300px;text-align:center;top:${base - 33.8 * sc - 110}px;font-size:96px`);
const v2 = el(pB, 'abs anton', '<span class="pc">%</span>29,7', `left:630px;width:300px;text-align:center;top:${base - 29.7 * sc - 110}px;font-size:96px;color:var(--red)`);
el(pB, 'abs mono', 'EYLÜL', `left:190px;width:220px;text-align:center;top:${base + 14}px;font-size:32px;font-weight:700;letter-spacing:4px`);
el(pB, 'abs mono', 'KASIM', `left:670px;width:220px;text-align:center;top:${base + 14}px;font-size:32px;font-weight:700;letter-spacing:4px;color:var(--red)`);
const dBadge = el(pB, 'abs', '−4,1 PUAN', 'left:412px;top:690px;font:400 54px Anton;color:#fff;background:var(--red);padding:6px 26px;border-radius:14px;transform-origin:center;box-shadow:0 12px 40px rgba(255,59,59,.45)');
const pNote = el(pB, 'abs center', '<span class="pill" style="font-size:34px">Diğer anketler: <b style="color:var(--red)">3–6 puan</b> kayıp</span>', 'top:1010px');
const pC = el(P, 'abs layer');
const n1 = el(pC, 'abs card news', '<div class="d">11 KASIM</div><div class="h">BDDK Başkanı<br>istifa etti</div><div class="s">Hakkında soruşturma izni verildi (26 Kasım)</div>', 'top:340px');
const n2 = el(pC, 'abs card news', '<div class="d">6 KASIM → 24 KASIM</div><div class="h">Eski bir bakan<br>tutuklandı</div><div class="s">Adli kontrolle serbest bırakıldı</div>', 'top:700px');
const pSrc = src(P, '<b>Kaynak:</b> ASAL · GENAR · BirGün · Diken · Vikipedi');
function politics(t) {
  const sB = S('politics', 1), sC = S('politics', 2), t1 = SC.politics.t1;
  st(pA, env(t, SC.politics.t0 - .05, sB - .15, .3, .3));
  pop(pAsil, t, C.bill2 - .2, 999, { dy: 60 });
  const ks = p(t, C.siyasi - .04, .26);
  st(pSiy, ks > 0 ? 1 : 0, 0, 0, lerp(2.6, 1, E.expo(ks)), '', (1 - ks) * 10);
  st(pB, env(t, sB - .1, sC - .15, .35, .3));
  bar1.style.transform = `scaleY(${E.out(p(t, sB + .05, .6)).toFixed(3)})`;
  bar2.style.transform = `scaleY(${E.out(p(t, C.poll - .5, .7)).toFixed(3)})`;
  st(v1, E.out(p(t, sB + .4, .3)));
  st(v2, E.out(p(t, C.poll + .1, .3)));
  const db = p(t, C.poll + .35, .3);
  st(dBadge, db > 0 ? 1 : 0, 0, 0, lerp(2, 1, E.expo(db)), 'rotate(-6deg)');
  pop(pNote, t, C.poll + 1.1, 999);
  st(pC, env(t, sC - .1, t1 - .2, .35, .3));
  const k1 = p(t, sC - .05, .45), k2 = p(t, C.minister - .1, .45);
  st(n1, E.out(k1), (1 - E.out(k1)) * 700, 0, 1, `perspective(1400px) rotateY(${((1 - E.out(k1)) * -35).toFixed(1)}deg)`);
  st(n2, E.out(k2), (1 - E.out(k2)) * 700, 0, 1, `perspective(1400px) rotateY(${((1 - E.out(k2)) * -35).toFixed(1)}deg)`);
}

// ============ 6. MUHALEFET / İKTİDAR ============
const O = scenes.opposition;
chapter(O, '04', 'TARAFLAR NE DİYOR?');
const oTop = el(O, 'abs card', '', 'left:60px;right:60px;top:310px;height:470px;border-color:rgba(76,141,255,.45);background:linear-gradient(180deg,rgba(28,44,80,.92),rgba(12,18,32,.92))');
const oHdr = el(O, 'abs', '<span class="tag" style="color:var(--blue)">MUHALEFET</span><span style="font:700 34px Inter;color:#c9d6f5;margin-left:20px">Özgür Özel</span>', 'left:100px;top:345px');
const oCost = el(O, 'abs anton', '', 'left:100px;top:410px;font-size:150px;color:#fff;text-shadow:0 0 50px rgba(76,141,255,.5)');
const oCostL = el(O, 'abs', 'ekonomiye maliyet <span class="tag" style="color:var(--gold);font-size:24px;vertical-align:middle;margin-left:10px">İDDİA</span>', 'left:100px;top:580px;font:800 40px/1.15 Inter;color:#c9d6f5');
const oList = el(O, 'abs pill', '<span style="color:var(--blue)">●</span> İsim listesi açıklansın', 'left:100px;top:670px;font-size:34px;padding:14px 26px');
const oRes = el(O, 'abs pill', '<span style="color:var(--blue)">●</span> İstifa çağrısı', 'left:620px;top:670px;font-size:34px;padding:14px 26px');
const vs = el(O, 'abs center anton', 'VS', 'top:775px;font-size:100px;color:#fff;text-shadow:0 0 40px rgba(255,255,255,.4)');
const oBot = el(O, 'abs card', '', 'left:60px;right:60px;top:880px;height:220px;border-color:rgba(176,124,255,.45);background:linear-gradient(180deg,rgba(48,30,80,.92),rgba(20,12,34,.92))');
const oGov = el(O, 'abs', '<span class="tag" style="color:var(--vio)">İKTİDAR</span><span style="font:700 30px Inter;color:#dccbff;margin-left:20px">Cumhurbaşkanı Erdoğan</span>', 'left:100px;top:905px');
const govWords = '“Sorumlular tek tek hesap verecek.”'.split(' ');
const oQ = el(O, 'abs', govWords.map(w => `<span style="margin-right:16px">${w}</span>`).join(''), 'left:100px;right:100px;top:985px;font:900 46px/1.1 Inter;letter-spacing:-1px');
const oSrc = src(O, '<b>Kaynak:</b> Sözcü · Yeni Ankara · Bloomberg aktarımı');
function opposition(t) {
  const t0 = SC.opposition.t0;
  pop(oTop, t, t0, 999, { dy: 60, s0: .94 });
  pop(oHdr, t, C.opp - .1, 999);
  const ck = p(t, C.cost - .1, .3);
  st(oCost, E.out(ck), 0, 0, lerp(1.4, 1, E.expo(ck)));
  oCost.textContent = Math.round(count(t, 'cost', 90)) + ' MİLYAR $';
  pop(oCostL, t, C.cost + .5, 999, { dy: 20 });
  pop(oList, t, C.list - .1, 999);
  pop(oRes, t, C.resignq - .15, 999);
  const vk = p(t, C.gov - .35, .3);
  st(vs, vk > 0 ? 1 : 0, 0, 0, lerp(2.5, 1, E.expo(vk)));
  pop(oBot, t, C.gov - .25, 999, { dy: 60, s0: .94 });
  pop(oGov, t, C.gov - .1, 999);
  // alıntı kelime kelime: "sorumluların ... söylüyor" cümlesine yayılır
  const s2 = SC.opposition.sentences[2];
  [...oQ.children].forEach((sp, i) => {
    const a = lerp(C.gov + .45, C.govq, i / govWords.length);
    const k = p(t, a, .25);
    sp.style.opacity = E.out(k).toFixed(3); sp.style.display = 'inline-block';
    sp.style.transform = `translateY(${((1 - E.out(k)) * 24).toFixed(1)}px)`;
  });
}

// ============ 7. NEDEN KAPANMIYOR ============
const Y7 = scenes.why;
chapter(Y7, '05', 'NEDEN KAPANMIYOR?');
const yA = el(Y7, 'abs layer');
const yNeden = el(yA, 'abs center anton', 'NEDEN', 'top:420px;font-size:260px;color:#fff;text-shadow:0 12px 0 #000');
const yKap = el(yA, 'abs center anton', 'KAPANMIYOR?', 'top:660px;font-size:178px;color:var(--red);text-shadow:0 0 70px rgba(255,59,59,.5),0 12px 0 #000');
const yB = el(Y7, 'abs layer');
const sN = el(yB, 'abs', '', 'left:70px;top:310px;text-align:left');
sN.innerHTML = '<div class="anton n" style="font-size:150px;color:#fff">0</div><div class="mono" style="font-size:30px;font-weight:700;letter-spacing:6px;color:var(--mute)">ŞÜPHELİ</div>';
const aN = el(yB, 'abs', '', 'right:70px;top:310px;text-align:right');
aN.innerHTML = '<div class="anton n" style="font-size:150px;color:var(--red);text-shadow:0 0 40px rgba(255,59,59,.5)">0</div><div class="mono" style="font-size:30px;font-weight:700;letter-spacing:6px;color:#ff8080">TUTUKLU</div>';
const yIndict = el(Y7, 'abs', '<div class="stamp" style="font-size:96px;display:inline-block;background:rgba(6,8,13,.75)">İDDİANAME</div><div class="mono typ" style="font-size:40px;font-weight:700;letter-spacing:4px;margin-top:22px;color:#fff;text-align:center;background:rgba(6,8,13,.85);padding:10px 24px;border-radius:12px;min-width:520px"></div>', 'left:0;right:0;top:640px;display:flex;flex-direction:column;align-items:center');
const typ = yIndict.querySelector('.typ');
const yQ = el(Y7, 'abs center anton', '?', 'top:300px;font-size:560px;color:var(--red);text-shadow:0 0 120px rgba(255,59,59,.8),0 20px 0 #000');
const yWho = el(Y7, 'abs center anton', 'ARKASINDA KİM VAR?', 'top:900px;font-size:118px;color:#fff;text-shadow:0 10px 0 #000');
const ySrc = src(Y7, '<b>Kaynak:</b> Adalet Bakanı Gürlek açıklaması (26.11.2026)');
function why(t) {
  const t0 = SC.why.t0, sB = S('why', 1), sC = S('why', 2), sD = S('why', 3), t1 = SC.why.t1;
  st(yA, env(t, t0 - .05, sB - .15, .3, .3));
  const k1 = p(t, t0 + .02, .26), k2 = p(t, t0 + .3, .3);
  st(yNeden, k1 > 0 ? 1 : 0, 0, 0, lerp(2.4, 1, E.expo(k1)), '', (1 - k1) * 10);
  st(yKap, E.out(k2), 0, (1 - E.out(k2)) * 60, lerp(1.2, 1, E.out(k2)));
  st(yB, env(t, sB - .1, sD - .2, .35, .3));
  const sk = p(t, C.suspects - .1, .3), ak = p(t, C.arrested - .1, .3);
  st(sN, E.out(sk), (1 - E.out(sk)) * -60, 0);
  st(aN, E.out(ak), (1 - E.out(ak)) * 60, 0);
  sN.querySelector('.n').textContent = Math.round(count(t, 'suspects', 638));
  aN.querySelector('.n').textContent = Math.round(count(t, 'arrested', 138));
  const ik = p(t, C.indict - .05, .25);
  st(yIndict, (ik > 0 ? 1 : 0) * (1 - E.inOut(p(t, sD - .2, .3))), 0, 0, lerp(2.2, 1, E.expo(ik)), 'rotate(-4deg)');
  const msg = 'YAZIM AŞAMASINDA';
  const nch = Math.floor(clamp((t - C.indict - .35) / .9) * msg.length);
  typ.textContent = msg.slice(0, nch) + ((Math.floor(t * 3) % 2 === 0 || nch < msg.length) ? '▌' : ' ');
  const qk = p(t, C.who - .05, .35);
  st(yQ, (t > sD - .3 ? 1 : 0) * E.out(p(t, sD - .2, .4)), 0, Math.sin(t * 2) * 8, lerp(.4, 1, E.back(p(t, sD - .2, .6))) * (1 + .12 * Math.exp(-Math.max(0, t - C.who) * 6) * (t > C.who ? 1 : 0)));
  st(yWho, E.out(qk), 0, (1 - E.out(qk)) * 40, lerp(1.3, 1, E.expo(qk)));
}

// ============ 8. KAPANIŞ ============
const Z = scenes.outro;
const zA = el(Z, 'abs', '<span style="display:inline-flex;align-items:center;gap:24px"><svg width="96" height="96" viewBox="0 0 96 96"><circle cx="48" cy="48" r="44" fill="none" stroke="#3ddc97" stroke-width="8"/><path id="ck" d="M27 50 L42 64 L70 34" fill="none" stroke="#3ddc97" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="70" stroke-dashoffset="70"/></svg><span class="anton" style="font-size:130px">ÖDEMELER BİTTİ</span></span>', 'left:0;right:0;top:360px;text-align:center');
const zB = el(Z, 'abs center', '<span class="anton" style="font-size:200px;color:var(--red);text-shadow:0 0 80px rgba(255,59,59,.5),0 12px 0 #000">HESAP</span><br><span class="stamp" style="font-size:110px;display:inline-block;margin-top:20px">KAPANMADI</span>', 'top:540px');
const zF = el(Z, 'abs center', '<span style="display:inline-flex;align-items:center;gap:20px;background:var(--red);padding:22px 50px;border-radius:999px;font:900 56px Inter;letter-spacing:2px;box-shadow:0 18px 50px rgba(255,59,59,.5)"><svg width="54" height="54" viewBox="0 0 24 24" fill="#fff"><path d="M12 22a2.5 2.5 0 0 0 2.45-2h-4.9A2.5 2.5 0 0 0 12 22Zm7-6V11a7 7 0 0 0-5.5-6.84V3.5a1.5 1.5 0 0 0-3 0v.66A7 7 0 0 0 5 11v5l-2 2v1h18v-1Z"/></svg>TAKİP ET</span>', 'top:960px');
const zSrc = el(Z, 'abs src', '<b>Kaynaklar:</b> SPK · Adalet Bakanlığı · Hükümet ortak açıklaması (26.11) · ASAL · GENAR · Euronews · Diken · Sözcü · Bloomberg', 'top:1100px;font-size:21px;line-height:1.35');
const ck = zA.querySelector('#ck');
function outro(t) {
  pop(zA, t, C.paidend - .15, 999);
  ck.setAttribute('stroke-dashoffset', (70 * (1 - E.out(p(t, C.paidend + .1, .4)))).toFixed(1));
  const kb = p(t, C.notclosed - .05, .3);
  st(zB, kb > 0 ? 1 : 0, 0, 0, lerp(2, 1, E.expo(kb)));
  const kf = p(t, C.follow - .3, .4);
  st(zF, E.out(kf), 0, (1 - E.out(kf)) * 50, lerp(.8, 1, E.back(kf)) * (1 + .04 * Math.sin(Math.max(0, t - C.follow) * 9)));
  st(zSrc, E.out(p(t, C.paidend, .5)) * .95);
}
const sceneFns = { hook, title, what, bill, politics, opposition, why, outro };

// ---------- altyazı ----------
const capbox = document.getElementById('capbox');
const cueAt = {}; for (const k in TL.cues) cueAt[TL.cues[k].t0] = k;
const HOT = new Set(['lock', 'siyasi', 'who', 'notclosed', 'stop', 'key', 'why']);
const groups = []; {
  let g = null;
  TL.words.forEach((w, i) => {
    const prev = TL.words[i - 1];
    const brk = !g || w.sent !== prev.sent || /[.,;:?!]$/.test(prev.show) || g.words.length >= 4 || (g.chars + w.show.length) > 21;
    if (brk) { g = { words: [], chars: 0 }; groups.push(g); }
    g.words.push({ ...w, hot: HOT.has(cueAt[w.t0]), num: /\d/.test(w.show) }); g.chars += w.show.length + 1;
  });
  groups.forEach((g, i) => {
    g.t0 = g.words[0].t0; const last = g.words[g.words.length - 1]; const nx = groups[i + 1];
    g.t1 = nx && nx.t0 - last.t1 < .7 ? nx.t0 : last.t1 + .4;
  });
}
let curG = null, spans = [];
function captions(t) {
  const g = groups.find(g => t >= g.t0 - .03 && t < g.t1) || null;
  if (g !== curG) {
    curG = g; capbox.innerHTML = '';
    spans = g ? g.words.map(w => { const s = document.createElement('span'); s.className = 'w' + (w.hot ? ' hot' : '') + (w.num ? ' num' : ''); s.textContent = w.show; capbox.appendChild(s); return s; }) : [];
  }
  if (!g) return;
  const k = p(t, g.t0 - .03, .12);
  st(capbox, E.out(k), 0, (1 - E.out(k)) * 26, lerp(.92, 1, E.back(k)));
  g.words.forEach((w, i) => {
    const on = t >= w.t0 - .02 && (t < (g.words[i + 1] ? g.words[i + 1].t0 - .02 : g.t1));
    spans[i].classList.toggle('on', on);
    const kk = p(t, w.t0 - .02, .16);
    spans[i].style.transform = `scale(${(on ? 1 + .1 * (1 - E.out(kk)) + .02 : 1).toFixed(3)})`;
  });
}

// ---------- HUD ----------
const prog = document.getElementById('prog');
const segs = TL.scenes.map(() => { const i = document.createElement('i'); i.appendChild(document.createElement('b')); prog.appendChild(i); return i.firstChild; });
const recdot = document.getElementById('recdot');
function hud(t) {
  TL.scenes.forEach((s, i) => segs[i].style.transform = `scaleX(${p(t, s.t0, s.t1 - s.t0).toFixed(3)})`);
  recdot.style.opacity = (Math.floor(t * 1.6) % 2 === 0 ? 1 : .25);
}

// ---------- grain ----------
const gc = document.getElementById('grain'), gx = gc.getContext('2d');
{ const id = gx.createImageData(740, 1160); const r = rng(3); for (let i = 0; i < id.data.length; i += 4) { const v = r() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } gx.putImageData(id, 0, 0); }
gc.style.width = '1480px'; gc.style.height = '2320px';

// ================= 3D =================
const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(1080, 1920, false);
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x06080d, 0.045);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(40, 1080 / 1920, 0.1, 200);
scene.add(new THREE.AmbientLight(0xffffff, .25));
const key = new THREE.DirectionalLight(0xfff1dd, 2.2); key.position.set(4, 8, 10); scene.add(key);
const rimA = new THREE.PointLight(0xff3b3b, 60, 40, 1.6); rimA.position.set(-6, 3, 4); scene.add(rimA);
const rimB = new THREE.PointLight(0x4c8dff, 40, 40, 1.6); rimB.position.set(6, -4, 3); scene.add(rimB);

// --- ₺ jetonları ---
function coinTex() {
  const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
  const g = x.createRadialGradient(200, 180, 30, 256, 256, 260); g.addColorStop(0, '#fff0b8'); g.addColorStop(.5, '#f2b53a'); g.addColorStop(1, '#8a5a0a');
  x.fillStyle = g; x.beginPath(); x.arc(256, 256, 256, 0, 7); x.fill();
  x.strokeStyle = 'rgba(90,55,0,.55)'; x.lineWidth = 16; x.beginPath(); x.arc(256, 256, 212, 0, 7); x.stroke();
  x.fillStyle = 'rgba(80,48,0,.85)'; x.font = '900 300px Inter'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('₺', 256, 270);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const NC = 120;
const coinGeo = new THREE.CylinderGeometry(1, 1, .16, 56, 1);
const tex = coinTex();
const capMat = new THREE.MeshStandardMaterial({ map: tex, metalness: .85, roughness: .32 });
const sideMat = new THREE.MeshStandardMaterial({ color: 0xd99a2b, metalness: .95, roughness: .28 });
const coins = new THREE.InstancedMesh(coinGeo, [sideMat, capMat, capMat], NC);
scene.add(coins);
const cr = rng(11);
const coinP = Array.from({ length: NC }, () => ({ x: (cr() - .5) * 16, y: (cr() - .5) * 30, z: -cr() * 22 + 3, s: .35 + cr() * .45, ax: cr() * 6, ay: cr() * 6, wx: (cr() - .5) * 3, wy: (cr() - .5) * 3, ph: cr() * 6 }));
// düşüş mesafesi: hız eğrisinin integrali (önceden hesaplanır, kesintisiz)
const fallSpeed = t => lerp(1.2, 9, 1 - clamp((t - 3.6) / 2.8)) * (t < 0 ? 0 : 1) + (t > C.funds - 1 && t < C.funds + 2 ? -2.5 * Math.sin(p(t, C.funds - 1, 3) * Math.PI) : 0);
const FD = [0]; const dtF = 1 / 240; for (let i = 1; i <= Math.ceil((DUR + 2) / dtF); i++) FD.push(FD[i - 1] + fallSpeed(i * dtF) * dtF);
const fallDist = t => { const i = clamp(t / dtF, 0, FD.length - 2); const i0 = Math.floor(i); return lerp(FD[i0], FD[i0 + 1], i - i0); };
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), Eu = new THREE.Euler(), V = new THREE.Vector3(), SV = new THREE.Vector3();
function updateCoins(t, vis) {
  const fd = fallDist(t);
  for (let i = 0; i < NC; i++) {
    const c = coinP[i];
    let y = c.y - fd * (0.8 + c.s * .5); y = ((y + 15) % 30 + 30) % 30 - 15;
    V.set(c.x + Math.sin(t * .3 + c.ph) * .6, y, c.z);
    Eu.set(c.ax + t * c.wx, c.ay + t * c.wy, 0); Q.setFromEuler(Eu);
    const s = c.s * vis; SV.set(s, s, s);
    M4.compose(V, Q, SV); coins.setMatrixAt(i, M4);
  }
  coins.instanceMatrix.needsUpdate = true;
}

// --- 131 küp ---
const cubes = new THREE.InstancedMesh(new THREE.BoxGeometry(.34, .34, .34), new THREE.MeshStandardMaterial({ metalness: .3, roughness: .35 }), 131);
scene.add(cubes);
const cubeOrd = Array.from({ length: 131 }, (_, i) => i); { const r = rng(5); cubeOrd.sort(() => r() - .5); }
const rank = new Array(131); cubeOrd.forEach((c, k) => rank[c] = k);
const COLW = new THREE.Color(0xc9d1e0), COLR = new THREE.Color(0xff2b2b), CT = new THREE.Color();
function updateCubes(t, vis) {
  const a = C.funds - .1, d = FX.counts.funds.dur;
  for (let i = 0; i < 131; i++) {
    const col = i % 12, row = Math.floor(i / 12);
    const k = rank[i] / 131;
    const red = p(t, a + k * d, .12);
    const ent = E.back(p(t, S('what', 2) - .1 + (row * .04 + col * .02), .5));
    const sink = E.inOut(p(t, a + d + .4 + k * .8, .8));
    V.set((col - 5.5) * .44, (5 - row) * .44 - sink * .25 + (1 - ent) * 3, Math.sin(t * 1.5 + i) * .03 - sink * .6);
    Eu.set(.0 + sink * .8 * (k - .5), t * .2 + i * .1 * sink, 0); Q.setFromEuler(Eu);
    const s = Math.max(0.0001, vis * ent * (1 - .25 * sink)); SV.set(s, s, s);
    M4.compose(V, Q, SV); cubes.setMatrixAt(i, M4);
    CT.copy(COLW).lerp(COLR, red); cubes.setColorAt(i, CT);
  }
  cubes.instanceMatrix.needsUpdate = true; cubes.instanceColor.needsUpdate = true;
  cubeGroup.rotation.y = Math.sin(t * .45) * .32; cubeGroup.rotation.x = -.38 + Math.sin(t * .3) * .08;
}
const cubeGroup = new THREE.Group(); scene.remove(cubes); cubeGroup.add(cubes); scene.add(cubeGroup);
cubeGroup.position.set(0, .62, 0); cubeGroup.rotation.x = -.38; cubeGroup.scale.setScalar(.6);

// --- ağ (638 şüpheli) ---
const NN = 638;
const nr = rng(21);
const nodes = []; {
  const centers = Array.from({ length: 9 }, () => new THREE.Vector3((nr() - .5) * 2.8, (nr() - .5) * 2.8, (nr() - .5) * 2.8));
  for (let i = 0; i < NN; i++) {
    const c = centers[Math.floor(nr() * centers.length)];
    const u = nr() * 2 - 1, th = nr() * Math.PI * 2, rr = Math.pow(nr(), .6) * 1.25;
    nodes.push(new THREE.Vector3(c.x + Math.sqrt(1 - u * u) * Math.cos(th) * rr, c.y + Math.sqrt(1 - u * u) * Math.sin(th) * rr, c.z + u * rr));
  }
  const cen = new THREE.Vector3(); nodes.forEach(n => cen.add(n)); cen.divideScalar(nodes.length); nodes.forEach(n => n.sub(cen).multiplyScalar(.95));
}
const nOrd = nodes.map((n, i) => i).sort((a, b) => nodes[a].length() - nodes[b].length());
const nRank = new Array(NN); nOrd.forEach((n, k) => nRank[n] = k);
const arrestedSet = new Set(); { const r = rng(9); while (arrestedSet.size < 138) arrestedSet.add(Math.floor(r() * NN)); }
const nodeMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.075, 1), new THREE.MeshStandardMaterial({ metalness: .2, roughness: .4, emissive: 0x000000 }), NN);
const edges = []; for (let i = 0; i < NN; i++) {
  const d = nodes.map((n, j) => [n.distanceToSquared(nodes[i]), j]).sort((a, b) => a[0] - b[0]);
  for (let k = 1; k <= 2; k++) { const j = d[k][1]; if (i < j || k === 1) edges.push([i, j]); }
}
edges.sort((a, b) => Math.max(nRank[a[0]], nRank[a[1]]) - Math.max(nRank[b[0]], nRank[b[1]]));
const eGeo = new THREE.BufferGeometry(); const ePos = new Float32Array(edges.length * 6);
edges.forEach(([a, b], k) => { ePos.set([nodes[a].x, nodes[a].y, nodes[a].z, nodes[b].x, nodes[b].y, nodes[b].z], k * 6); });
eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
const eMat = new THREE.LineBasicMaterial({ color: 0x8fa3c8, transparent: true, opacity: .35, depthWrite: false });
const eLines = new THREE.LineSegments(eGeo, eMat);
const net = new THREE.Group(); net.add(nodeMesh); net.add(eLines); scene.add(net);
const NW = new THREE.Color(0xdfe6f2), NRd = new THREE.Color(0xff2a2a);
const edgeRank = edges.map(([a, b]) => Math.max(nRank[a], nRank[b]));
function updateNet(t, vis) {
  const g = E.out(p(t, C.grow - .2, (C.suspects + FX.counts.suspects.dur) - (C.grow - .2)));
  const shown = g * NN;
  for (let i = 0; i < NN; i++) {
    const k = clamp(shown - nRank[i]);
    const ar = arrestedSet.has(i) ? p(t, C.arrested + (i % 40) / 40 * FX.counts.arrested.dur, .15) : 0;
    const s = Math.max(.0001, vis * E.back(k) * (1 + ar * .7));
    Q.identity(); SV.set(s, s, s); M4.compose(nodes[i], Q, SV); nodeMesh.setMatrixAt(i, M4);
    CT.copy(NW).lerp(NRd, ar); nodeMesh.setColorAt(i, CT);
  }
  nodeMesh.instanceMatrix.needsUpdate = true; nodeMesh.instanceColor.needsUpdate = true;
  let ne = 0; while (ne < edges.length && edgeRank[ne] < shown) ne++;
  eGeo.setDrawRange(0, ne * 2);
  eMat.opacity = .32 * vis * (1 - .55 * E.inOut(p(t, S('why', 2) - .2, .5)));
  const spin = t * .12 + E.inOut(p(t, S('why', 3) - .3, 2.5)) * 1.6;
  net.rotation.set(.25 + Math.sin(t * .2) * .08, spin, 0);
  net.position.set(0, 1.1 - .45 * E.inOut(p(t, S('why', 3) - .3, .8)), 0);
  net.scale.setScalar(.66 * (1 + .2 * E.inOut(p(t, S('why', 3) - .3, 2))));
}

// --- toz parçacıkları ---
const NP = 900; const pg = new THREE.BufferGeometry(); const pp = new Float32Array(NP * 3); { const r = rng(4); for (let i = 0; i < NP; i++) { pp[i * 3] = (r() - .5) * 26; pp[i * 3 + 1] = (r() - .5) * 40; pp[i * 3 + 2] = -r() * 30 + 6; } }
pg.setAttribute('position', new THREE.BufferAttribute(pp, 3));
const dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffd9a0, size: .045, transparent: true, opacity: .55, depthWrite: false }));
scene.add(dust);

// --- kamera & ışık rengi anahtar kareleri ---
const camKeys = [
  { t: 0, pos: [0, 2, 15], look: [0, 0, 0], a: 0xff3b3b, b: 0xff8a3b },
  { t: SC.title.t0, pos: [1.5, 0, 13], look: [0, 0, -2], a: 0xff2b2b, b: 0x4c8dff },
  { t: SC.what.t0, pos: [-1.2, .6, 13.5], look: [0, 0, -2], a: 0x4c8dff, b: 0xff3b3b },
  { t: S('what', 1), pos: [0, -1, 12], look: [0, 0, -3], a: 0xff2b2b, b: 0xff2b2b },
  { t: S('what', 2), pos: [0, 0, 13], look: [0, 0, 0], a: 0xff2b2b, b: 0x8fb3ff },
  { t: SC.bill.t0, pos: [1.2, 1.4, 12], look: [0, 0, -3], a: 0xffb43b, b: 0xff7a1a },
  { t: SC.politics.t0, pos: [-1.5, 0, 12.5], look: [0, 0, -3], a: 0xff2b2b, b: 0x9a3bff },
  { t: SC.opposition.t0, pos: [0, 1, 13], look: [0, 0, -3], a: 0x4c8dff, b: 0xb07cff },
  { t: SC.why.t0, pos: [0, .3, 12], look: [0, 0, -2], a: 0xff2b2b, b: 0x6a7bff },
  { t: S('why', 1), pos: [0, 0, 12], look: [0, 0, 0], a: 0xff2b2b, b: 0x8fb3ff },
  { t: S('why', 3), pos: [0, 0, 12.5], look: [0, 0, 0], a: 0xff1a1a, b: 0xff1a1a },
  { t: SC.outro.t0, pos: [0, 2, 14], look: [0, 0, -2], a: 0xff3b3b, b: 0x3ddc97 },
];
const CA = new THREE.Color(), CB = new THREE.Color(), CAn = new THREE.Color(), CBn = new THREE.Color();
function updateCamera(t, sh) {
  let i = 0; while (i < camKeys.length - 1 && t >= camKeys[i + 1].t) i++;
  const k0 = camKeys[i], k1 = camKeys[Math.max(0, i - 1)];
  const k = E.inOut(p(t, k0.t - .25, .9));
  const from = i > 0 ? k1 : k0;
  const pos = from.pos.map((v, j) => lerp(v, k0.pos[j], k)), look = from.look.map((v, j) => lerp(v, k0.look[j], k));
  camera.position.set(pos[0] + Math.sin(t * .25) * .35 + sh.x * .004, pos[1] + Math.cos(t * .2) * .25 + sh.y * .004, pos[2] - (t - k0.t) * .06);
  camera.lookAt(look[0], look[1], look[2]);
  camera.rotation.z += sh.r * .01;
  CA.setHex(from.a); CAn.setHex(k0.a); CB.setHex(from.b); CBn.setHex(k0.b);
  rimA.color.copy(CA.lerp(CAn, k)); rimB.color.copy(CB.lerp(CBn, k));
}

// ================= ana render =================
window.renderAt = (t) => {
  const scr = .15*env(t,SC.title.t0,SC.title.t1) + .6*env(t,SC.what.t0,SC.what.t1) + .6*env(t,SC.bill.t0,SC.bill.t1) + .55*env(t,SC.politics.t0,SC.politics.t1) + .65*env(t,SC.opposition.t0,SC.opposition.t1) + .25*env(t,SC.why.t0,SC.why.t1) + .35*env(t,SC.outro.t0,SC.outro.t1+5);
  document.getElementById('scrim').style.opacity = clamp(scr).toFixed(3);
  const sh = shake(t);
  document.getElementById('scenes').style.transform = `translate(${sh.x.toFixed(1)}px,${sh.y.toFixed(1)}px) rotate(${sh.r.toFixed(2)}deg)`;
  document.getElementById('flash').style.opacity = (sh.f * .5).toFixed(3);
  for (const s of TL.scenes) {
    const v = sceneVis(t, s.id);
    const e = scenes[s.id];
    e.style.opacity = v.toFixed(3);
    e.style.display = v <= 0.002 ? 'none' : 'block';
    if (v > 0.002) {
      const out = t > s.t1 - .3 ? 1 - v : 0;
      e.style.transform = `scale(${(1 + out * .06).toFixed(4)})`;
      e.style.filter = out > .02 ? `blur(${(out * 10).toFixed(1)}px)` : 'none';
      sceneFns[s.id](t);
    }
  }
  captions(t); hud(t);
  gc.style.transform = `translate(${(Math.floor(t * 24) * 137 % 200) - 100}px,${(Math.floor(t * 24) * 251 % 200) - 100}px)`;
  // 3D görünürlükler
  const coinVis = 1 - .45 * env(t, SC.title.t1 - .3, SC.why.t1 + 9, .8, .5) - .45 * env(t, S('what', 2) - .2, SC.what.t1 - .2, .5, .5) - .85 * env(t, S('why', 1) - .2, SC.why.t1, .6, .4) - .3 * env(t, SC.opposition.t0, SC.opposition.t1, .5, .5);
  updateCoins(t, clamp(coinVis));
  updateCubes(t, env(t, S('what', 2) - .15, SC.what.t1 - .15, .3, .4));
  updateNet(t, env(t, S('why', 1) - .15, SC.why.t1 - .1, .4, .4));
  dust.rotation.y = t * .01; dust.position.y = -t * .05;
  updateCamera(t, sh);
  renderer.render(scene, camera);
};
await Promise.all(['400 100px Anton','500 20px JBM','700 20px JBM','900 20px Inter','600 20px Inter','800 20px Inter'].map(f => document.fonts.load(f, 'AİŞĞÜÖÇ₺'))); await document.fonts.ready;
window.renderAt(0);
window.READY = true;
