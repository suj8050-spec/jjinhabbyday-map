// 검색어 해석기: "홍대 카페", "연남", "노트북 카페", "노원 맛집", "홍대입구역" 같은 말을
// ① 어디(동네·구·역) ② 무엇(카페/음식점/빵집·음식 종류·분위기) ③ 남는 글자(가게 이름·메뉴)로 나눈다.
// 네이버·카카오·구글 지도처럼 '가게 이름이 아니어도' 동네만 쳐도 그쪽으로 가고, 키워드를 붙이면 걸러서 보여주기 위함.
(function () {
  const norm = (s) => String(s || "").toLowerCase().replace(/\s/g, "");
  const R = Math.PI / 180;
  const distance = (a, b) => {
    const dx = (b.lng - a.lng) * R * Math.cos(((a.lat + b.lat) / 2) * R), dy = (b.lat - a.lat) * R;
    return Math.hypot(dx, dy) * 6371e3;
  };

  // 자주 찾는 동네 (이름들, 위도, 경도, 반경 m). 지도 앱처럼 '동네 이름만 쳐도' 그 일대를 보여준다
  const SPOTS = [
    [["홍대", "홍대입구", "홍익대", "홍익대학교", "홍대앞"], 37.5563, 126.9236, 700],
    [["연남", "연남동", "연트럴파크", "경의선숲길"], 37.5617, 126.9248, 500],
    [["망원", "망원동", "망리단길"], 37.5559, 126.9019, 800],
    [["합정", "합정동"], 37.5496, 126.9139, 700],
    [["상수", "상수동"], 37.5477, 126.9229, 600],
    [["신촌", "이대", "이화여대"], 37.5551, 126.9367, 800],
    [["연희", "연희동"], 37.5667, 126.9317, 800],
    [["공덕", "공덕동"], 37.5440, 126.9516, 700],
    [["삼각지", "용리단길"], 37.5347, 126.9733, 600],
    [["이태원"], 37.5345, 126.9946, 700],
    [["한남", "한남동"], 37.5340, 127.0030, 700],
    [["경리단길", "경리단"], 37.5388, 126.9885, 500],
    [["해방촌"], 37.5430, 126.9871, 500],
    [["서촌", "통인시장", "경복궁"], 37.5800, 126.9710, 700],
    [["북촌", "북촌한옥마을"], 37.5826, 126.9830, 600],
    [["삼청동"], 37.5849, 126.9818, 500],
    [["익선동"], 37.5743, 126.9893, 400],
    [["광화문", "시청"], 37.5720, 126.9769, 800],
    [["을지로", "힙지로"], 37.5660, 126.9910, 800],
    [["명동"], 37.5636, 126.9822, 600],
    [["동대문", "dd p", "ddp"], 37.5712, 127.0092, 800],
    [["대학로", "혜화"], 37.5822, 127.0019, 700],
    [["성수", "성수동"], 37.5445, 127.0560, 900],
    [["서울숲", "뚝섬"], 37.5444, 127.0374, 900],
    [["건대", "건대입구", "화양동"], 37.5404, 127.0692, 800],
    [["잠실", "석촌호수"], 37.5133, 127.1001, 1000],
    [["가로수길", "신사", "신사동"], 37.5203, 127.0230, 600],
    [["압구정", "압구정로데오"], 37.5270, 127.0285, 800],
    [["청담", "청담동"], 37.5247, 127.0473, 800],
    [["논현", "논현동"], 37.5110, 127.0215, 700],
    [["여의도"], 37.5219, 126.9245, 1000],
    [["공릉", "공릉동", "서울과기대"], 37.6256, 127.0731, 900],
    [["상계", "상계동"], 37.6612, 127.0732, 1200],
    [["중계", "중계동"], 37.6459, 127.0640, 1000],
    [["가산", "가산디지털단지", "가디"], 37.4816, 126.8827, 900],
    [["신주쿠"], 35.6938, 139.7034, 900],
    [["시부야", "시부야역", "하치코"], 35.6580, 139.7016, 800],
    [["긴자"], 35.6717, 139.7640, 800],
    [["이케부쿠로"], 35.7295, 139.7109, 900],
    [["아사쿠사"], 35.7148, 139.7967, 800],
    [["하라주쿠", "오모테산도"], 35.6702, 139.7027, 700],
    [["난바", "도톤보리"], 34.6665, 135.5010, 800],
    [["우메다"], 34.7055, 135.4983, 800],
    [["하카타", "하카타역"], 33.5902, 130.4207, 900],
    [["텐진"], 33.5911, 130.3989, 800],
    [["기온", "기요미즈", "니넨자카"], 35.0037, 135.7756, 1200],
  ];

  // 말머리(꾸미는 말)는 버리고, 종류·음식·분위기 말은 필터로 바꾼다
  const STOP = new Set(["근처", "주변", "인근", "쪽", "추천", "인기", "핫플", "핫플레이스", "맛있는", "유명한", "괜찮은", "좋은", "곳", "가게", "장소",
    "어디", "베스트", "best", "예쁜", "분위기", "핫한", "가볼만한", "근방", "일대", "동네", "에서", "찐", "리스트", "목록", "거리"]);
  const KIND = { 카페: "cafe", 커피숍: "cafe", 커피샵: "cafe", 맛집: "food", 식당: "food", 음식점: "food", 밥집: "food", 레스토랑: "food", 점심: "food", 저녁: "food",
    빵집: "bakery", 베이커리: "bakery", 빵: "bakery", 제과점: "bakery", 술집: "pub", 주점: "pub", 이자카야: "pub", 포차: "pub", 호프: "pub", 와인바: "pub" };
  const CUIS = { 한식: "한식", 일식: "일식", 중식: "중식", 양식: "양식", 아시안: "아시안", 간식: "간식" };
  const TAG = { 노트북: "노트북", 카공: "노트북", 작업: "노트북", 공부: "노트북", 조용한: "조용한", 조용: "조용한", 뷰: "뷰·감성", 감성: "뷰·감성", 뷰맛집: "뷰·감성",
    디저트: "디저트", 커피: "커피", 데이트: "데이트", 혼밥: "혼밥", 혼자: "혼밥", 가성비: "가성비", 회식: "모임·회식", 모임: "모임·회식", 단체: "모임·회식",
    웨이팅: "웨이팅", 반려견: "반려견", 강아지: "반려견" };
  const CAFE_ONLY = ["노트북", "커피", "디저트"];
  const KIND_LABEL = { cafe: "카페", food: "음식점", bakery: "빵집" };
  const SPLIT_KEYS = [...Object.keys(KIND), ...Object.keys(CUIS), ...Object.keys(TAG), ...STOP].filter((k) => k.length >= 2 || k === "쪽" || k === "빵")
    .sort((a, b) => b.length - a.length);

  let idx = null;
  function build(ALL) {
    if (idx && idx.n === ALL.length) return idx;
    const regions = new Map(), add = (k, r) => { k = norm(k); if (k.length >= 2) { if (!regions.has(k)) regions.set(k, new Set()); regions.get(k).add(r); } };
    const groups = new Map();
    const st = new Map();
    ALL.forEach((p) => {
      if (p.region) {
        const r = p.region, strip = (x) => x.replace(/(특별시|광역시|구|시|군)$/, "");
        add(r, r); add(strip(r), r);
        if (r.includes(" ")) { const w = r.split(" "); add(w[0], r); add(w[w.length - 1], r); add(strip(w[w.length - 1]), r); }
      }
      if (p.group) p.group.split("·").forEach((g) => { const k = norm(g); if (!groups.has(k)) groups.set(k, new Set()); groups.get(k).add(p.group); });
      (p.subway || []).forEach((s) => {
        if (!s.station || s.m > 800) return;
        const k = norm(s.station.replace(/역$/, "")), o = st.get(k) || { name: s.station, lat: 0, lng: 0, n: 0 };
        o.lat += p.lat; o.lng += p.lng; o.n++; st.set(k, o);
      });
    });
    idx = { n: ALL.length, regions, groups, st };
    return idx;
  }

  // 한 단어가 '어디'를 뜻하면 그 범위를 돌려준다
  function place(token, ALL) {
    const I = build(ALL);
    const vars = [token];
    const t2 = token.replace(/(동|역|쪽|거리|길|근처|주변)$/, "");
    if (t2 !== token) vars.push(t2);
    for (const v of vars) {
      if (v.length < 2) continue;
      for (const s of SPOTS) if (s[0].some((n) => norm(n) === v)) return { label: s[0][0], lat: s[1], lng: s[2], r: s[3] };
      if (I.regions.has(v)) { const rs = [...I.regions.get(v)]; return { label: rs.length === 1 ? rs[0] : token, regions: rs, r: Infinity }; }
      if (v === "서울") return { label: "서울", area: "서울", r: Infinity };
      if (v === "일본") return { label: "일본", area: "일본", r: Infinity };
      if (I.groups.has(v)) return { label: v, groups: [...I.groups.get(v)], r: Infinity };
      if (I.st.has(v)) { const o = I.st.get(v); return { label: o.name, lat: o.lat / o.n, lng: o.lng / o.n, r: 700 }; }
    }
    return null;
  }

  function parse(raw, ALL) {
    const out = { raw, geo: null, kind: [], cuisine: [], tag: [], terms: [], words: [] };
    const geos = [];
    const take = (t) => {
      if (!t) return;
      if (STOP.has(t)) return;
      if (KIND[t]) { const k = KIND[t]; if (k === "pub") { if (!out.cuisine.includes("주점")) out.cuisine.push("주점"); if (!out.kind.includes("food")) out.kind.push("food"); } else if (!out.kind.includes(k)) out.kind.push(k); out.words.push(t); return; }
      if (CUIS[t]) { if (!out.cuisine.includes(CUIS[t])) out.cuisine.push(CUIS[t]); out.words.push(t); return; }
      if (TAG[t]) { if (!out.tag.includes(TAG[t])) out.tag.push(TAG[t]); out.words.push(t); return; }
      // 붙여 쓴 말: 홍대카페 / 연남맛집 / 노원역근처
      for (const k of SPLIT_KEYS) {
        if (t.length > k.length && t.endsWith(k)) { take(t.slice(0, -k.length)); take(k); return; }
      }
      const g = place(t, ALL);
      if (g) { geos.push(g); return; }
      out.terms.push(t);
    };
    String(raw || "").toLowerCase().split(/[\s,]+/).filter(Boolean).forEach(take);
    // 가장 좁은 '어디'를 고른다 (예: 마포구 연남 → 연남)
    if (geos.length) {
      const pts = geos.filter((g) => g.lat != null).sort((a, b) => a.r - b.r);
      if (pts.length) out.geo = pts[0];
      else {
        const regions = [...new Set(geos.flatMap((g) => g.regions || []))], groups = [...new Set(geos.flatMap((g) => g.groups || []))];
        out.geo = { label: geos.map((g) => g.label).join("·"), regions, groups, area: (geos.find((g) => g.area) || {}).area, r: Infinity };
      }
    }
    if (out.tag.some((t) => CAFE_ONLY.includes(t)) && !out.kind.length && !out.cuisine.length) out.kind.push("cafe");
    if (out.cuisine.length && !out.kind.length) out.kind.push("food");
    const bits = [out.geo && out.geo.label, ...out.tag, ...out.cuisine.filter((c) => !(c === "주점")), out.cuisine.includes("주점") ? "술집" : null, ...out.kind.filter((k) => !(out.cuisine.length && k === "food")).map((k) => KIND_LABEL[k]), ...out.terms];
    out.label = bits.filter(Boolean).join(" ");
    return out;
  }

  // 메뉴 검색은 '정확히 그 메뉴'를 파는 곳만: 같은 말(동의어)만 묶고, 네이버 업종으로 확실한 경우만 더한다
  //   1순위: 가게 이름이나 네이버 업종에 있음 / 2순위: 메뉴판·대표메뉴 한 줄에 있음 / 그 밖(블로그 제목·주소에 우연히 나온 말)은 제외
  const SYN = {}, CATW = {};
  [["돈카츠 돈까스 카츠 가츠", "돈가스 돈까스"], ["스시 초밥", "스시 초밥 오마카세"], ["파스타 스파게티", "파스타 스파게티"], ["라멘", "일본식라면 라멘"], ["쌀국수", "베트남음식 쌀국수"],
    ["국밥", "국밥 순대 순댓국 해장국 설렁탕 곰탕"], ["피자", "피자"], ["칼국수", "칼국수"], ["햄버거 버거", "햄버거"], ["오마카세", "오마카세"], ["소금빵", "소금빵"], ["베이글", "베이글"], ["케이크 케익", "케이크전문 케이크"]]
    .forEach(([syn, cat]) => syn.split(" ").forEach((k) => { SYN[norm(k)] = syn.split(" ").map(norm); CATW[norm(k)] = cat.split(" ").map(norm); }));
  // 식사 메뉴는 카페·빵집이 곁들임으로 파는 경우를 빼고(예: 카페의 피자토스트), 이름·업종이 맞는 곳만
  const MEAL = new Set("돈카츠 돈까스 카츠 가츠 스시 초밥 파스타 스파게티 라멘 쌀국수 국밥 피자 칼국수 햄버거 버거 오마카세 짜장면 짬뽕 삼겹살 냉면 찌개 곱창 치킨 떡볶이 우동 소바 카레 마라탕".split(" ").map(norm));

  // 한 단어에 대한 점수: 1(이름·업종) 2(대표메뉴 한 줄) 3(메뉴판에만 있음) 5(주소·동네 글자) 0(해당 없음)
  const EXCL = { 국밥: ["태국밥"] }; // 글자만 겹치는 다른 메뉴
  const termRank = (p, t) => {
    const k = norm(t), words = SYN[k] || [k], cw = CATW[k] || [k];
    const nm = norm(p.name), cat = norm(p.cat);
    if (words.some((w) => nm.includes(w)) || cw.some((w) => cat.includes(w))) return 1;
    if (MEAL.has(k) && p.kind !== "food") return 0;
    let mn = norm((p.menus || []).join(" "));
    (EXCL[k] || []).forEach((x) => { mn = mn.split(x).join(""); });
    const sm = norm((p.summary || "") + " " + (p.pick || ""));
    if (words.some((w) => sm.includes(w))) return 2;
    if (words.some((w) => mn.includes(w))) return 3;
    if (!SYN[k] && !MEAL.has(k)) { const h = norm([p.address, p.title, p.region, p.cuisine, (p.tags || []).join(" "), (p.subway || []).map((x) => x.station).join(" ")].join(" ")); if (h.includes(k)) return 5; }
    return 0;
  };
  // 그 메뉴가 '주력'인 곳(이름·업종·대표메뉴)이 3곳 이상이면, 메뉴판에 곁들여 있는 곳은 뺀다
  const prune = (qp, list) => {
    if (!qp || !qp.terms.length) return list;
    const dish = qp.terms.filter((t) => SYN[norm(t)] || MEAL.has(norm(t)));
    if (!dish.length) return list;
    const core = list.filter((p) => dish.every((t) => termRank(p, t) <= 2));
    return core.length >= 3 ? core : list;
  };
  const score = (qp, p) => (qp && qp.terms.length ? qp.terms.reduce((a, t) => a + termRank(p, t), 0) : 0);

  const hayOf = (p) => norm([p.name, p.address, p.title, p.summary, p.pick, (p.tags || []).join(" "), p.region, p.cuisine, KIND_LABEL[p.kind],
    (p.subway || []).map((s) => s.station).join(" "), p.cat, (p.menus || []).join(" ")].join(" "));

  // 이 가게가 검색어 조건(어디 + 남는 글자)에 맞는가. 종류·태그는 칩 필터로 따로 걸린다
  function test(qp, p) {
    if (!qp) return true;
    const g = qp.geo;
    if (g) {
      if (g.lat != null) { if (distance(g, p) > (g.r2 || g.r)) return false; }
      else {
        if (g.area && p.area !== g.area && !g.regions.length && !g.groups.length) return false;
        if ((g.regions.length || g.groups.length) && !g.regions.includes(p.region) && !g.groups.includes(p.group)) return false;
      }
    }
    if (qp.terms.length && !qp.terms.every((t) => termRank(p, t) > 0)) return false;
    return true;
  }

  // 자동완성용: 입력한 글자가 들어간 동네·구·역 이름
  function suggestAreas(q, ALL) {
    const nq = norm(q); if (nq.length < 1) return [];
    const I = build(ALL), seen = new Set(), res = [];
    const push = (text, g) => { if (!seen.has(text)) { seen.add(text); res.push({ text, geo: g }); } };
    const rank = (n) => (n === nq ? 0 : n.startsWith(nq) ? 1 : 2);
    const cands = [];
    SPOTS.forEach((s) => { const n = s[0].find((x) => norm(x).includes(nq)); if (n) cands.push([rank(norm(n)), n, place(norm(n), ALL)]); });
    I.regions.forEach((set, k) => { if (k.includes(nq)) set.forEach((r) => cands.push([rank(k) + 0.5, r, { regions: [r], groups: [], r: Infinity }])); });
    I.st.forEach((o, k) => { if (k.includes(nq)) cands.push([rank(k) + 0.8, o.name, { lat: o.lat / o.n, lng: o.lng / o.n, r: 700 }]); });
    cands.sort((a, b) => a[0] - b[0]).forEach((c) => push(c[1], c[2]));
    return res.slice(0, 3);
  }

  window.Search = { parse, test, score, prune, suggestAreas, distance, norm, KIND_LABEL };
})();
