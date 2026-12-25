(function () {
  const CFG = window.MAP_CONFIG;
  const ALL = (window.PLACES || []).filter((p) => p.lat && p.lng);
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const KIND_LABEL = { cafe: "카페", food: "음식점", bakery: "빵집" };

  // 칩은 여러 개 고를 수 있다(같은 줄 안에서는 '또는', 줄끼리는 '그리고'). 홈 = 마포구(가장 많은 곳)
  const home = () => ({ kind: [], cuisine: [], tag: [], area: ["서울"], region: ["마포구"], group: [], q: "", qp: null, saved: null, view: null });
  const state = { ...home(), me: null, activeId: null };
  const none = () => ({ kind: [], cuisine: [], tag: [], area: [], region: [], group: [], q: "", qp: null, saved: null, view: null });
  const has = (k, v) => state[k].includes(v);
  const tog = (k, v) => set({ [k]: has(k, v) ? state[k].filter((x) => x !== v) : [...state[k], v] });
  // 종류별로 보여줄 보조 필터. 처음엔 항상 '전체'
  const CUISINES = [["한식", "🍚"], ["일식", "🍣"], ["중식", "🥟"], ["양식", "🍝"], ["아시안", "🍜"], ["주점", "🍺"], ["간식", "🍡"]];
  const TAG_LABEL = { 노트북: "💻 노트북 펼치러", 커피: "☕ 커피에 진심", 디저트: "🍰 디저트에 진심", "그 외": "그 외", "뷰·감성": "🌿 뷰·감성", 조용한: "🤫 조용한",
    혼밥: "🙋 나 혼자", 데이트: "👫 둘이서", "모임·회식": "👥 여럿이서", 가성비: "💸 가성비" };
  // 하위 칩: 카페는 목적, 맛집은 음식 종류 + 상황(혼밥·모임·회식…), 빵집·전체는 없음 (지역 칩은 항상 아래에)
  const TAGS_BY_KIND = { cafe: ["노트북", "커피", "디저트", "그 외"], food: [] };
  let adapter = null;

  // 블로그로 보내는 모든 링크에 출처 표시 (네이버 블로그 통계 > 유입분석에서 확인 가능)
  // 지도 → 블로그 링크에는 유입 경로(UTM)를 붙인다
  const blogLink = (url) => url + (url.includes("?") ? "&" : "?") + "utm_source=map&utm_medium=referral";

  // GA4: config.js 의 GA_MEASUREMENT_ID 가 있을 때만 켜진다
  const GA = CFG.GA_MEASUREMENT_ID;
  if (GA) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    gtag("js", new Date()); gtag("config", GA);
    const g = document.createElement("script"); g.async = true;
    g.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(GA);
    document.head.appendChild(g);
  }
  const track = (name, params) => { if (window.gtag) gtag("event", name, params || {}); };

  $("#blogLink").href = blogLink(CFG.BLOG_URL);
  $("#blogLink").addEventListener("click", () => track("blog_button_click", { link_url: $("#blogLink").href }));

  // ───────── 필터 ─────────
  const distance = (a, b) => {
    const R = 6371e3, r = Math.PI / 180;
    const dx = (b.lng - a.lng) * r * Math.cos(((a.lat + b.lat) / 2) * r), dy = (b.lat - a.lat) * r;
    return Math.hypot(dx, dy) * R;
  };
  // skip: 숫자를 셀 때 '그 칩이 속한 줄'의 선택은 빼고 계산한다 (그 칩을 눌렀을 때 나올 곳 수)
  // 카페 취향 태그 3가지. '그 외' = 셋 중 어느 것도 아닌 카페 (필터로만 쓰고 카드·목록에는 표시하지 않음)
  const CAFE_TAGS = ["노트북", "커피", "디저트"];
  const tagHit = (p, t) => (t === "그 외" ? p.kind === "cafe" && !p.tags.some((x) => CAFE_TAGS.includes(x)) : p.tags.includes(t));
  const FOOD_TAGS = TAGS_BY_KIND.food;
  const WHO = FOOD_TAGS; // 나 혼자 / 둘이서 / 여럿이서 는 하나만 고른다
  const pickWho = (t) => set({ tag: has("tag", t) ? state.tag.filter((x) => x !== t) : [...state.tag.filter((x) => !WHO.includes(x)), t] });
  const smallTags = (p) => {
    const pill = (s) => `<i class="mtag">${s}</i>`;
    if (p.kind === "cafe") return CAFE_TAGS.filter((t) => p.tags.includes(t)).map((t) => pill(TAG_LABEL[t])).join("");
    if (p.kind === "food") {
      const c = CUISINES.find((x) => x[0] === p.cuisine);
      return (c ? pill(`${c[1]} ${c[0]}`) : "");
    }
    return "";
  };
  // 상세 카드용 태그: 배경 없는 선 아이콘(Lucide 스타일) + 글자. 목록·필터의 이모지 칩은 그대로 둔다
  const LI = (d) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const LUCIDE = {
    laptop: LI('<path d="M20 16V7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9m16 0H4m16 0 1.28 2.55a1 1 0 0 1-.9 1.45H3.62a1 1 0 0 1-.9-1.45L4 16"/>'),
    coffee: LI('<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>'),
    cake: LI('<path d="M3 11.5 14 4c3.6 1.5 7 5 7 8v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1Z"/><path d="M3 15.5h18"/><path d="M14 4v8.5"/>'),
    soup: LI('<path d="M12 21a9 9 0 0 0 9-9H3a9 9 0 0 0 9 9Z"/><path d="M7 21h10"/><path d="M19.5 12 22 6"/><path d="M16.25 3c.27.1.8.53.75 1.36-.06.83-.93 1.2-1 2.02-.05.78.34 1.24.73 1.62"/><path d="M11.25 3c.27.1.8.53.74 1.36-.05.83-.93 1.2-.98 2.02-.06.78.33 1.24.72 1.62"/><path d="M6.25 3c.27.1.8.53.75 1.36-.06.83-.93 1.2-1 2.02-.05.78.34 1.24.74 1.62"/>'),
    fish: LI('<path d="M6.5 12c.94-3.46 4.94-6 8.5-6 3.56 0 6.06 2.54 7 6-.94 3.47-3.44 6-7 6s-7.56-2.53-8.5-6Z"/><path d="M18 12v.5"/><path d="M16 17.93a9.77 9.77 0 0 1 0-11.86"/><path d="M7 10.67C7 8 5.58 5.97 2.73 5.5c-1 1.5-1 5 .23 6.5-1.24 1.5-1.24 5-.23 6.5C5.58 18.03 7 16 7 13.33"/><path d="M10.46 7.26C10.2 5.88 9.17 4.24 8 3h5.8a2 2 0 0 1 1.98 1.67l.23 1.4"/><path d="m16.01 17.93-.23 1.4A2 2 0 0 1 13.8 21H9.5a5.96 5.96 0 0 0 1.49-3.98"/>'),
    pot: LI('<path d="M2 12h20"/><path d="M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8"/><path d="m4 8 16-4"/><path d="m8.86 6.78-.45-1.81a2 2 0 0 1 1.45-2.43l1.94-.48a2 2 0 0 1 2.43 1.46l.45 1.8"/>'),
    utensils: LI('<path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/>'),
    beer: LI('<path d="M17 11h1a3 3 0 0 1 0 6h-1"/><path d="M9 12v6"/><path d="M13 12v6"/><path d="M14 7.5c-1 0-1.44.5-3 .5s-2-.5-3-.5-1.72.5-2.5.5a2.5 2.5 0 0 1 0-5c.78 0 1.57.5 2.5.5S9.44 2 11 2s2 1.5 3 1.5 1.72-.5 2.5-.5a2.5 2.5 0 0 1 0 5c-.78 0-1.5-.5-2.5-.5Z"/><path d="M5 8v12a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2V8"/>'),
    candy: LI('<path d="m9.5 7.5-2 2a4.95 4.95 0 1 0 7 7l2-2a4.95 4.95 0 1 0-7-7Z"/><path d="M14 6.5v10"/><path d="M10 7.5v10"/><path d="m16 7 1-5 1.37.68A3 3 0 0 0 19.7 3H21v1.3c0 .46.1.92.32 1.33L22 7l-5 1"/><path d="m8 17-1 5-1.37-.68A3 3 0 0 0 4.3 21H3v-1.3a3 3 0 0 0-.32-1.33L2 17l5-1"/>'),
    user: LI('<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>'),
    users: LI('<path d="M18 21a8 8 0 0 0-16 0"/><circle cx="10" cy="8" r="5"/><path d="M22 20c0-3.37-2-6.5-4-8a5 5 0 0 0-.45-8.3"/>'),
    heart: LI('<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>'),
    croissant: LI('<path d="m4.6 13.11 5.79-3.21c1.89-1.05 4.79 1.78 3.71 3.71l-3.22 5.81C8.8 23.16.79 15.23 4.6 13.11Z"/><path d="m10.5 9.5-1-2.29C9.2 6.48 8.8 6 8 6H4.5C2.79 6 2 6.5 2 8.5a7.71 7.71 0 0 0 2 4.83"/><path d="M8 6c0-1.55.24-4-2-4-2 0-2.5 2.17-2.5 4"/><path d="m14.5 13.5 2.29 1c.73.3 1.21.7 1.21 1.5v3.5c0 1.71-.5 2.5-2.5 2.5a7.71 7.71 0 0 1-4.83-2"/><path d="M18 16c1.55 0 4-.24 4 2 0 2-2.17 2.5-4 2.5"/>'),
    donut: LI('<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/><path d="m16.5 8.5-1 1M8 6.5l1 1M7 15l1.2-.8M15.5 16.5l-1-1.2"/>'),
  };
  const CAFE_ICON = { 노트북: ["laptop", "노트북 펼치러"], 커피: ["coffee", "커피에 진심"], 디저트: ["cake", "디저트에 진심"] };
  const CUIS_ICON = { 한식: "soup", 일식: "fish", 중식: "pot", 양식: "utensils", 아시안: "pot", 주점: "beer", 간식: "candy" };
  const WHO_ICON = { 혼밥: ["user", "혼밥"], "모임·회식": ["users", "모임·회식"], 데이트: ["heart", "데이트"] };
  // 빵집은 아직 세부 분류 데이터가 없어서, 나중에 tags에 들어오면 자동으로 보이게만 해 둔다
  const BAKE_ICON = { 소금빵: ["croissant", "소금빵"], 베이커리: ["croissant", "베이커리"], 빵: ["croissant", "빵"], 케이크: ["cake", "케이크"], 디저트: ["cake", "디저트"], 도넛: ["donut", "도넛"] };
  const cardTags = (p) => {
    const t = p.tags || [], out = [];
    const add = (ic, label) => out.push(`<span class="ct">${LUCIDE[ic]}<span>${esc(label)}</span></span>`);
    if (p.kind === "cafe") CAFE_TAGS.forEach((k) => t.includes(k) && add(...CAFE_ICON[k]));
    else if (p.kind === "food") {
      if (CUIS_ICON[p.cuisine]) add(CUIS_ICON[p.cuisine], p.cuisine);
      Object.keys(WHO_ICON).forEach((k) => t.includes(k) && add(...WHO_ICON[k]));
    } else if (p.kind === "bakery") Object.keys(BAKE_ICON).forEach((k) => t.includes(k) && add(...BAKE_ICON[k]));
    return out.length ? `<div class="ctags">${out.join("")}</div>` : "";
  };
  const matches = (p, skip = []) => {
    const on = (k) => !skip.includes(k);
    if (on("kind") && state.kind.length && !state.kind.includes(p.kind)) return false;
    if (on("cuisine") && state.cuisine.length && p.kind === "food" && !state.cuisine.includes(p.cuisine)) return false;
    if (on("tag") && state.tag.length && !state.tag.some((t) => tagHit(p, t))) return false;
    const geoQ = state.qp && state.qp.geo; // 검색어에 동네가 있으면 지역 칩보다 검색어가 우선
    const v = state.view; // '이 지역 재검색': 지도에 보이는 영역 안만
    if (v && (p.lat < v.s || p.lat > v.n || p.lng < v.w || p.lng > v.e)) return false;
    if (!geoQ && !v) {
      if (on("area") && state.area.length && !state.area.includes(p.area)) return false;
      if (on("region") && p.area === "서울" && state.region.length && !state.region.includes(p.region)) return false;
      if (on("group") && p.area !== "서울" && state.group.length && !state.group.includes(p.group)) return false;
    }
    if (state.qp && !Search.test(state.qp, p)) return false;
    if (state.me && state.meR && distance(state.me, p) > state.meR) return false; // 내 주변(보통 3km 안)만
    return true;
  };
  // 메뉴·가게 검색은 내 위치에서 가까운 곳부터. 위치를 알면(이미 허용했거나 지금 허용) 가까운 순으로 정렬한다
  let lastPos = null, posAsked = false;
  function ensurePos() {
    if (lastPos || posAsked || !navigator.geolocation) return;
    posAsked = true;
    const ask = () => navigator.geolocation.getCurrentPosition((pos) => {
      lastPos = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      if (state.qp && state.qp.terms.length && !state.qp.geo) setQuery(state.q, false); // 위치를 알게 되면 내 동네로 다시 맞춘다
    }, () => {}, { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 });
    if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: "geolocation" }).then((r) => { if (r.state !== "denied") ask(); }).catch(ask); else ask();
  }
  const filtered = () => {
    const l = Search.prune(state.qp, ALL.filter((p) => matches(p)));
    const g = state.qp && state.qp.geo, c = state.view || state.me || (state.qp && state.qp.terms.length && !g ? lastPos : null) || (g && g.lat != null ? g : null);
    const qp = state.qp, byScore = (a, b) => (qp && qp.terms.length ? Search.score(qp, a) - Search.score(qp, b) : 0); // 이름·업종이 딱 맞는 곳을 먼저
    if (c) { l.forEach((p) => (p._d = distance(c, p))); return l.sort((a, b) => byScore(a, b) || a._d - b._d); }
    return l.sort((a, b) => byScore(a, b) || b.date.localeCompare(a.date));
  };

  // ───────── 칩 ─────────
  const counts = (key, arr = ALL) => arr.reduce((m, p) => { (Array.isArray(p[key]) ? p[key] : [p[key]]).forEach((v) => v && (m[v] = (m[v] || 0) + 1)); return m; }, {});
  function chip(label, active, onClick) {
    const b = document.createElement("button");
    b.className = "chip" + (active ? " on" : ""); b.textContent = label; b.onclick = onClick; return b;
  }
  function renderChips() {
    // 종류 (여러 개 가능)
    const kc = counts("kind");
    const allChip = chip("전체", !state.kind.length, () => set({ kind: [], cuisine: [], tag: [] }));
    allChip.classList.add("all");
    $("#kindChips").replaceChildren(allChip,
      ...Object.keys(KIND_LABEL).filter((k) => kc[k]).map((k) => {
        const b = chip("", has("kind", k), () => {
        const kind = has("kind", k) ? [] : [k]; // 종류는 하나만
        const okTags = kind.flatMap((x) => TAGS_BY_KIND[x] || []);
        set({ kind, cuisine: kind.includes("food") ? state.cuisine : [], tag: state.tag.filter((t) => okTags.includes(t)) });
        });
        b.innerHTML = `${window.kindIcon(k, 22)}<span>${KIND_LABEL[k]}</span>`;
        return b;
      }));

    // 숫자 = 이 칩을 눌렀을 때 실제로 나오는 곳 수. 0이면 흐리게
    const cnt = (skip, pred) => ALL.filter((p) => matches(p, skip) && pred(p)).length;
    const dim = (b, n, on) => { if (!n && !on) b.classList.add("zero"); return b; };

    // 맛집이 켜져 있으면 음식 종류 한 줄
    const cEl = $("#cuisineChips");
    const showC = state.kind.includes("food");
    cEl.hidden = !showC;
    if (showC) {
      const isF = (p) => p.kind === "food";
      cEl.replaceChildren(
        chip(`전체 ${cnt(["cuisine"], isF)}`, !state.cuisine.length, () => set({ cuisine: [] })),
        ...CUISINES.map(([c, e]) => { const n = cnt(["cuisine"], (p) => isF(p) && p.cuisine === c);
          return dim(chip(`${e} ${c} ${n}`, has("cuisine", c), () => tog("cuisine", c)), n, has("cuisine", c)); }));
    }
    // 상황·목적 태그: 켜진 종류에 맞는 것만
    const tagList = [...new Set(state.kind.flatMap((k) => TAGS_BY_KIND[k] || []))];
    const tagChips = tagList.map((t) => { const n = cnt(["tag"], (p) => tagHit(p, t));
      return dim(chip(`${TAG_LABEL[t] || "#" + t} ${n}`, has("tag", t), () => (WHO.includes(t) ? pickWho(t) : tog("tag", t))), n, has("tag", t)); });
    const tEl = $("#tagChips");
    tEl.hidden = !tagChips.length;
    tEl.dataset.label = state.kind.includes("food") && state.kind.includes("cafe") ? "오늘의 카페 취향" : "오늘의 카페 취향";
    cEl.dataset.label = "오늘의 메뉴";
    tEl.replaceChildren(...tagChips);

    // 지역: 서울 / 서울 외 (하나만) → 서울이면 구, 서울 외면 시·도 묶음
    const A = ["area", "region", "group"];
    const areaAll = chip(`전체 ${cnt(A, () => true)}`, !state.area.length, () => set({ area: [], region: [], group: [] }));
    areaAll.classList.add("all");
    $("#areaChips").replaceChildren(areaAll,
      ...["서울", "서울 외", "일본"].map((v) => { const n = cnt(A, (p) => p.area === v);
        return dim(chip(`${v} ${n}`, has("area", v), () => {
          const on = has("area", v); // 서울 / 서울 외 / 일본 은 하나만
          set({ area: on ? [] : [v], region: [], group: [] });
        }), n, has("area", v)); }));
    const rEl = $("#regionChips"), kids = [];
    if (has("area", "서울")) {
      const order = Object.entries(counts("region", ALL.filter((p) => p.area === "서울"))).sort((x, y) => y[1] - x[1]);
      kids.push(...order.map(([r]) => { const n = cnt(["region"], (p) => p.area === "서울" && p.region === r);
        return dim(chip(`${r} ${n}`, has("region", r), () => tog("region", r)), n, has("region", r)); }));
    }
    if (has("area", "서울 외") || has("area", "일본")) {
      const AR = has("area", "일본") ? "일본" : "서울 외";
      const order = Object.entries(counts("group", ALL.filter((p) => p.area === AR))).sort((x, y) => y[1] - x[1]);
      kids.push(...order.map(([g]) => { const n = cnt(["group"], (p) => p.area === AR && p.group === g);
        return dim(chip(`${g} ${n}`, has("group", g), () => tog("group", g)), n, has("group", g)); }));
    }
    rEl.hidden = !kids.length;
    rEl.replaceChildren(...kids);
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
          <span class="sub">${subLabel(p) ? subLabel(p) + " · " : ""}${esc(p.region)}</span>
          ${smallTags(p) ? `<span class="mtags">${smallTags(p)}</span>` : ""}
          <span class="kw">${keyword(p)}</span>
        </div>
      </li>`).join("") || `<li class="empty">조건에 맞는 곳이 아직 없어요 🥲<br>필터를 풀어보세요</li>`;
    ol.querySelectorAll(".item").forEach((li) => (li.onclick = () => select(ALL.find((p) => p.id === li.dataset.id), true)));
  }
  // 카드·목록의 종류 표기: 맛집은 음식 종류만(양식), 카페·빵집은 그대로
  const subLabel = (p) => {
    const t = p.tags || [];
    if (p.kind === "food") return ""; // 음식점도 문구 대신 알약 태그(음식 종류 + 상황)
    if (p.kind === "bakery") return ""; // 빵집은 위치만
    return ""; // 카페: 종류 문구 대신 취향 태그를 작게 보여준다
  };
  const keyword = (p) => esc(p.summary || "");
  const DAYS = "일월화수목금토";
  const lineBadge = (l) => {
    const n = String(l.n || "");
    const short = /^\d+호선$/.test(n) ? n.replace("호선", "") : n.replace(/선$/, "").slice(0, 4);
    return `<i class="ln${/^\d+호선$/.test(n) ? "" : " pill"}" style="background:${esc(l.c || "#888")}">${esc(short)}</i>`;
  };
  const hhmm = (h) => `${h.start} ~ ${h.end}${h.brk ? ` <small>(쉬는 시간 ${esc(h.brk)})</small>` : ""}`;
  const svg = (d) => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    pin: svg('<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>'),
    clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>'),
    menu: svg('<path d="M7 3v7a2 2 0 0 0 4 0V3M9 3v18"/><path d="M17 21V3c-2.500 1.300-3.500 4-3.500 7.500H17"/>'),
    cross: svg('<circle cx="12" cy="12" r="3.500"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/><circle cx="12" cy="12" r="8"/>'),
  };
  const LINE_C = { 1: "#0052A4", 2: "#00A84D", 3: "#EF7C1C", 4: "#00A5DE", 5: "#996CAC", 6: "#CD7C2F", 7: "#747F00", 8: "#E6186C", 9: "#BDB092" };
  const locText = (st, p) => st
    ? `<span class="lns">${st.lines.map(lineBadge).join("")}</span>${esc(st.station)}에서 ${st.m}m`
    : esc(p.region);
  function infoRows(p) {
    const st = (p.subway || [])[0] || p._sub;
    let rows = `<div class="irow"><button type="button" class="rowbtn"><span class="ic">${ICONS.pin}</span><span class="tx loc">${locText(st, p)}</span><span class="chev">⌄</span></button>
      <div class="more">${esc(p.address)}</div></div>`;
    const hs = p.hours || [];
    if (hs.length) {
      const today = DAYS[new Date().getDay()];
      const t = hs.find((h) => h.day === today) || hs[0];
      const head = t.off ? `오늘 (${t.day}) ${esc(t.off)}` : `오늘 (${t.day}) ${hhmm(t)}`;
      rows += `<div class="irow"><button type="button" class="rowbtn"><span class="ic">${ICONS.clock}</span><span class="tx">${head}</span><span class="chev">⌄</span></button>
        <div class="more"><table>${hs.map((h) => `<tr class="${h.day === today ? "today" : ""}"><th>${h.day}</th><td>${h.off ? esc(h.off) : hhmm(h)}</td></tr>`).join("")}</table></div></div>`;
    }
    else if (p.hoursText) rows += `<div class="irow"><div class="rowbtn static"><span class="ic">${ICONS.clock}</span><span class="tx">${esc(p.hoursText)}</span></div></div>`;
    return rows;
  }
  const revisitHtml = (r) => {
    if (!r) return "";
    const txt = `재방문 의사 ${r.pct}%`;
    return `<div class="revisit"><span>🐷</span> ${txt}</div>`;
  };
  const naverMapUrl = (p) => (p.area === "일본" ? `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}` : `https://map.naver.com/p/search/${encodeURIComponent(p.name)}/place/${p.placeId}`);
  function showCard(p) {
    const c = $("#card");
    c.hidden = false;
    c.style.removeProperty("--ch"); c.style.overflowY = ""; // 모바일: 새로 열 때는 기본(중간) 높이부터
    c.innerHTML = `
      <div class="chead"><i class="grip"></i><span class="cname">${esc(p.name)}</span><button class="x" aria-label="닫기">×</button></div>
      <div class="body">
        <div class="sub">${subLabel(p) ? subLabel(p) + " · " : ""}${esc(p.region)} ${p.honest ? '<span class="stamp">내돈내산</span>' : ""}</div>
        <h2>${esc(p.name)}</h2>
        ${cardTags(p)}
        ${p.summary ? `<p class="sum">${esc(p.summary)}</p>` : ""}
        <img class="thumb" src="${esc(p.thumb)}" alt="" referrerpolicy="no-referrer" onerror="this.remove()">
        ${revisitHtml(p.revisit)}
        <div class="info">${infoRows(p)}</div>
        <div class="cta">
          <a class="primary" data-review href="${blogLink(p.url)}" target="_blank" rel="noopener">후기 보러가기 →</a>
          <a href="${naverMapUrl(p)}" target="_blank" rel="noopener">${p.area === "일본" ? "구글지도" : "네이버지도"}</a>
          <button type="button" class="share">공유</button>
        </div>
        <section class="cm"></section>
      </div>`;
    // 지하철 정보가 없는 곳은 카카오 지도로 가까운 역을 찾아 채운다
    if (!(p.subway || []).length && !p._sub && adapter.nearSubway && p.area !== "일본") {
      adapter.nearSubway(p.lat, p.lng, LINE_C).then((s) => {
        if (!s) return; p._sub = s;
        const el = $("#card .tx.loc"); if (el && state.activeId === p.id) el.innerHTML = locText(s, p);
      });
    }
    c.querySelectorAll(".rowbtn:not(.static)").forEach((b) => (b.onclick = () => b.parentElement.classList.toggle("open")));
    c.querySelector(".share").onclick = () => openShare(p);
    Comments.mount(c.querySelector(".cm"), p);
    // 스크롤해서 큰 제목이 가려지면 위에 고정된 줄에 가게 이름을 띄운다
    const head = c.querySelector(".chead"), h2 = c.querySelector("h2");
    c.scrollTop = 0;
    c.onscroll = () => head.classList.toggle("on", c.scrollTop > h2.offsetTop + h2.offsetHeight - 44);
    const rv = c.querySelector("[data-review]");
    if (rv) rv.addEventListener("click", () => track("review_link_click", { place_id: p.id, place_name: p.name, place_region: p.region, link_url: rv.href }));
    c.querySelector(".x").onclick = () => { c.hidden = true; state.activeId = null; adapter.setActive(null); refresh(false); };
  }

  // ───────── 공유: 네이버 지도의 공유 창처럼 칩 + 주소 복사. 공유되는 주소는 이 가게의 블로그 후기 ─────────
  const ICON = {
    blog: ["블로그", "#fff", '<svg viewBox="0 0 40 40"><text x="20" y="27" text-anchor="middle" font-size="22" font-weight="900" fill="#03c75a" font-family="Arial">b|</text></svg>'],
    band: ["밴드", "#6cdc6b", '<svg viewBox="0 0 40 40"><circle cx="20" cy="22" r="9" fill="none" stroke="#111" stroke-width="3.5"/><path d="M13 9v10" stroke="#111" stroke-width="3.5"/></svg>'],
    line: ["LINE", "#06c755", '<svg viewBox="0 0 40 40"><text x="20" y="25" text-anchor="middle" font-size="11" font-weight="900" fill="#fff" font-family="Arial">LINE</text></svg>'],
    x: ["X", "#000", '<svg viewBox="0 0 40 40"><path d="M11 10l18 20M29 10L11 30" stroke="#fff" stroke-width="3.2"/></svg>'],
    facebook: ["페이스북", "#1877f2", '<svg viewBox="0 0 40 40"><text x="22" y="34" text-anchor="middle" font-size="32" font-weight="900" fill="#fff" font-family="Arial">f</text></svg>'],
    kakao: ["카카오톡", "#fee500", '<svg viewBox="0 0 40 40"><ellipse cx="20" cy="19" rx="11" ry="9" fill="#3c1e1e"/><path d="M14 27l3-4 5 1z" fill="#3c1e1e"/></svg>'],
  };
  function loadKakao() {
    if (window.Kakao) return Promise.resolve(window.Kakao);
    return new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = "https://t1.kakaocdn.net/kakao_js_sdk/2.7.4/kakao.min.js";
      s.onload = () => res(window.Kakao); s.onerror = rej; document.head.appendChild(s);
    });
  }
  async function copyText(t) {
    try { await navigator.clipboard.writeText(t); }
    catch { const e = document.createElement("textarea"); e.value = t; document.body.appendChild(e); e.select(); document.execCommand("copy"); e.remove(); }
  }
  function openShare(p) {
    const url = blogLink(p.url), title = `${p.name} · 먹행일치`;
    const u = encodeURIComponent(url), tt = encodeURIComponent(title);
    const go = (href) => window.open(href, "_blank", "noopener,width=620,height=720");
    const act = {
      blog: () => go(`https://blog.naver.com/openapi/share?url=${u}&title=${tt}`),
      band: () => go(`https://band.us/plugin/share?body=${encodeURIComponent(title + "\n" + url)}&route=${u}`),
      line: () => go(`https://social-plugins.line.me/lineit/share?url=${u}`),
      x: () => go(`https://twitter.com/intent/tweet?text=${tt}&url=${u}`),
      facebook: () => go(`https://www.facebook.com/sharer/sharer.php?u=${u}`),
      kakao: async () => {
        try {
          const K = await loadKakao();
          if (!K.isInitialized()) K.init(CFG.KAKAO_JS_KEY);
          K.Share.sendDefault({ objectType: "feed", content: { title: p.name, description: p.summary || `${p.region} 맛집·카페`, imageUrl: p.thumb, link: { mobileWebUrl: url, webUrl: url } },
            buttons: [{ title: "후기 보러가기", link: { mobileWebUrl: url, webUrl: url } }] });
        } catch (e) { if (navigator.share) navigator.share({ title, url }).catch(() => {}); else copyText(url); }
      },
    };
    document.getElementById("shareModal")?.remove();
    const m = document.createElement("div");
    m.id = "shareModal";
    m.innerHTML = `<div class="sheet" role="dialog" aria-label="공유하기">
      <button type="button" class="sx" aria-label="닫기">×</button>
      <h3>공유하기</h3>
      <div class="apps">${Object.entries(ICON).map(([k, [n, bg, svg]]) => `<button type="button" class="app" data-k="${k}"><span class="ico" style="background:${bg}">${svg}</span>${n}</button>`).join("")}</div>
      <div class="urlbox"><input readonly value="${esc(url)}"><button type="button" class="cp">복사</button></div></div>`;
    document.body.appendChild(m);
    const close = () => m.remove();
    m.onclick = (e) => { if (e.target === m) close(); };
    m.querySelector(".sx").onclick = close;
    m.querySelectorAll(".app").forEach((b) => (b.onclick = () => act[b.dataset.k]()));
    const inp = m.querySelector("input");
    inp.onfocus = () => inp.select();
    m.querySelector(".cp").onclick = async (e) => {
      await copyText(url); inp.select();
      e.target.textContent = "✓"; setTimeout(() => (e.target.textContent = "복사"), 1200);
    };
  }

  // ───────── 동작 ─────────
  function select(p, pan) {
    if (!p) return;
    state.activeId = p.id;
    lockUntil = Date.now() + 2200;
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
  const isHome = () => !state.q && !state.kind.length && !state.cuisine.length && !state.tag.length && !state.group.length &&
    state.area.length === 1 && state.area[0] === "서울" && state.region.length === 1 && state.region[0] === "마포구";
  let lockUntil = 0;
  function refresh(fit = true, anchorMe = false) {
    const list = filtered();
    $("#countShown").textContent = `${list.length}곳 보는 중`;
    const where0 = state.view ? "이 지도 안" : state.me ? "내 주변" : state.qp ? [...(state.qp.geo ? [] : [...state.region, ...state.group].length ? [...state.region, ...state.group] : state.area), state.qp.label].join(" ") : [...state.region, ...state.group].join("·") || state.area.join("·");
    $("#tagline").innerHTML = `직접 다녀온 ${where0 ? `<mark>${esc(where0)}</mark> ` : ""}<b>${list.length}</b>곳만 콕콕!`;
    const where = state.view ? "이 지도 안" : state.me ? "내 주변" : state.qp && state.qp.geo ? state.qp.geo.label : [...state.region, ...state.group].join("·") || state.area.join("·");
    $("#pickT").innerHTML = where ? `결정장애 온 날, <mark>${esc(where)}</mark>에서 대신 골라드려요` : "결정장애 온 날, 대신 골라드려요";
    renderChips(); renderList(list);
    adapter.setPlaces(list, (p) => select(p, false));
    if (state.activeId) adapter.setActive(state.activeId);
    lockUntil = Date.now() + 1800; // 코드가 지도를 움직인 직후의 이동 이벤트는 '재검색' 대상이 아님
    if (state.view) { /* 보이는 영역 그대로 */ }
    else if (anchorMe && state.me) {
      // 내 위치에서 카페·음식점 칩을 누른 경우: 동네로 옮겨가지 않고 내 위치를 중심으로 그대로 둔다
      adapter.showMe(state.me.lat, state.me.lng);
    } else if (fit && list.length) {
      const g = state.qp && state.qp.geo;
      if (g && g.lat != null && list.length < 4) adapter.overview(g.lat, g.lng);
      else if (list.length === 1) adapter.overview(list[0].lat, list[0].lng);
      else if (isHome() && adapter.overview) {
        // 홈: 마포구에서 가게가 가장 몰려 있는 곳을 중심으로, 핀이 한눈에 보이는 크기로
        let best = list[0], bn = -1;
        list.forEach((p) => { const n = list.filter((q) => distance(p, q) < 600).length; if (n > bn) { bn = n; best = p; } });
        adapter.overview(best.lat, best.lng);
      } else adapter.fit(list);
    }
  }
  function set(patch, o = {}) {
    const geoKeys = ["area", "region", "group", "q"], geoChange = geoKeys.some((k) => k in patch);
    // 지역 칩을 직접 누르면 검색어는 내려놓는다
    // 검색어가 있는 채로 지역 칩을 누르면 검색은 유지하고 지역만 좁힌다 (검색어 속 동네는 칩이 대신한다)
    if (!("q" in patch) && ["area", "region", "group"].some((k) => k in patch) && state.qp) {
      patch = { ...patch, qp: { ...state.qp, geo: null } };
    }
    if ("q" in patch && !patch.q) { patch = { ...patch, qp: null, saved: null }; qEl.value = ""; qClear.hidden = true; }
    const anchor = !!state.me && !geoChange;
    if (geoChange && !o.keepMe) state.me = null;
    if (geoChange) { state.view = null; reBtn.classList.remove("on"); }
    Object.assign(state, patch);
    refresh(true, anchor);
  }

  // ───────── 검색창: 지우기(X) + 자동완성(동네·가게)
  const qEl = $("#q"), qClear = $("#qClear"), sugg = $("#sugg");
  let sItems = [], sIdx = -1;
  const normS = (s) => String(s || "").toLowerCase().replace(/\s/g, "");
  const hl = (text, q) => {
    const i = normS(text).indexOf(normS(q));
    if (i < 0 || !q.trim()) return esc(text);
    // 공백을 뺀 위치 → 원문 위치로 되돌려 강조
    let n = 0, s = -1, e = -1; const target = normS(q).length;
    for (let k = 0; k < text.length; k++) { if (/\s/.test(text[k])) continue; if (n === i) s = k; n++; if (n === i + target) { e = k + 1; break; } }
    return s < 0 || e < 0 ? esc(text) : esc(text.slice(0, s)) + "<mark>" + esc(text.slice(s, e)) + "</mark>" + esc(text.slice(e));
  };
  const SI = {
    pin: '<svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>',
  };
  // 검색어 적용: 동네·종류·분위기는 필터로, 남는 글자는 가게 이름·메뉴·주소 검색으로
  function setQuery(raw, fit = false) {
    raw = raw.trim();
    if (!raw) { // 지우면 검색 전 화면으로 돌아간다
      const back = state.saved || {};
      Object.assign(state, { q: "", qp: null, saved: null, view: null }, back);
      qClear.hidden = true; refresh(true); return;
    }
    if (!state.q && !state.saved) state.saved = { kind: [...state.kind], cuisine: [...state.cuisine], tag: [...state.tag], area: [...state.area], region: [...state.region], group: [...state.group] };
    const qp = Search.parse(raw, ALL);
    let kind = qp.kind, area = [], region = [], group = [];
    if (qp.terms.length && !qp.geo) {
      ensurePos();
      // 메뉴·가게 검색: 결과가 가장 많은 상위 분류(카페/음식점/빵집)를 켜고, 지역은 서울부터 (서울에 없으면 전체)
      const hit = Search.prune(qp, ALL.filter((p) => (!kind.length || kind.includes(p.kind)) && (!qp.cuisine.length || p.kind !== "food" || qp.cuisine.includes(p.cuisine)) &&
        (!qp.tag.length || qp.tag.some((t) => tagHit(p, t))) && Search.test(qp, p)));
      if (!kind.length && hit.length) {
        const n = {}; hit.forEach((p) => (n[p.kind] = (n[p.kind] || 0) + 1));
        const HINT = { 소금빵: "bakery", 베이글: "bakery", 빵: "bakery", 식빵: "bakery", 크루아상: "bakery", 크로아상: "bakery", 도넛: "bakery", 바게트: "bakery", 스콘: "bakery", 마들렌: "bakery" };
        const hint = qp.terms.map((t) => HINT[t]).find((k) => k && n[k]);
        kind = [hint || Object.keys(n).sort((a, b) => n[b] - n[a])[0]];
      }
      const inKind = hit.filter((p) => !kind.length || kind.includes(p.kind));
      if (inKind.some((p) => p.area === "서울")) area = ["서울"];
      // 내 위치를 알면 '내 주변'(3km, 없으면 6km·12km)에 결과가 있는 구를 모두 골라 보여준다
      if (lastPos) {
        for (const r of [3000, 6000, 12000]) {
          const near = inKind.filter((p) => distance(lastPos, p) <= r);
          if (!near.length) continue;
          const seoul = near.filter((p) => p.area === "서울");
          if (seoul.length) { area = ["서울"]; region = [...new Set(seoul.map((p) => p.region))]; }
          else { area = ["서울 외"]; group = [...new Set(near.map((p) => p.group))]; }
          break;
        }
      }
    }
    Object.assign(state, { q: raw, qp, kind, cuisine: qp.cuisine, tag: qp.tag, area, region, group, me: null, view: null });
    reBtn.classList.remove("on"); refresh(fit);
  }
  // 엔터·자동완성 선택: 지도를 그 결과로 옮긴다. 우리 가게 중에 없는 장소(서울숲, 코엑스…)면 지도 검색으로 위치를 찾아간다
  let geoSeq = 0;
  function commitQuery() {
    refresh(true);
    const qp = state.qp, my = ++geoSeq;
    if (!qp || filtered().length) return;
    const g0 = qp.geo;
    if (g0 && g0.lat != null) { // 그 동네에 가게가 없으면 반경을 넓혀 가까운 곳을 보여주고, 그래도 없으면 지도만 그쪽으로
      for (const r of [2000, 4000]) { g0.r2 = r; if (filtered().length) { refresh(true); return; } }
      adapter.overview(g0.lat, g0.lng); return;
    }
    if (!adapter.geocode) return;
    const place = qp.terms.join(" ") || qp.raw;
    adapter.geocode(place).then((r) => {
      if (!r || my !== geoSeq || state.qp !== qp) return;
      const near = (rad) => { const g = { label: r.name, lat: r.lat, lng: r.lng, r: rad }; state.qp = { ...qp, geo: g, terms: [], label: [r.name, ...qp.tag, ...qp.kind.map((k) => Search.KIND_LABEL[k])].join(" ") }; return filtered().length; };
      if (!near(1500)) near(4000);
      refresh(false);
      adapter.overview(r.lat, r.lng);
    });
  }
  const hideSugg = () => { sugg.hidden = true; sIdx = -1; };
  const buildSugg = () => {
    const q = qEl.value.trim();
    qClear.hidden = !qEl.value;
    if (!q) return hideSugg();
    const nq = normS(q), qp = Search.parse(q, ALL);
    const n = ALL.filter((p) => (!qp.kind.length || qp.kind.includes(p.kind)) && (!qp.cuisine.length || p.kind !== "food" || qp.cuisine.includes(p.cuisine)) &&
      (!qp.tag.length || qp.tag.some((t) => tagHit(p, t))) && Search.test(qp, p)).length;
    const head = { type: "kw", text: q, sub: n ? (qp.geo ? `${qp.label} · ${n}곳` : `${n}곳`) : (qp.geo ? `${qp.label} 주변` : adapter && adapter.geocode ? "지도에서 찾기" : "검색") };
    const areas = /\s/.test(q) ? [] : Search.suggestAreas(q, ALL).filter((a) => normS(a.text) !== nq)
      .map((a) => ({ type: "kw", text: a.text, area: true, sub: ALL.filter((p) => Search.test({ geo: a.geo, terms: [] }, p)).length + "곳" }));
    const places = ALL.filter((p) => normS(p.name).includes(nq) || normS(p.address).includes(nq) || normS(p.summary).includes(nq) || normS(p.cat).includes(nq) || normS((p.menus || []).join(" ")).includes(nq))
      .sort((a, b) => (normS(b.name).startsWith(nq) - normS(a.name).startsWith(nq)) || (normS(b.name).includes(nq) - normS(a.name).includes(nq)))
      .slice(0, 6).map((p) => ({ type: "place", p, text: p.name }));
    sItems = [head, ...areas, ...places];
    sIdx = -1;
    sugg.innerHTML = sItems.map((it, i) => it.type === "kw"
      ? `<li data-i="${i}" role="option"><span class="si">${it.area ? SI.pin : SI.search}</span><span class="st">${hl(it.text, q)}</span><span class="sk">${esc(it.sub)}</span></li>`
      : `<li class="place" data-i="${i}" role="option"><span class="si">${SI.pin}</span><span class="st">${hl(it.p.name, q)}</span><span class="sk">${esc(KIND_LABEL[it.p.kind] || "")}</span><span class="sa">${esc(it.p.address || "")}</span></li>`).join("");
    sugg.hidden = false;
  };
  const pickSugg = (i) => {
    const it = sItems[i]; if (!it) return;
    qEl.blur(); // 조합 중이던 글자를 먼저 확정한 뒤 값을 바꾼다
    hideSugg();
    if (it.type === "kw") { qEl.value = it.text; setQuery(it.text); commitQuery(); return; }
    qEl.value = it.p.name; setQuery(it.p.name); select(it.p, true);
  };
  let qTimer = 0;
  qEl.addEventListener("input", () => {
    setQuery(qEl.value); buildSugg();
    clearTimeout(qTimer); qTimer = setTimeout(() => { if (state.q) commitQuery(); }, 650); // 치다가 멈추면 그 결과로 지도 이동
  });
  qEl.addEventListener("focus", buildSugg);
  qEl.addEventListener("keydown", (e) => {
    if (e.isComposing || e.keyCode === 229) return; // 한글 조합 중(마지막 글자 확정 전)에는 엔터·화살표를 처리하지 않는다 → 마지막 글자가 두 번 들어가던 원인
    if (e.key === "Enter" && (sugg.hidden || sIdx < 0)) { e.preventDefault(); clearTimeout(qTimer); hideSugg(); if (state.q) commitQuery(); qEl.blur(); return; }
    if (sugg.hidden) { if (e.key === "Escape") { qEl.value = ""; setQuery(""); } return; }
    const mv = (d) => { e.preventDefault(); sIdx = (sIdx + d + sItems.length) % sItems.length; [...sugg.children].forEach((li, k) => li.classList.toggle("on", k === sIdx)); };
    if (e.key === "ArrowDown") mv(1); else if (e.key === "ArrowUp") mv(-1);
    else if (e.key === "Enter") { e.preventDefault(); pickSugg(sIdx); }
    else if (e.key === "Escape") hideSugg();
  });
  sugg.addEventListener("mousedown", (e) => { e.preventDefault(); const li = e.target.closest("li"); if (li) pickSugg(+li.dataset.i); });
  qEl.addEventListener("blur", () => setTimeout(hideSugg, 120));
  qClear.onclick = () => { qEl.value = ""; setQuery(""); hideSugg(); qClear.hidden = true; qEl.focus(); };
  // '먹행일치' = 홈 버튼: 마포구 기본 화면으로
  const goHome = () => { $("#q").value = ""; $("#qClear").hidden = true; $("#card").hidden = true; state.activeId = null; adapter.setActive(null); set({ ...home() }); };
  $("#home").onclick = goHome;
  $("#home").onkeydown = (e) => { if (e.key === "Enter") goHome(); };
  $("#resetBtn").onclick = () => { $("#q").value = ""; $("#qClear").hidden = true; set(none()); };
  $("#randomBtn").onclick = () => {
    const pool = filtered(); if (!pool.length) return;
    select(pool[Math.floor(Math.random() * pool.length)], true);
  };
  $("#locBtn").innerHTML = ICONS.cross + '<span class="tip">내 위치로 슝~<br><small>지도에서 지금 계신 곳을 찾아드려요</small></span>';
  // 내 위치로: 가장 가까운 가게의 동네를 자동 선택하고 카페·음식점·빵집을 모두 보여준다.
  // auto=true(모바일에서 처음 열 때)면 조용히 시도하고, 거절·실패·너무 먼 곳이면 기본 화면(마포구)을 그대로 둔다.
  function locate(auto) {
    if (!navigator.geolocation) { if (!auto) alert("이 브라우저는 위치 기능을 지원하지 않아요"); return; }
    navigator.geolocation.getCurrentPosition((pos) => {
      const me = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      const d2 = (p) => (p.lat - me.lat) ** 2 + ((p.lng - me.lng) * Math.cos(me.lat * Math.PI / 180)) ** 2;
      const near = ALL.reduce((b, p) => (!b || d2(p) < d2(b) ? p : b), null);
      const km = near ? Math.sqrt(d2(near)) * 111 : Infinity;
      if (auto && km > 25) return; // 가게가 하나도 없는 먼 지역이면 기본 화면 유지
      lastPos = me; state.me = me; state.meR = Math.max(3000, km * 1000 + 2000);
      $("#q").value = ""; $("#qClear").hidden = true;
      const where = { area: [], region: [], group: [] }; // 구 경계로 자르지 않고, 내 주변을 가까운 순으로 전부 보여준다
      set({ kind: [], cuisine: [], tag: [], q: "", ...where }, { keepMe: true });
      adapter.showMe(me.lat, me.lng);
    }, () => { if (!auto) alert("위치 권한을 허용하면 가까운 순으로 보여드려요"); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
  }
  $("#locBtn").onclick = () => locate(false);
  $("#sheetBtn").onclick = (e) => { e.stopPropagation(); document.body.classList.toggle("sheet-open"); }; // 지도 클릭 핸들러(시트 닫기)로 번지지 않게

  // ───────── 새 댓글 알림 (종 모양)
  (function () {
    const C = window.Comments, bell = $("#bell"), pop = $("#bellPop"), bdg = bell && bell.querySelector(".bdg");
    if (!C || !C.enabled() || !bell) return;
    bell.hidden = false;
    let items = [];
    const nameOf = (c) => c.placeName || (ALL.find((p) => p.id === c.placeId) || {}).name || "어느 가게";
    const unseen = () => items.filter((c) => c.at > C.seenAt() && !C.mine(c.name));
    const paint = () => {
      const n = unseen().length;
      bdg.hidden = !n; bdg.textContent = n > 99 ? "99+" : n;
      bell.classList.toggle("ring", n > 0);
    };
    const load = () => C.recent(30).then((r) => { items = r; paint(); if (!pop.hidden) draw(); }).catch(() => {});
    const draw = () => {
      const seen = C.SESSION_SEEN;
      pop.innerHTML = `<h4>💬 새 댓글 <button type="button" id="bellRead">모두 읽음</button></h4><ul>` + (items.length
        ? items.map((c, i) => `<li data-i="${i}" role="button" tabindex="0"><div class="pl">${esc(nameOf(c))}${c.at > seen && !C.mine(c.name) ? '<em class="new">NEW</em>' : ""}</div><span class="who">${esc(c.name)}</span><time>${esc(C.ago(c.at))}</time><p>${esc(c.text)}</p></li>`).join("")
        : '<li><div class="empty">아직 댓글이 없어요</div></li>') + "</ul>";
    };
    bell.onclick = (e) => {
      e.stopPropagation();
      pop.hidden = !pop.hidden;
      if (!pop.hidden) { draw(); C.markSeen(); paint(); }
    };
    pop.addEventListener("click", (e) => {
      e.stopPropagation();
      if (e.target.id === "bellRead") { C.markSeen(); paint(); return; }
      const li = e.target.closest("li[data-i]"); if (!li) return;
      const c = items[+li.dataset.i], p = ALL.find((x) => x.id === c.placeId);
      pop.hidden = true;
      if (p) { $("#q").value = ""; $("#qClear").hidden = true; set({ ...none(), q: "" }); select(p, true); }
    });
    document.addEventListener("click", (e) => { if (!pop.hidden && !e.target.closest("#bellPop")) pop.hidden = true; });
    load();
    setInterval(() => { if (!document.hidden) load(); }, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
    window.addEventListener("comment-posted", load);
  })();

  // ───────── 지도를 움직이면: 처음엔 '이 지역 재검색' 버튼, 한 번 누른 뒤엔 목록이 자동으로 따라 바뀐다
  const reBtn = $("#reBtn");
  let moveT = 0;
  const applyView = () => {
    const v = adapter.getView();
    Object.assign(state, { view: { s: v.s, w: v.w, n: v.n, e: v.e, lat: v.lat, lng: v.lng }, area: [], region: [], group: [], q: "", qp: null, saved: null, me: null });
    $("#q").value = ""; $("#qClear").hidden = true; reBtn.classList.add("on");
    const keep = lockUntil; refresh(false); lockUntil = keep;
  };
  const onUserMove = () => {
    if (Date.now() < lockUntil || !adapter.getView) return;
    if (state.view) { clearTimeout(moveT); moveT = setTimeout(applyView, 450); }
  };
  reBtn.onclick = (e) => { e.stopPropagation(); applyView(); };

  MapAdapter.create($("#map"), CFG).then((a) => {
    adapter = a;
    if (a.onMove) a.onMove(onUserMove); document.body.dataset.provider = a.provider;
    $("#credit").textContent = `지도 © ${{ kakao: "Kakao", naver: "NAVER", osm: "OpenStreetMap" }[a.provider] || a.provider} · 장소 정보 © NAVER`;
    refresh(true); // 첫 화면은 홈(마포구)에 맞춰 이동
    // 폰(모바일 화면)에서 처음 열면 네이버 지도처럼 현재 위치 기준으로 시작한다. 주소에 #가게가 있거나 위치를 막아 둔 경우는 제외
    if (matchMedia("(max-width: 820px)").matches && !location.hash && !new URLSearchParams(location.search).has("noloc")) {
      const go = () => locate(true);
      if (navigator.permissions && navigator.permissions.query) navigator.permissions.query({ name: "geolocation" }).then((r) => { if (r.state !== "denied") go(); }).catch(go); else go();
    }
    document.querySelector("#mapWrap").addEventListener("click", (e) => { if (!e.target.closest("#card")) document.body.classList.remove("sheet-open"); });
    const hash = decodeURIComponent(location.hash.slice(1));
    const p = ALL.find((x) => x.id === hash);
    if (p) select(p, true);
    window.addEventListener("resize", () => a.resize());
  });
})();
