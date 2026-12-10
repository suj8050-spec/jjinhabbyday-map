/* 마우스 커서 마스코트 — 시간대마다 포즈가 바뀐다
   07–12 커피 쭉쭉 / 12–16 식곤증(남산 배) / 16–22 누워서 폰 / 22–07 이불 덮고 취침
   테스트: 주소 뒤에 ?mascot=1 (1 커피 · 2 식곤증 · 3 폰 · 4 취침) */
(function () {
  "use strict";
  if (!window.matchMedia || !matchMedia("(hover:hover) and (pointer:fine)").matches) return; // 터치 기기는 건너뜀

  const K = "#1f1a18", PINK = "#ff9c9a", SW = 3.6;
  const st = (extra = "") => `stroke="${K}" stroke-width="${SW}" stroke-linecap="round" stroke-linejoin="round" ${extra}`;

  /* ── 공통 부품 (원본 그림체: 굵은 크레용 선, 물결 머리 윤곽, 큰 분홍 볼, 발바닥 젤리) ── */
  const DEFS = `<defs>
    <filter id="mcRough" x="-10%" y="-10%" width="120%" height="120%">
      <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="3" result="n"/>
      <feDisplacementMap in="SourceGraphic" in2="n" scale="2.6" xChannelSelector="R" yChannelSelector="G" result="d"/>
      <feTurbulence type="fractalNoise" baseFrequency="1.2" numOctaves="1" seed="8" result="g"/>
      <feDisplacementMap in="d" in2="g" scale="1.3" xChannelSelector="G" yChannelSelector="R"/>
    </filter>
    <filter id="mcSoft"><feGaussianBlur stdDeviation="2.2"/></filter>
  </defs>`;
  const ear = (x, y, rot, flip = 1) =>
    `<g transform="rotate(${rot} ${x} ${y})"><path d="M${x - 9 * flip} ${y - 12}c-8 2-10 18-4 24s16 4 17-6-2-18-13-18z" fill="#fff" ${st()}/><path d="M${x - 5 * flip} ${y - 4}c-4 4-3 12 1 14s9-1 9-8-5-8-10-6z" fill="#cfc9c6" opacity=".75" filter="url(#mcSoft)"/></g>`;
  const paw = (x, y, r = 6.6) =>
    `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${st()}/><path d="M${x - 3} ${y + 3.4}q3-3.6 6 0q.4 2.4-3 2.6q-3.4-.2-3-2.6z" fill="#6e5551"/><ellipse cx="${x - 3.3}" cy="${y - 1.4}" rx="1.3" ry="1.6" fill="#8a6f6b"/><ellipse cx="${x}" cy="${y - 3}" rx="1.3" ry="1.6" fill="#8a6f6b"/><ellipse cx="${x + 3.3}" cy="${y - 1.4}" rx="1.3" ry="1.6" fill="#8a6f6b"/></g>`;
  const cheeks = (cx, cy, dx) =>
    `<ellipse cx="${cx - dx}" cy="${cy}" rx="11" ry="7" fill="${PINK}" opacity=".85" filter="url(#mcSoft)"/><ellipse cx="${cx + dx}" cy="${cy}" rx="11" ry="7" fill="${PINK}" opacity=".85" filter="url(#mcSoft)"/>`;
  const nose = (x, y) => `<path d="M${x - 4} ${y - 2}q4-2 8 0q.4 4.2-4 5.4q-4.4-1.2-4-5.4z" fill="${K}"/>`;
  const openEyes = (cx, cy, dx, dy = 0) =>
    [-dx, dx].map((o) => `<circle cx="${cx + o}" cy="${cy}" r="5" fill="${K}"/><circle cx="${cx + o - 1.6}" cy="${cy - 1.8 + dy}" r="1.9" fill="#fff"/><circle cx="${cx + o + 1.8}" cy="${cy + 1.5 + dy}" r=".95" fill="#fff"/>`).join("");
  const happyEyes = (cx, cy, dx) =>
    [-dx, dx].map((o) => `<path d="M${cx + o - 5} ${cy + 1.4}q5-7.6 10 0" fill="none" ${st("stroke-width=\"3.4\"")}/>`).join("");
  const sleepEyes = (cx, cy, dx) =>
    [-dx, dx].map((o) => `<path d="M${cx + o - 5} ${cy - 1}q5 6 10 0" fill="none" ${st("stroke-width=\"3.4\"")}/>`).join("");
  // 머리: 위쪽이 물결처럼 살짝 굴곡진 넓적한 모양 + 처진 귀
  const head = (cx, cy, rot = 0) =>
    `<g transform="rotate(${rot} ${cx} ${cy})">${ear(cx - 29, cy - 2, -10)}${ear(cx + 29, cy - 2, 10, -1)}<path d="M${cx - 31} ${cy + 4}C${cx - 36} ${cy - 14} ${cx - 20} ${cy - 25} ${cx - 10} ${cy - 22}q5-4 10-1q5-3 10 1C${cx + 20} ${cy - 25} ${cx + 36} ${cy - 14} ${cx + 31} ${cy + 4}C${cx + 32} ${cy + 20} ${cx + 16} ${cy + 26} ${cx} ${cy + 26}S${cx - 32} ${cy + 20} ${cx - 31} ${cy + 4}z" fill="#fff" ${st()}/>`;
  const zzz = (x, y) =>
    `<g class="mc-zzz"><text x="${x}" y="${y}" font-size="13" font-weight="800" fill="#7a6bd6" font-family="sans-serif">z</text><text x="${x + 9}" y="${y - 11}" font-size="10" font-weight="800" fill="#7a6bd6" font-family="sans-serif">z</text><text x="${x + 16}" y="${y - 20}" font-size="8" font-weight="800" fill="#7a6bd6" font-family="sans-serif">z</text></g>`;
  // 서 있는/앉은 몸통 (아래가 두 다리로 갈라진 네모난 콩 모양)
  const body = (x = 60, top = 60) =>
    `<path d="M${x - 17} ${top}C${x - 21} ${top + 18} ${x - 22} ${top + 34} ${x - 20} ${top + 48}h16l1-9h6l1 9h16c2-14 1-30-3-48z" fill="#fff" ${st()}/><path d="M${x + 19} ${top + 34}c6-2 8 2 5 5" fill="none" ${st("stroke-width=\"2.6\"")}/>`;

  /* ── 1. 앉아서 아이스커피 쭉쭉 ── */
  const POSE1 = () => `
    ${body(60, 62)}
    ${head(60, 40)}
      ${happyEyes(60, 38, 14)}
      ${cheeks(60, 49, 21)}
      ${nose(60, 44)}
    </g>
    <g class="mc-sip">
      <path d="M49 66h22l-3.6 32h-14.8z" fill="#f4e9df" fill-opacity=".92" ${st()}/>
      <g clip-path="url(#mcCup)"><rect class="mc-coffee" x="40" y="68" width="40" height="32" fill="#8a5a3b"/></g>
      <clipPath id="mcCup"><path d="M50.4 67.5h19.2l-3.2 29.5h-12.8z"/></clipPath>
      <rect x="51" y="74" width="7" height="6" rx="1.6" fill="#fff" fill-opacity=".55" transform="rotate(-12 54 77)"/>
      <rect x="61" y="80" width="6.5" height="6" rx="1.6" fill="#fff" fill-opacity=".5" transform="rotate(14 64 83)"/>
      <rect x="46.5" y="62" width="27" height="5.2" rx="2.4" fill="#fff" ${st()}/>
      <path d="M62 64L60.4 49" fill="none" stroke="#ff5a3c" stroke-width="3.4" stroke-linecap="round"/>
      ${paw(45, 82)}${paw(75, 82)}
    </g>`;

  /* ── 2. 식곤증 — 배가 남산만 ── */
  const POSE2 = () => `
    <g class="mc-belly"><ellipse cx="78" cy="78" rx="42" ry="40" fill="#fff" ${st()}/>
      <path d="M60 58q16-8 32 0" fill="none" stroke="#e3dcd8" stroke-width="2.6" stroke-linecap="round"/><circle cx="80" cy="84" r="2.2" fill="#e3dcd8"/></g>
    <ellipse cx="112" cy="108" rx="7" ry="4.5" fill="#fff" ${st()}/><ellipse cx="96" cy="113" rx="7" ry="4" fill="#fff" ${st()}/>
    ${head(27, 80, -12)}
      ${sleepEyes(27, 78, 12)}
      ${cheeks(27, 89, 18)}
      ${nose(27, 83)}
      <ellipse cx="27" cy="91" rx="2.6" ry="2.2" fill="#fff" ${st("stroke-width=\"2.4\"")}/>
    </g>
    <g class="mc-belly-paws">${paw(60, 48)}${paw(86, 42)}</g>
    ${zzz(8, 44)}`;

  /* ── 3. 누워서 스마트폰 ── */
  const POSE3 = () => `
    <ellipse cx="92" cy="96" rx="27" ry="18" fill="#fff" ${st()}/>
    <ellipse cx="112" cy="108" rx="6.5" ry="4.2" fill="#fff" ${st()}/><ellipse cx="102" cy="113" rx="6.5" ry="3.8" fill="#fff" ${st()}/>
    ${head(50, 84, 8)}
      ${openEyes(50, 82, 13, -1)}
      ${cheeks(50, 92, 20)}
      ${nose(50, 88)}
      <path d="M47 94q3 2.6 6 0" fill="none" ${st("stroke-width=\"2.4\"")}/>
    </g>
    <g class="mc-phone">
      <rect x="35" y="12" width="30" height="46" rx="5.5" fill="#2e2c33" ${st()}/>
      <rect x="39" y="17" width="22" height="36" rx="2.5" fill="#9bdcff"/>
      <g clip-path="url(#mcScr)"><g class="mc-scroll"><rect x="41" y="20" width="18" height="8" rx="2" fill="#fff" opacity=".9"/><rect x="41" y="31" width="12" height="3" rx="1.5" fill="#fff" opacity=".8"/><rect x="41" y="37" width="16" height="3" rx="1.5" fill="#fff" opacity=".8"/><rect x="41" y="43" width="18" height="8" rx="2" fill="#ffd3d0"/><rect x="41" y="55" width="18" height="8" rx="2" fill="#fff" opacity=".9"/><rect x="41" y="66" width="12" height="3" rx="1.5" fill="#fff" opacity=".8"/></g></g>
      <clipPath id="mcScr"><rect x="39" y="17" width="22" height="36" rx="2.5"/></clipPath>
      ${paw(33, 50, 5.6)}${paw(67, 46, 5.6)}
    </g>
    <g class="mc-glow"><circle cx="50" cy="66" r="12" fill="#9bdcff" opacity=".28"/></g>`;

  /* ── 4. 이불 덮고 취침 ── */
  const POSE4 = () => `
    <rect x="6" y="74" width="48" height="26" rx="12" fill="#cfe4ff" ${st()}/>
    ${head(34, 74, -6)}
      ${sleepEyes(34, 72, 12)}
      ${cheeks(34, 83, 18)}
      ${nose(34, 77)}
    </g>
    <g class="mc-blanket">
      <path d="M26 84q6-8 18-3t26-1 26 3 14 8v25q0 4-4 4H34q-8 0-8-8z" fill="#ffd9d4" ${st()}/>
      <path d="M26 84q8 4 18 0" fill="none" ${st("stroke-width=\"2.4\"")}/>
      <circle cx="58" cy="96" r="2.6" fill="#fff"/><circle cx="76" cy="104" r="2.6" fill="#fff"/><circle cx="92" cy="94" r="2.6" fill="#fff"/><circle cx="104" cy="106" r="2.6" fill="#fff"/><circle cx="48" cy="108" r="2.6" fill="#fff"/>
    </g>
    <path d="M110 83q8 0 8 7" fill="none" stroke="${K}" stroke-width="3" stroke-linecap="round" class="mc-tail"/>
    ${zzz(54, 54)}`;

  const POSES = [POSE1, POSE2, POSE3, POSE4];
  window.__mascotPoses = POSES;
  const pick = () => {
    const q = +(new URLSearchParams(location.search).get("mascot") || 0);
    if (q >= 1 && q <= 4) return q - 1;
    const h = new Date().getHours();
    return h >= 7 && h < 12 ? 0 : h >= 12 && h < 16 ? 1 : h >= 16 && h < 22 ? 2 : 3;
  };

  /* ── 스타일 ── */
  const css = document.createElement("style");
  css.textContent = `
    html.mc-on, html.mc-on * { cursor: none !important; }
    html.mc-on input, html.mc-on textarea { cursor: text !important; }
    #mcWrap { position: fixed; left: 0; top: 0; z-index: 2147483000; pointer-events: none; will-change: transform; opacity: 0; transition: opacity .15s; }
    #mcWrap.show { opacity: 1; }
    #mcDot { position: absolute; left: -5px; top: -5px; width: 10px; height: 10px; border-radius: 50%; background: #ff5a3c; border: 2px solid #fff; box-shadow: 0 0 0 1px rgba(0,0,0,.25); }
    #mcBody { position: absolute; left: 6px; top: 6px; width: 96px; height: 96px; transform-origin: 0 0; filter: drop-shadow(0 2px 2px rgba(0,0,0,.18)); transition: transform .12s; }
    #mcWrap.press #mcBody { transform: scale(.88, .8); }
    #mcWrap.link #mcBody { transform: scale(1.12) rotate(-4deg); }
    #mcBody svg { width: 100%; height: 100%; overflow: visible; }
    .mc-sip { animation: mcSip 1.5s ease-in-out infinite; transform-origin: 60px 90px; }
    .mc-coffee { animation: mcDrain 3.2s ease-in-out infinite; }
    .mc-belly { animation: mcBelly 2.6s ease-in-out infinite; transform-origin: 76px 116px; }
    .mc-belly-paws { animation: mcBellyUp 2.6s ease-in-out infinite; }
    .mc-phone { animation: mcPhone 2.2s ease-in-out infinite; transform-origin: 50px 58px; }
    .mc-scroll { animation: mcScroll 2.4s linear infinite; }
    .mc-glow { animation: mcGlow 1.6s ease-in-out infinite; }
    .mc-blanket { animation: mcBreath 3s ease-in-out infinite; transform-origin: 70px 116px; }
    .mc-tail { animation: mcTail 2.4s ease-in-out infinite; transform-origin: 110px 83px; }
    .mc-zzz { animation: mcZ 2.4s ease-in-out infinite; }
    @keyframes mcSip { 0%,100% { transform: translateY(0) } 35% { transform: translateY(-3px) } 55% { transform: translateY(1px) } }
    @keyframes mcDrain { 0% { transform: translateY(0) } 85% { transform: translateY(24px) } 100% { transform: translateY(0) } }
    @keyframes mcBelly { 0%,100% { transform: scale(1) } 50% { transform: scale(1.07, 1.1) } }
    @keyframes mcBellyUp { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-5px) } }
    @keyframes mcPhone { 0%,100% { transform: rotate(-3deg) } 50% { transform: rotate(3deg) translateY(-1px) } }
    @keyframes mcScroll { from { transform: translateY(0) } to { transform: translateY(-35px) } }
    @keyframes mcGlow { 0%,100% { opacity: .5 } 50% { opacity: 1 } }
    @keyframes mcBreath { 0%,100% { transform: scale(1) } 50% { transform: scale(1.03, 1.08) } }
    @keyframes mcTail { 0%,100% { transform: rotate(-8deg) } 50% { transform: rotate(10deg) } }
    @keyframes mcZ { 0% { opacity: 0; transform: translate(0, 6px) } 30% { opacity: 1 } 100% { opacity: 0; transform: translate(6px, -8px) } }
    @media (prefers-reduced-motion: reduce) { #mcBody * { animation: none !important; } }
  `;
  document.head.appendChild(css);

  const wrap = document.createElement("div");
  wrap.id = "mcWrap";
  wrap.innerHTML = '<div id="mcBody"></div><div id="mcDot"></div>';
  document.body.appendChild(wrap);
  const holder = wrap.querySelector("#mcBody");
  let cur = -1;
  const render = () => {
    const i = pick();
    if (i === cur) return;
    cur = i;
    holder.innerHTML = `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg">${DEFS}<g filter="url(#mcRough)">${POSES[i]()}</g></svg>`;
  };
  render();
  setInterval(render, 30000);
  document.documentElement.classList.add("mc-on");

  let x = -100, y = -100, raf = 0;
  const flush = () => { raf = 0; wrap.style.transform = `translate3d(${x}px,${y}px,0)`; };
  addEventListener("mousemove", (e) => {
    x = e.clientX; y = e.clientY;
    wrap.classList.add("show");
    wrap.classList.toggle("link", !!e.target.closest && !!e.target.closest("a,button,[role=button],.item,.chip,.pin,.leaflet-marker-icon"));
    if (!raf) raf = requestAnimationFrame(flush);
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => wrap.classList.remove("show"));
  addEventListener("mousedown", () => wrap.classList.add("press"));
  addEventListener("mouseup", () => wrap.classList.remove("press"));
})();
