/* 연말 분위기: 12/1 ~ 1/6 에만 왼쪽 패널에 눈·전구·트리·산타 모자를 얹는다.
   미리보기: 주소 뒤에 ?xmas=1 / 끄기: ?xmas=0 */
(function () {
  "use strict";
  const q = new URLSearchParams(location.search).get("xmas");
  const d = new Date(), m = d.getMonth() + 1, day = d.getDate();
  const season = m === 12 || (m === 1 && day <= 6);
  if (q === "0" || (!season && q !== "1")) return;

  const panel = document.querySelector("#panel");
  const brand = panel && panel.querySelector(".brand");
  if (!panel || !brand) return;
  document.documentElement.classList.add("xmas");

  const css = document.createElement("style");
  css.textContent = `
    /* 눈: 패널 위에 가볍게 흩날린다 (클릭은 통과) */
    #xSnow { position: sticky; top: 0; height: 0; z-index: 30; pointer-events: none; }
    #xSnow .box { position: absolute; left: 0; top: 0; width: 100%; height: 100dvh; overflow: hidden; }
    #xSnow i { position: absolute; top: -12px; border-radius: 50%; background: #fff; box-shadow: 0 0 3px rgba(150,170,200,.7); opacity: .9; animation: xFall linear infinite; }
    @keyframes xFall { 0% { transform: translate3d(0,-10px,0) } 50% { transform: translate3d(var(--dx),50dvh,0) } 100% { transform: translate3d(calc(var(--dx) * -.6),104dvh,0) } }
    /* 전구 줄 */
    #xLights { position: absolute; left: 0; right: 0; top: 0; height: 26px; pointer-events: none; overflow: hidden; }
    #xLights svg { width: 100%; height: 26px; display: block; }
    #xLights .b { animation: xBlink 1.8s ease-in-out infinite; }
    @keyframes xBlink { 0%,100% { opacity: 1 } 50% { opacity: .28 } }
    /* 트리 + 모자 */
    #xTree { position: absolute; right: 20px; top: 66px; width: 38px; height: 48px; pointer-events: none; transform-origin: 50% 100%; animation: xSway 4s ease-in-out infinite; }
    #xTree .st { animation: xTwinkle 1.4s ease-in-out infinite; transform-origin: 22px 6px; }
    @keyframes xSway { 0%,100% { transform: rotate(-2deg) } 50% { transform: rotate(2deg) } }
    @keyframes xTwinkle { 0%,100% { transform: scale(1) } 50% { transform: scale(1.3) } }
    #xHat { position: absolute; left: -3px; top: -17px; width: 34px; height: 26px; pointer-events: none; transform: rotate(-14deg); }
    html.xmas h1 { position: relative; }
    html.xmas .brand { position: relative; }
    html.xmas .brand { padding-top: 28px; padding-bottom: 18px; }
    html.xmas .tagline { padding-right: 56px; }
    html.xmas .brand::before { top: 12px; }
    @media (max-width: 820px) { html.xmas .brand { padding-top: 34px; } #xLights { top: 18px; } #xSnow .box { height: 78dvh; } }
    @media (prefers-reduced-motion: reduce) { #xSnow, #xTree, #xLights .b, #xTree .st { animation: none !important; } }
  `;
  document.head.appendChild(css);

  // 전구 줄: 늘어진 곡선에 색색 전구
  const COLORS = ["#ff5a3c", "#ffc94d", "#4cc38a", "#5aa9ff", "#ff7eb6"];
  let bulbs = "", w = 400;
  for (let k = 0; k < 11; k++) {
    const x = 18 + k * 36.4, y = 7 + Math.sin((k / 10) * Math.PI) * 5 + (k % 2) * 3;
    bulbs += `<g class="b" style="animation-delay:${(k % 5) * 0.32}s"><path d="M${x} ${y} v3" stroke="#6b5a4a" stroke-width="1.4"/><ellipse cx="${x}" cy="${y + 7}" rx="3.6" ry="5" fill="${COLORS[k % 5]}"/><ellipse cx="${x - 1}" cy="${y + 5.5}" rx="1" ry="1.6" fill="#fff" opacity=".7"/></g>`;
  }
  const lights = document.createElement("div");
  lights.id = "xLights";
  lights.innerHTML = `<svg viewBox="0 0 ${w} 26" preserveAspectRatio="none"><path d="M-4 3 Q 100 14 200 8 T 404 4" fill="none" stroke="#6b5a4a" stroke-width="1.6"/>${bulbs}</svg>`;
  brand.prepend(lights);

  // 트리
  const tree = document.createElement("div");
  tree.id = "xTree";
  tree.innerHTML = `<svg viewBox="0 0 44 56" width="38" height="48" aria-hidden="true">
    <rect x="19" y="47" width="6" height="8" rx="1.5" fill="#8a5a3b"/>
    <path d="M22 9 L35 26 H9z" fill="#3fa66a"/><path d="M22 18 L38 38 H6z" fill="#34965d"/><path d="M22 28 L41 49 H3z" fill="#2c8652"/>
    <path d="M9 26h26M6 38h32" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".55" stroke-dasharray="1 5"/>
    <circle cx="16" cy="33" r="2.4" fill="#ff5a3c"/><circle cx="27" cy="31" r="2.2" fill="#ffc94d"/><circle cx="13" cy="44" r="2.4" fill="#5aa9ff"/><circle cx="31" cy="43" r="2.4" fill="#ff7eb6"/><circle cx="22" cy="40" r="2.2" fill="#ffc94d"/><circle cx="22" cy="22" r="2" fill="#ff5a3c"/>
    <path class="st" d="M22 0l2.2 4.6 5 .6-3.7 3.4 1 5-4.5-2.5-4.5 2.5 1-5-3.7-3.4 5-.6z" fill="#ffc94d"/></svg>`;
  brand.appendChild(tree);

  // 산타 모자 (로고 위)
  const home = document.querySelector("#home");
  if (home) {
    const hat = document.createElement("span");
    hat.id = "xHat";
    hat.innerHTML = `<svg viewBox="0 0 34 26" width="34" height="26" aria-hidden="true"><path d="M3 22 C5 6 18 2 26 12 L31 14 C32 18 31 22 31 22z" fill="#e8402f"/><path d="M2 21 h30 v5 q-15 3 -30 0z" fill="#fff"/><circle cx="30" cy="13" r="4" fill="#fff"/></svg>`;
    home.appendChild(hat);
  }

  // 눈송이
  const snow = document.createElement("div");
  snow.id = "xSnow";
  let flakes = "";
  for (let k = 0; k < 34; k++) {
    const s = 3 + Math.random() * 4.5;
    flakes += `<i style="left:${(Math.random() * 100).toFixed(1)}%;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;--dx:${(Math.random() * 60 - 30).toFixed(0)}px;animation-duration:${(7 + Math.random() * 9).toFixed(1)}s;animation-delay:-${(Math.random() * 14).toFixed(1)}s;opacity:${(0.55 + Math.random() * 0.4).toFixed(2)}"></i>`;
  }
  snow.innerHTML = `<div class="box">${flakes}</div>`;
  panel.prepend(snow);
})();
