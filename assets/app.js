(function () {
  const CFG = window.MAP_CONFIG;
  const ALL = (window.PLACES || []).filter((p) => p.lat && p.lng);
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KIND_LABEL = { cafe: "☕ 카페", food: "🍚 맛집", bakery: "🥐 빵집" };

  const state = { kind: "", tag: "", region: "", q: "", me: null, activeId: null };
  let adapter = null;

  // 블로그로 보내는 모든 링크에 출처 표시 (네이버 블로그 통계 > 유입분석에서 확인 가능)
  const blogLink = (url) => url;

  $("#blogLink").href = $("#blogLink2").href = blogLink(CFG.BLOG_URL);
  $("#countAll").textContent = ALL.length;

  // ───────── 필터 ─────────
  const distance = (a, b) => {
    const R = 6371e3, r = Math.PI / 180;
    const dx = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), dy = (b.lat - a.lat) * r;
    return Math.hypot(dx, dy) * R;
  };
  const matches = (p) => {
    if (state.kind && p.kind !== state.kind) return false;
    if (state.tag && !p.tags.includes(state.tag)) return false;
    if (state.region && p.region !== state.region) return false;
    if (state.q) {
      const hay = (p.name + " " + p.address + " " + p.title + " " + p.tags.join(" ") + " " + p.region).toLowerCase();
      if (!state.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  };
  const filtered = () => {
    const l = ALL.filter(matches);
    if (state.me) l.forEach((p) => (p._d = distance(state.me, p)));
    return state.me ? l.sort((a, b) => a._d - b._d) : l.sort((a, b) => b.date.localeCompare(a.date));
  };

  // ───────── 칩 ─────────
  const counts = (key, arr = ALL) => arr.reduce((m, p) => { (Array.isArray(p[key]) ? p[key] : [p[key]]).forEach((v) => v && (m[v] = (m[v] || 0) + 1)); return m; }, {});
  function chip(label, active, onClick) {
    const b = document.createElement("button");
    b.className = "chip" + (active ? " on" : ""); b.textContent = label; b.onclick = onClick; return b;
  }
  function renderChips() {
    const kc = counts("kind");
    const kEl = $("#kindChips"); kEl.replaceChildren(
      chip(`전체 ${ALL.length}`, !state.kind, () => set({ kind: "" })),
      ...Object.keys(KIND_LABEL).filter((k) => kc[k]).map((k) => chip(`${KIND_LABEL[k]} ${kc[k]}`, state.kind === k, () => set({ kind: state.kind === k ? "" : k }))));
    const tc = Object.entries(counts("tags")).filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]);
    $("#tagChips").replaceChildren(...tc.map(([t, n]) => chip(`#${t} ${n}`, state.tag === t, () => set({ tag: state.tag === t ? "" : t }))));
    const rc = Object.entries(counts("region")).sort((a, b) => b[1] - a[1]).slice(0, 14);
    $("#regionChips").replaceChildren(...rc.map(([r, n]) => chip(`${r} ${n}`, state.region === r, () => set({ region: state.region === r ? "" : r }))));
  }

  // ───────── 목록 / 카드 ─────────
  const fmtD = (m) => (m < 1000 ? Math.round(m / 10) * 10 + "m" : (m / 1000).toFixed(1) + "km");
  function renderList(list) {
    const ol = $("#list");
    ol.innerHTML = list.map((p) => `
      <li class="item${p.id === state.activeId ? " on" : ""}" data-id="${p.id}">
        <img loading="lazy" src="${esc(p.thumb)}" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">
        <div>
          <strong>${esc(p.name)}</strong>
          <span class="sub">${KIND_LABEL[p.kind] || ""} · ${esc(p.region)}${p._d != null && state.me ? " · " + fmtD(p._d) : ""}</span>
          <span class="tags">${p.tags.slice(0, 3).map((t) => "#" + esc(t)).join(" ")}</span>
        </div>
      </li>`).join("") || `<li class="empty">조건에 맞는 곳이 아직 없어요 🥲<br>필터를 풀어보세요</li>`;
    ol.querySelectorAll(".item").forEach((li) => (li.onclick = () => select(ALL.find((p) => p.id === li.dataset.id), true)));
  }
  function showCard(p) {
    const c = $("#card");
    c.hidden = false;
    c.innerHTML = `
      <button class="x" aria-label="닫기">×</button>
      <img src="${esc(p.thumb)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">
      <div class="body">
        <div class="sub">${KIND_LABEL[p.kind] || ""} · ${esc(p.region)} ${p.honest ? '<span class="stamp">내돈내산</span>' : ""}</div>
        <h2>${esc(p.name)}</h2>
        <p class="tags">${p.tags.map((t) => "#" + esc(t)).join(" ")}</p>
        <p class="sum">${esc(p.summary)}</p>
        <p class="addr">${esc(p.address)}</p>
        <div class="cta">
          <a class="primary" href="${blogLink(p.url)}" target="_blank" rel="noopener">후기 보러가기 →</a>
          <a href="https://map.naver.com/p/entry/place/${esc(p.placeId)}" target="_blank" rel="noopener">네이버지도</a>
        </div>
      </div>`;
    c.querySelector(".x").onclick = () => { c.hidden = true; state.activeId = null; adapter.setActive(null); refresh(false); };
  }

  // ───────── 동작 ─────────
  function select(p, pan) {
    if (!p) return;
    state.activeId = p.id;
    showCard(p); adapter.setActive(p.id);
    if (pan) adapter.focus(p);
    document.querySelectorAll(".item").forEach((li) => li.classList.toggle("on", li.dataset.id === p.id));
    document.body.classList.remove("sheet-open");
    history.replaceState(null, "", "#" + p.id);
    setTimeout(() => adapter.setActive(p.id), 60);
  }
  function refresh(fit = true) {
    const list = filtered();
    $("#countShown").textContent = `${list.length}곳 보는 중`;
    renderChips(); renderList(list);
    adapter.setPlaces(list, (p) => select(p, false));
    if (state.activeId) adapter.setActive(state.activeId);
    if (fit && list.length) adapter.fit(list);
  }
  function set(patch) { Object.assign(state, patch); refresh(); }

  $("#q").addEventListener("input", (e) => set({ q: e.target.value.trim() }));
  $("#resetBtn").onclick = () => { $("#q").value = ""; set({ kind: "", tag: "", region: "", q: "" }); };
  $("#randomBtn").onclick = () => {
    const pool = filtered(); if (!pool.length) return;
    select(pool[Math.floor(Math.random() * pool.length)], true);
  };
  $("#locBtn").onclick = () => {
    if (!navigator.geolocation) return alert("이 브라우저는 위치 기능을 지원하지 않아요");
    navigator.geolocation.getCurrentPosition((pos) => {
      state.me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      adapter.showMe(state.me.lat, state.me.lng); refresh(false);
    }, () => alert("위치 권한을 허용하면 가까운 순으로 보여드려요"));
  };
  $("#sheetBtn").onclick = () => document.body.classList.toggle("sheet-open");

  MapAdapter.create($("#map"), CFG).then((a) => {
    adapter = a; document.body.dataset.provider = a.provider;
    refresh(false); // 첫 화면은 config.js 의 CENTER(서울) 기준. 필터를 바꾸면 결과에 맞춰 이동
    document.querySelector("#mapWrap").addEventListener("click", (e) => { if (!e.target.closest("#card")) document.body.classList.remove("sheet-open"); });
    const hash = decodeURIComponent(location.hash.slice(1));
    const p = ALL.find((x) => x.id === hash);
    if (p) select(p, true);
    window.addEventListener("resize", () => a.resize());
  });
})();
