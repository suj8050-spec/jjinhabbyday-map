/* 모바일 화면(폭 820px 이하): 네이버 지도처럼
   - 위: 지도 위에 떠 있는 검색창 + 종류 칩(전체·카페·음식점·빵집)
   - 아래: 손가락으로 잡고 올리고 내리는 시트 (peek 살짝 → mid 절반 → full 크게)
   웹(넓은 화면)에서는 아무것도 하지 않는다. */
(function () {
  "use strict";
  const mq = matchMedia("(max-width: 820px)");
  const panel = document.querySelector("#panel");
  const brand = panel && panel.querySelector(".brand");
  const wrap = document.querySelector("#mapWrap");
  const sbox = document.querySelector("#sbox");
  const kind = document.querySelector("#kindChips");
  const card = document.querySelector("#card");
  const pop = document.querySelector("#bellPop");
  if (!panel || !brand || !wrap || !sbox || !kind) return;

  // 알림 팝업은 시트(transform) 밖에 둔다
  if (pop) document.body.appendChild(pop);

  const top = document.createElement("div");
  top.id = "mTop";

  let state = "peek", vis = 0, H = {}, dragging = false;
  const cssPx = (v) => parseFloat(v) || 0;

  function measure() {
    const vh = window.innerHeight;
    const topH = top.offsetHeight || 112;
    const peek = Math.min(brand.offsetHeight + 4, vh * 0.3);
    H = { vh, topH, peek, mid: Math.max(peek + 80, Math.round(vh * 0.55)), full: vh - topH - 6 };
    document.documentElement.style.setProperty("--peek", peek + "px");
    document.documentElement.style.setProperty("--topbar", topH + "px");
    panel.style.height = H.full + "px";
  }
  function place(v, animate) {
    vis = v;
    panel.style.transition = animate ? "transform .28s cubic-bezier(.2,.8,.2,1)" : "none";
    panel.style.transform = `translate3d(0, ${H.full - v}px, 0)`;
    document.documentElement.style.setProperty("--vis", v + "px");
  }
  function go(s, animate = true) {
    state = s;
    document.body.dataset.sheet = s;
    panel.style.overflowY = s === "full" ? "auto" : "hidden";
    if (s !== "full") panel.scrollTop = 0;
    place(H[s], animate);
  }

  function enable() {
    if (!top.isConnected) wrap.prepend(top);
    top.appendChild(sbox); top.appendChild(kind);
    document.body.classList.add("m-sheet");
    measure(); go(state, false);
  }
  function disable() {
    document.body.classList.remove("m-sheet");
    delete document.body.dataset.sheet;
    const tools = document.querySelector(".tools");
    if (tools) { tools.prepend(sbox); sbox.after(kind); }
    panel.style.cssText = "";
    ["--peek", "--vis", "--topbar"].forEach((k) => document.documentElement.style.removeProperty(k));
    top.remove();
  }
  const apply = () => (mq.matches ? enable() : disable());

  // ── 드래그 ──
  let sy = 0, sv = 0, st = 0, t0 = 0, lastY = 0, lastT = 0, vy = 0, armed = false;
  panel.addEventListener("touchstart", (e) => {
    if (!mq.matches || e.touches.length !== 1) return;
    armed = true; dragging = false;
    sy = lastY = e.touches[0].clientY; sv = vis; st = panel.scrollTop; t0 = lastT = Date.now(); vy = 0;
  }, { passive: true });
  panel.addEventListener("touchmove", (e) => {
    if (!armed || !mq.matches) return;
    const y = e.touches[0].clientY, dy = y - sy;
    if (!dragging) {
      if (Math.abs(dy) < 6) return;
      const onHeader = !!e.target.closest(".brand");
      // 머리글은 언제나 끌 수 있고, 목록은 맨 위일 때 아래로 / full이 아닐 때 위로 끌면 시트가 움직인다
      const canDrag = onHeader || (state !== "full" ? true : dy > 0 && panel.scrollTop <= 0);
      if (!canDrag) { armed = false; return; }
      dragging = true;
    }
    e.preventDefault();
    const now = Date.now(); vy = (y - lastY) / Math.max(1, now - lastT); lastY = y; lastT = now;
    place(Math.max(H.peek, Math.min(H.full, sv - dy)), false);
  }, { passive: false });
  const end = () => {
    if (!armed) return; armed = false;
    if (!dragging) return;
    dragging = false;
    const order = ["peek", "mid", "full"];
    // 빠르게 쓸어 올리면/내리면 한 단계, 아니면 가장 가까운 단계로
    const near = order.reduce((b, s) => (Math.abs(H[s] - vis) < Math.abs(H[b] - vis) ? s : b), "peek");
    let target = near;
    if (Math.abs(vy) > 0.5) {
      const i = order.indexOf(state);
      target = order[Math.max(0, Math.min(2, i + (vy < 0 ? 1 : -1)))];
    }
    go(target);
  };
  panel.addEventListener("touchend", end);
  panel.addEventListener("touchcancel", end);

  // 머리글을 톡 누르면 peek ↔ mid
  brand.addEventListener("click", (e) => {
    if (!mq.matches || e.target.closest("a, button, #home")) return;
    go(state === "peek" ? "mid" : "peek");
  });

  // 지도를 누르면 시트를 내린다 (카드·검색 영역·버튼 제외)
  wrap.addEventListener("click", (e) => {
    if (!mq.matches || state === "peek") return;
    if (e.target.closest("#card, #mTop, #locBtn, .leaflet-control, .km-control")) return;
    go("peek");
  });

  // 가게 카드가 열리면 목록 시트는 아래로 숨기고(카드가 그 자리를 차지), 카드를 닫으면 목록 시트가 다시 올라온다
  if (card) {
    new MutationObserver(() => {
      const open = !card.hidden;
      document.body.classList.toggle("card-open", open);
      if (!mq.matches) return;
      if (open) { state = "peek"; document.body.dataset.sheet = "peek"; panel.style.overflowY = "hidden"; panel.scrollTop = 0; place(-30, true); }
      else go("peek");
    }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
  }

  // 가게 카드도 시트처럼 잡고 올리고 내린다: 낮게(이름·태그만) / 중간(기본) / 크게(전체)
  if (card) {
    let cs = "mid", ch = 0, c0 = null, cdrag = false;
    const CH = () => { const top = (document.querySelector("#mTop") || {}).offsetHeight || 112;
      return { low: 168, mid: Math.round(window.innerHeight * 0.46), full: window.innerHeight - top - 6 }; };
    const setH = (h, animate) => {
      ch = h; card.classList.toggle("sliding", !animate);
      card.style.setProperty("--ch", h + "px");
    };
    const goCard = (s, animate = true) => {
      cs = s; const h = CH()[s]; setH(h, animate);
      card.style.overflowY = s === "full" ? "auto" : "hidden";
      if (s !== "full") card.scrollTop = 0;
    };
    new MutationObserver(() => { if (!card.hidden && mq.matches) goCard("mid", false); }).observe(card, { attributes: true, attributeFilter: ["hidden"] });
    // 카드 내용이 새로 그려지면(다른 가게) 중간 높이로
    new MutationObserver(() => { if (!card.hidden && mq.matches && !cdrag) goCard("mid", false); }).observe(card, { childList: true });
    card.addEventListener("touchstart", (e) => {
      if (!mq.matches || e.touches.length !== 1 || e.target.closest("a, input, textarea, button:not(.x)")) { c0 = null; return; }
      const t = e.touches[0], r = card.getBoundingClientRect();
      c0 = { y: t.clientY, h: ch || CH().mid, mode: null, head: t.clientY - r.top < 64, t: Date.now(), ly: t.clientY, lt: Date.now(), v: 0 };
    }, { passive: true });
    card.addEventListener("touchmove", (e) => {
      if (!c0) return;
      const y = e.touches[0].clientY, dy = c0.y - y, B = CH(), now = Date.now();
      c0.v = (c0.ly - y) / Math.max(1, now - c0.lt); c0.ly = y; c0.lt = now;
      if (!c0.mode) {
        if (Math.abs(dy) < 6) return;
        const atTop = card.scrollTop <= 0;
        if (c0.head) c0.mode = "drag";
        else if (dy > 0 && cs !== "full") c0.mode = "drag";               // 위로: 먼저 카드를 키운다
        else if (dy < 0 && atTop && (cs !== "low")) c0.mode = "drag";     // 아래로(맨 위일 때): 카드를 줄인다
        else c0.mode = "scroll";
        if (c0.mode === "drag") { cdrag = true; card.style.overflowY = "hidden"; }
      }
      if (c0.mode !== "drag") return;
      e.preventDefault();
      setH(Math.max(B.low - 20, Math.min(B.full, c0.h + dy)), false);
    }, { passive: false });
    const cend = () => {
      if (!c0 || c0.mode !== "drag") { c0 = null; return; }
      const B = CH(), v = c0.v, order = ["low", "mid", "full"];
      let i = order.indexOf(cs);
      if (Math.abs(v) > 0.5) i = Math.max(0, Math.min(2, i + (v > 0 ? 1 : -1)));
      else i = order.reduce((b, k, n) => (Math.abs(B[k] - ch) < Math.abs(B[order[b]] - ch) ? n : b), 0);
      c0 = null; cdrag = false; goCard(order[i], true);
    };
    card.addEventListener("touchend", cend); card.addEventListener("touchcancel", cend);
    window.addEventListener("resize", () => { if (mq.matches && !card.hidden && !cdrag) goCard(cs, false); });
  }

  // 검색창에 글자를 쓰기 시작하면 시트를 절반까지 올려 결과 목록이 보이게
  const q = document.querySelector("#q");
  if (q) q.addEventListener("input", () => { if (mq.matches && q.value.trim() && state === "peek") go("mid"); });
  // 종류 칩을 누르면 결과가 바로 지도에 보이도록 시트는 그대로 둔다 (지도를 가리지 않음)

  window.addEventListener("resize", () => { if (mq.matches && !dragging) { measure(); go(state, false); } });
  window.addEventListener("orientationchange", () => setTimeout(() => { if (mq.matches) { measure(); go(state, false); } }, 200));
  mq.addEventListener ? mq.addEventListener("change", apply) : mq.addListener(apply);
  apply();
  // 폰트·장식이 늦게 그려져도 높이를 다시 잰다
  setTimeout(() => { if (mq.matches) { measure(); go(state, false); } }, 600);
  setTimeout(() => { if (mq.matches) { measure(); go(state, false); } }, 2000);
})();
