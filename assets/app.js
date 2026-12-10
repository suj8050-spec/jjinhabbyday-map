(function () {
  const CFG = window.MAP_CONFIG;
  const ALL = (window.PLACES || []).filter((p) => p.lat && p.lng);
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KIND_LABEL = { cafe: "☕ 카페", food: "🍚 맛집", bakery: "🥐 빵집" };

  const state = { kind: "", cuisine: "", tag: "", area: "", region: "", group: "", q: "", me: null, activeId: null };
  // 종류별로 보여줄 보조 필터. 처음엔 항상 '전체'
  const CUISINES = [["한식", "🍚"], ["일식", "🍣"], ["중식", "🥟"], ["양식", "🍝"], ["아시안", "🍜"], ["주점", "🍺"], ["기타", "🍽"]];
  const TAG_LABEL = { 노트북: "💻 노트북", 커피: "☕ 커피 맛집", 디저트: "🍰 디저트", "뷰·감성": "🌿 뷰·감성", 조용한: "🤫 조용한",
    혼밥: "🙋 혼밥", "모임·회식": "👥 모임·회식", 데이트: "💕 데이트", 가성비: "💸 가성비" };
  // 하위 칩: 카페는 목적, 맛집은 음식 종류 + 상황(혼밥·모임·회식…), 빵집·전체는 없음 (지역 칩은 항상 아래에)
  const TAGS_BY_KIND = { cafe: ["노트북", "커피", "디저트", "뷰·감성", "조용한"], food: ["혼밥", "모임·회식", "데이트", "가성비"] };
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
    if (state.cuisine && p.cuisine !== state.cuisine) return false;
    if (state.tag && !p.tags.includes(state.tag)) return false;
    if (state.area && p.area !== state.area) return false;
    if (state.region && p.region !== state.region) return false;
    if (state.group && p.group !== state.group) return false;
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
    const pick = (k) => set({ kind: state.kind === k ? "" : k, cuisine: "", tag: "" });
    const allChip = chip(`전체 ${ALL.length}`, !state.kind, () => set({ kind: "", cuisine: "", tag: "" }));
    allChip.classList.add("all");
    $("#kindChips").replaceChildren(allChip,
      ...Object.keys(KIND_LABEL).filter((k) => kc[k]).map((k) => chip(`${KIND_LABEL[k]} ${kc[k]}`, state.kind === k, () => pick(k))));

    // 맛집을 고르면 음식 종류(한식·일식·…) 한 줄이 더 나온다
    const inKind = ALL.filter((p) => !state.kind || p.kind === state.kind);
    const cEl = $("#cuisineChips");
    cEl.hidden = state.kind !== "food";
    if (state.kind === "food") {
      const cc = counts("cuisine", inKind);
      cEl.replaceChildren(
        chip(`전체 ${inKind.length}`, !state.cuisine, () => set({ cuisine: "" })),
        ...CUISINES.filter(([c]) => cc[c]).map(([c, e]) => chip(`${e} ${c} ${cc[c]}`, state.cuisine === c, () => set({ cuisine: state.cuisine === c ? "" : c }))));
    }
    // 목적·취향 태그 (종류에 맞는 것만, 해당 글이 있는 것만)
    const base = inKind.filter((p) => !state.cuisine || p.cuisine === state.cuisine);
    const tc = counts("tags", base);
    const tagChips = (TAGS_BY_KIND[state.kind] || []).filter((t) => tc[t] || state.tag === t)
      .map((t) => chip(`${TAG_LABEL[t] || "#" + t} ${tc[t] || 0}`, state.tag === t, () => set({ tag: state.tag === t ? "" : t })));
    $("#tagChips").hidden = !tagChips.length;
    $("#tagChips").dataset.label = state.kind === "food" ? "상황" : "목적";
    cEl.dataset.label = "음식 종류";
    $("#tagChips").replaceChildren(...tagChips);
    // 지역: 전체 / 서울 / 서울 외 → 서울이면 구, 서울 외면 시·도 묶음(경기·인천, 제주, 강원 …)
    const ac = counts("area");
    const area = (v) => set({ area: v, region: "", group: "" });
    const areaAll = chip(`전체 ${ALL.length}`, !state.area, () => area(""));
    areaAll.classList.add("all");
    $("#areaChips").replaceChildren(areaAll,
      ...["서울", "서울 외"].filter((v) => ac[v]).map((v) => chip(`${v} ${ac[v]}`, state.area === v, () => area(state.area === v ? "" : v))));
    const rEl = $("#regionChips");
    rEl.hidden = !state.area;
    if (state.area === "서울") {
      const rc = Object.entries(counts("region", ALL.filter((p) => p.area === "서울"))).sort((x, y) => y[1] - x[1]);
      rEl.replaceChildren(...rc.map(([r, n]) => chip(`${r} ${n}`, state.region === r, () => set({ region: state.region === r ? "" : r }))));
    } else if (state.area === "서울 외") {
      const gc = Object.entries(counts("group", ALL.filter((p) => p.area === "서울 외"))).sort((x, y) => y[1] - x[1]);
      rEl.replaceChildren(...gc.map(([g, n]) => chip(`${g} ${n}`, state.group === g, () => set({ group: state.group === g ? "" : g }))));
    }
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
          <span class="sub">${KIND_LABEL[p.kind] || ""}${p.cuisine ? " " + esc(p.cuisine) : ""} · ${esc(p.region)}${p._d != null && state.me ? " · " + fmtD(p._d) : ""}</span>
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
        <div class="sub">${KIND_LABEL[p.kind] || ""}${p.cuisine ? " " + esc(p.cuisine) : ""} · ${esc(p.region)} ${p.honest ? '<span class="stamp">내돈내산</span>' : ""}</div>
        <h2>${esc(p.name)}</h2>
        <p class="tags">${p.tags.map((t) => "#" + esc(t)).join(" ")}</p>
        <p class="sum">${esc(p.summary)}</p>
        <p class="addr">${esc(p.address)}</p>
        <div class="cta">
          <a class="primary" href="${blogLink(p.url)}" target="_blank" rel="noopener">후기 보러가기 →</a>
          <a href="https://map.naver.com/p/entry/place/${esc(p.placeId)}" target="_blank" rel="noopener">네이버지도</a>
          <button type="button" class="share">🔗 공유</button>
        </div>
        <section class="cm"></section>
      </div>`;
    c.querySelector(".share").onclick = () => share(p);
    Comments.mount(c.querySelector(".cm"), p);
    c.querySelector(".x").onclick = () => { c.hidden = true; state.activeId = null; adapter.setActive(null); refresh(false); };
  }

  // 공유: 네이버 지도 장소 주소. 폰은 공유 시트, 컴퓨터는 주소 복사
  function toast(msg) {
    let t = $("#toast");
    if (!t) { t = document.createElement("div"); t.id = "toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("show"), 1800);
  }
  async function share(p) {
    const url = `https://map.naver.com/p/entry/place/${p.placeId}`;
    if (navigator.share) {
      try { await navigator.share({ title: p.name, text: `${p.name} (${p.region})`, url }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    try { await navigator.clipboard.writeText(url); }
    catch { const t = document.createElement("textarea"); t.value = url; document.body.appendChild(t); t.select(); document.execCommand("copy"); t.remove(); }
    toast("네이버 지도 주소를 복사했어요 🔗");
  }

  // ───────── 동작 ─────────
  function select(p, pan) {
    if (!p) return;
    state.activeId = p.id;
    showCard(p); adapter.setActive(p.id);
    // 카드가 선택한 핀을 가리지 않도록, 카드 위치를 재서 핀이 보이는 빈 공간 가운데로 지도를 민다
    // (모바일: 카드가 아래를 덮음 → 핀을 위로 / 데스크톱: 카드가 왼쪽 아래 → 핀을 오른쪽으로)
    const cr = $("#card").getBoundingClientRect(), wr = $("#mapWrap").getBoundingClientRect();
    const wide = cr.width > wr.width * 0.8;
    adapter.focus(p, wide ? 0 : -Math.round((cr.right - wr.left) / 2), wide ? Math.round((wr.bottom - cr.top) / 2 - 10) : 0);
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
  $("#resetBtn").onclick = () => { $("#q").value = ""; set({ kind: "", cuisine: "", tag: "", area: "", region: "", group: "", q: "" }); };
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
