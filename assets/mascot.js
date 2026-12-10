/* 마우스 커서 옆에 붙어 다니는 마스코트 — 시간대마다 포즈가 바뀐다 (커서 화살표는 기본 그대로)
   07–12 커피 쭉쭉 / 12–16 식곤증(남산 배) / 16–22 누워서 폰 / 22–07 이불 덮고 취침
   테스트: 주소 뒤에 ?mascot=1 (1 커피 · 2 식곤증 · 3 폰 · 4 취침) */
(function () {
  "use strict";
  if (!window.matchMedia || !matchMedia("(hover:hover) and (pointer:fine)").matches) return; // 터치 기기는 건너뜀

  const pick = () => {
    const q = +(new URLSearchParams(location.search).get("mascot") || 0);
    if (q >= 1 && q <= 4) return q;
    const h = new Date().getHours();
    return h >= 7 && h < 12 ? 1 : h >= 12 && h < 16 ? 2 : h >= 16 && h < 22 ? 3 : 4;
  };

  const css = document.createElement("style");
  css.textContent = `
    #mcWrap { position: fixed; left: 0; top: 0; z-index: 2147483000; pointer-events: none; will-change: transform; opacity: 0; transition: opacity .15s; }
    #mcWrap.show { opacity: 1; }
    /* 화살표 끝(0,0)에서 오른쪽 아래로 바짝 붙인다 */
    #mcLean { position: absolute; left: 9px; top: 12px; transform-origin: 0 0; }
    #mcImg { display: block; max-width: 92px; max-height: 80px; width: auto; height: auto; transform-origin: 50% 92%; filter: drop-shadow(0 2px 2px rgba(0,0,0,.18)); user-select: none; -webkit-user-drag: none; transition: scale .12s; }
    #mcWrap.link #mcImg { scale: 1.12; }
    #mcWrap.press #mcImg { scale: 1 .84; }
    .mc-p1 { animation: mcP1 1.3s ease-in-out infinite; }   /* 커피: 쭉쭉 들이켤 때마다 들썩 */
    .mc-p2 { animation: mcP2 2.4s ease-in-out infinite; }   /* 식곤증: 배가 숨 쉬듯 부풀었다 가라앉음 */
    .mc-p3 { animation: mcP3 1.7s ease-in-out infinite; }   /* 폰: 고개를 까딱까딱 */
    .mc-p4 { animation: mcP4 3.2s ease-in-out infinite; }   /* 취침: 새근새근 */
    @keyframes mcP1 { 0%,100% { transform: translateY(0) rotate(0) scale(1,1) } 20% { transform: translateY(-4px) rotate(-4deg) scale(1.02,.98) } 40% { transform: translateY(1px) rotate(2deg) scale(.98,1.03) } 60% { transform: translateY(-3px) rotate(-3deg) scale(1.02,.99) } 80% { transform: translateY(0) rotate(1deg) scale(1,1) } }
    @keyframes mcP2 { 0%,100% { transform: scale(1,1) rotate(0) } 50% { transform: scale(1.06,1.1) rotate(-2deg) } }
    @keyframes mcP3 { 0%,100% { transform: translateY(0) rotate(0) } 30% { transform: translateY(-3px) rotate(-3deg) } 60% { transform: translateY(1px) rotate(2.5deg) } }
    @keyframes mcP4 { 0%,100% { transform: scale(1,1) translateY(0) } 50% { transform: scale(1.03,1.07) translateY(-1px) } }
    #mcSwitch { display: inline-flex; gap: 2px; flex: none; padding: 3px; border: 1px solid var(--line, #eadfd2); background: #fff; border-radius: 99px; }
    #mcSwitch button { border: 0; background: none; border-radius: 50%; width: 32px; height: 32px; display: grid; place-items: center; line-height: 0; padding: 0; opacity: .45; transition: opacity .15s, transform .15s, background .15s; }
    #mcSwitch button:hover { opacity: .85; transform: scale(1.12); }
    #mcSwitch button.on { opacity: 1; background: #ffeedd; box-shadow: 0 0 0 1.5px #ffcfa6 inset; }
    @media (prefers-reduced-motion: reduce) { #mcImg { animation: none !important; } }
  `;
  document.head.appendChild(css);

  const wrap = document.createElement("div");
  wrap.id = "mcWrap";
  wrap.innerHTML = '<div id="mcLean"><img id="mcImg" alt="" draggable="false"></div>';
  document.body.appendChild(wrap);
  const img = wrap.querySelector("#mcImg"), lean = wrap.querySelector("#mcLean");

  let cur = 0;
  const render = () => {
    const i = pick();
    if (i === cur) return;
    cur = i;
    img.src = `assets/mascot/${i}.png?v=1`;
    img.className = `mc-p${i}`;
  };
  let manual = 0; // 버튼으로 직접 고른 모습 (0이면 시간대를 따른다)
  const show = (i) => { cur = i; img.src = `assets/mascot/${i}.png?v=1`; img.className = `mc-p${i}`; };
  render();
  setInterval(() => { if (!manual) { render(); if (typeof label === "function") label(); } }, 30000);

  // 다른 시간대 모습 미리보기: 푸터의 버튼을 누를 때마다 커피 → 식곤증 → 폰 → 취침 순으로 바뀐다
  // 해가 뜨고 지는 순서: 일출(커피) → 정오(식곤증) → 일몰(폰) → 밤(꿀잠)
  const ICONS = [["", ""], [`<svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#ffe6c8"/><path d="M7 19h14" stroke="#3d302b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M8.5 19a5.5 5.5 0 0 1 11 0z" fill="#ffb347" stroke="#3d302b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 8.5v2.2M7.6 11.6l1.6 1.4M20.4 11.6l-1.6 1.4" stroke="#3d302b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`, "아침 · 커피 타임"], [`<svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#d8eeff"/><circle cx="14" cy="14" r="4.6" fill="#ffd23c" stroke="#3d302b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 5v2M14 21v2M5 14h2M21 14h2M7.6 7.6l1.4 1.4M19 19l1.4 1.4M20.4 7.6L19 9M9 19l-1.4 1.4" stroke="#3d302b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`, "한낮 · 식곤증"], [`<svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#ffd3d0"/><path d="M6 20h16" stroke="#3d302b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M9 20a5 5 0 0 1 10 0z" fill="#ff8f80" stroke="#3d302b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 8v4M12 10.4l2 2 2-2" stroke="#3d302b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`, "저녁 · 폰 삼매경"], [`<svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#c9cdf5"/><path d="M17.5 17.6A6.5 6.5 0 0 1 10.4 8.5a6.5 6.5 0 1 0 7.1 9.1z" fill="#ffe27a" stroke="#3d302b" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M19.5 7.5l.8 1.7 1.8.3-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.3z" fill="#ffd23c" stroke="#3d302b" stroke-width="1.2" stroke-linejoin="round"/></svg>`, "밤 · 꿀잠"]];
  const btn = document.createElement("div");
  btn.id = "mcSwitch";
  btn.setAttribute("role", "group");
  btn.setAttribute("aria-label", "캐릭터 시간대 모습");
  btn.innerHTML = [1, 2, 3, 4].map((i) => `<button type="button" data-i="${i}" title="${ICONS[i][1]}" aria-label="${ICONS[i][1]}">${ICONS[i][0]}</button>`).join("");
  const label = () => btn.querySelectorAll("button").forEach((b) => b.classList.toggle("on", +b.dataset.i === cur));
  label();
  btn.addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; manual = +b.dataset.i; show(manual); label(); });
  const ft = document.querySelector("#panel footer");
  if (ft) ft.prepend(btn);

  // 이동 방향으로 살짝 기울고, 멈추면 돌아온다
  let x = -100, y = -100, px = -100, tilt = 0, raf = 0;
  const frame = () => {
    raf = 0;
    wrap.style.transform = `translate3d(${x}px,${y}px,0)`;
    const t = Math.max(-14, Math.min(14, (x - px) * 0.6));
    tilt += (t - tilt) * 0.35;
    px = x;
    lean.style.transform = `rotate(${tilt}deg)`;
    if (Math.abs(tilt) > 0.2) raf = requestAnimationFrame(frame);
  };
  addEventListener("mousemove", (e) => {
    x = e.clientX; y = e.clientY;
    wrap.classList.add("show");
    wrap.classList.toggle("link", !!(e.target.closest && e.target.closest("a,button,[role=button],.item,.chip,.pin,.leaflet-marker-icon")));
    if (!raf) raf = requestAnimationFrame(frame);
  }, { passive: true });
  document.documentElement.addEventListener("mouseleave", () => wrap.classList.remove("show"));
  addEventListener("mousedown", () => wrap.classList.add("press"));
  addEventListener("mouseup", () => wrap.classList.remove("press"));
})();
