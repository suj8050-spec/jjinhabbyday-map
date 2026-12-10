/* 연말 분위기: 12/1 ~ 1/6 에만 왼쪽 패널에 전구·트리·산타 모자·눈을 얹는다.
   그림체는 마스코트(두꺼운 갈색 윤곽선 + 말랑한 파스텔 + 볼터치)에 맞춘다.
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

  const INK = "#3d302b"; // 마스코트 윤곽선 색
  const L = `stroke="${INK}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`;

  const css = document.createElement("style");
  css.textContent = `
    .xd { filter: url(#xWobble); }
    /* 눈: 윤곽선 있는 말랑한 눈송이 + 노란 반짝이 */
    #xSnow { position: sticky; top: 0; height: 0; z-index: 30; pointer-events: none; }
    #xSnow .box { position: absolute; left: 0; top: 0; width: 100%; height: 100dvh; overflow: hidden; }
    #xSnow i { position: absolute; top: -16px; border-radius: 50%; background: #fff; box-shadow: 0 0 4px rgba(255,255,255,.9), 0 0 2px rgba(150,170,200,.5); animation: xFall linear infinite; }
    #xSnow b { position: absolute; top: -16px; background: #ffd24d; clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); animation: xFall linear infinite; }
    @keyframes xFall { 0% { transform: translate3d(0,-10px,0) rotate(0) } 50% { transform: translate3d(var(--dx),50dvh,0) rotate(90deg) } 100% { transform: translate3d(calc(var(--dx) * -.6),104dvh,0) rotate(180deg) } }
    /* 전구 줄 */
    #xLights { position: absolute; left: 0; right: 0; top: 0; height: 32px; pointer-events: none; overflow: hidden; }
    #xLights svg { width: 100%; height: 32px; display: block; }
    #xLights .b { animation: xBlink 1.8s ease-in-out infinite; }
    @keyframes xBlink { 0%,100% { opacity: 1 } 50% { opacity: .35 } }
    /* 트리 */
    #xTree { position: absolute; right: 16px; top: 62px; width: 58px; height: 64px; pointer-events: none; transform-origin: 50% 100%; animation: xSway 4s ease-in-out infinite; }
    #xTree .st { animation: xTwinkle 1.4s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
    @keyframes xSway { 0%,100% { transform: rotate(-2deg) } 50% { transform: rotate(2deg) } }
    @keyframes xTwinkle { 0%,100% { transform: scale(1) } 50% { transform: scale(1.22) } }
    /* 리스 */
    #xWreath { position: absolute; left: -9px; top: -9px; width: 58px; height: 58px; pointer-events: none; z-index: 2; }
    /* 산타 모자 */
    #xHat { position: absolute; left: -6px; top: -20px; width: 40px; height: 32px; pointer-events: none; transform: rotate(-12deg); }
    html.xmas h1 { position: relative; }
    html.xmas .brand { position: relative; padding-top: 32px; padding-bottom: 40px; }
    html.xmas .tagline { padding-right: 76px; }
    html.xmas .brand::before { top: 12px; }
    @media (max-width: 820px) { html.xmas .brand { padding-top: 38px; } #xLights { top: 18px; } #xSnow .box { height: 78dvh; } }
    @media (prefers-reduced-motion: reduce) { #xSnow, #xTree, #xLights .b, #xTree .st { animation: none !important; } }
  `;
  document.head.appendChild(css);

  // 손으로 그린 듯 선이 살짝 일렁이게 하는 필터
  const defs = document.createElement("div");
  defs.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
  defs.innerHTML = `<svg width="0" height="0" aria-hidden="true"><filter id="xWobble" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="4" result="n"/><feDisplacementMap in="SourceGraphic" in2="n" scale="2.2"/></filter></svg>`;
  document.body.appendChild(defs);

  // 전구 줄
  const FILL = ["#ff8f80", "#ffd36b", "#8fd9ab", "#8cc8ff", "#ffa9cf"];
  let bulbs = "";
  for (let k = 0; k < 10; k++) {
    const x = 20 + k * 40, y = 8 + Math.sin((k / 9) * Math.PI) * 5 + (k % 2) * 3;
    bulbs += `<g class="b" style="animation-delay:${(k % 5) * 0.34}s"><rect x="${x - 3}" y="${y}" width="6" height="5" rx="1.5" fill="#b9a89a" ${L} stroke-width="1.6"/><path d="M${x} ${y + 5} c-6 2 -6 11 0 13 c6 -2 6 -11 0 -13z" fill="${FILL[k % 5]}" ${L} stroke-width="2"/><circle cx="${x - 1.8}" cy="${y + 11}" r="1.5" fill="#fff" opacity=".85"/></g>`;
  }
  const lights = document.createElement("div");
  lights.id = "xLights";
  lights.innerHTML = `<svg class="xd" viewBox="0 0 400 32" preserveAspectRatio="none"><path d="M-4 4 Q 100 15 200 9 T 404 5" fill="none" ${L} stroke-width="2.2"/>${bulbs}</svg>`;
  brand.prepend(lights);

  // 트리 (볼터치 있는 말랑한 트리 + 선물)
  const tree = document.createElement("div");
  tree.id = "xTree";
  tree.innerHTML = `<svg class="xd" viewBox="0 0 58 64" width="58" height="64" aria-hidden="true">
    <rect x="24" y="48" width="9" height="9" rx="2" fill="#d9a877" ${L}/>
    <path d="M29 11 C24 18 15 24 13 29 C11 33 15 33 18 33 H40 C43 33 47 33 45 29 C43 24 34 18 29 11z" fill="#8fd6a2" ${L}/>
    <path d="M29 22 C22 30 11 36 9 42 C7 47 12 47 16 47 H42 C46 47 51 47 49 42 C47 36 36 30 29 22z" fill="#74c58d" ${L}/>
    <path d="M18 33c3 2 6 2 9 0M33 46c2 1 5 1 7 0" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9" fill="none"/>
    <circle cx="23" cy="39" r="3.2" fill="#ffb0b8" opacity=".9"/><circle cx="35" cy="39" r="3.2" fill="#ffb0b8" opacity=".9"/>
    <path d="M26 39.5q3 2.5 6 0" stroke="${INK}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
    <circle cx="23" cy="28" r="2.6" fill="#ff8f80" ${L} stroke-width="1.8"/><circle cx="35" cy="29" r="2.4" fill="#ffd36b" ${L} stroke-width="1.8"/><circle cx="15" cy="44" r="2.4" fill="#8cc8ff" ${L} stroke-width="1.8"/><circle cx="44" cy="44" r="2.4" fill="#ffa9cf" ${L} stroke-width="1.8"/>
    <g class="st"><path d="M29 0 l2.8 5.4 6 .8 -4.4 4.1 1.1 6 -5.5 -2.9 -5.5 2.9 1.1 -6 -4.4 -4.1 6 -.8z" fill="#ffd24d" ${L} stroke-width="2.2"/></g>
    <g><rect x="1" y="52" width="14" height="10" rx="2" fill="#ffa9b0" ${L} stroke-width="2.2"/><path d="M8 52v10M1 57h14" stroke="#fff" stroke-width="2" opacity=".85"/><path d="M8 52c-4-5-7-1-4 0M8 52c4-5 7-1 4 0" fill="none" ${L} stroke-width="1.8"/></g>
    <g><rect x="43" y="54" width="13" height="8" rx="2" fill="#a9d4ff" ${L} stroke-width="2.2"/><path d="M49.5 54v8" stroke="#fff" stroke-width="2" opacity=".9"/></g></svg>`;
  brand.appendChild(tree);

  // 크리스마스 리스 (로고 둘레)
  const home = document.querySelector("#home");
  if (home) {
    const logo = home.querySelector(".logo");
    const wrap = document.createElement("span");
    wrap.style.cssText = "position:relative;display:inline-block;vertical-align:middle;margin:0 6px 0 8px";
    logo.replaceWith(wrap); wrap.appendChild(logo);
    let leaves = "";
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2, cx = 29 + Math.cos(a) * 24, cy = 29 + Math.sin(a) * 24, rot = (a * 180) / Math.PI + (k % 2 ? 35 : -35);
      leaves += `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="7" ry="3.8" transform="rotate(${rot.toFixed(0)} ${cx.toFixed(1)} ${cy.toFixed(1)})" fill="${k % 2 ? "#74c58d" : "#8fd6a2"}" ${L} stroke-width="2"/>`;
    }
    const berries = [[0.9, "#ff8f80"], [2.3, "#ff8f80"], [3.6, "#ffd36b"], [5.2, "#ff8f80"]]
      .map(([a, c]) => `<circle cx="${(29 + Math.cos(a) * 24).toFixed(1)}" cy="${(29 + Math.sin(a) * 24).toFixed(1)}" r="3" fill="${c}" ${L} stroke-width="1.8"/>`).join("");
    const wr = document.createElement("span");
    wr.id = "xWreath";
    wr.innerHTML = `<svg class="xd" viewBox="0 0 58 58" width="58" height="58" aria-hidden="true">${leaves}${berries}
      <path d="M29 51 c-5 -2 -9 1 -7 5 c3 1 6 -1 7 -5 c1 4 4 6 7 5 c2 -4 -2 -7 -7 -5z" fill="#ff8f80" ${L} stroke-width="2"/><circle cx="29" cy="52" r="2.2" fill="#ffb0b8" ${L} stroke-width="1.6"/></svg>`;
    wrap.appendChild(wr);
  }

  // 눈송이 + 반짝이
  const snow = document.createElement("div");
  snow.id = "xSnow";
  let flakes = "";
  for (let k = 0; k < 30; k++) {
    const sp = k % 6 === 0, s = sp ? 9 + Math.random() * 5 : 5 + Math.random() * 5;
    const tag = sp ? "b" : "i";
    flakes += `<${tag} style="left:${(Math.random() * 100).toFixed(1)}%;width:${s.toFixed(1)}px;height:${s.toFixed(1)}px;--dx:${(Math.random() * 60 - 30).toFixed(0)}px;animation-duration:${(8 + Math.random() * 9).toFixed(1)}s;animation-delay:-${(Math.random() * 14).toFixed(1)}s"></${tag}>`;
  }
  snow.innerHTML = `<div class="box">${flakes}</div>`;
  panel.prepend(snow);
})();
