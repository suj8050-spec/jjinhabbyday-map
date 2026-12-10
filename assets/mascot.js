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
    #mcSwitch { white-space: nowrap; flex: none; border: 1px solid var(--line, #eadfd2); background: #fff; border-radius: 99px; padding: 4px 10px; font: inherit; font-size: 11.5px; font-weight: 700; color: #5b4636; }
    #mcSwitch:hover { background: #fff6ee; }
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
  setInterval(() => { if (!manual) render(); }, 30000);

  // 다른 시간대 모습 미리보기: 푸터의 버튼을 누를 때마다 커피 → 식곤증 → 폰 → 취침 순으로 바뀐다
  const NAMES = ["", "☕ 커피 타임", "😪 식곤증", "📱 폰 삼매경", "🌙 꿀잠"];
  const btn = document.createElement("button");
  btn.type = "button";
  btn.id = "mcSwitch";
  const label = () => (btn.textContent = `🐶 ${NAMES[cur]} ▶`);
  label();
  btn.addEventListener("click", () => { manual = (cur % 4) + 1; show(manual); label(); });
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
