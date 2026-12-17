// 지도 어댑터: 카카오맵 / 네이버 지도 / Leaflet(OSM)을 같은 인터페이스로 감싼다.
//   create(el) → { setPlaces(places, onSelect), fit(places), focus(place), setActive(id), showMe(lat,lng), resize(), provider }
(function () {
  // 종류별 핀 색 + 흰색 단순 아이콘(이모지 대신 SVG)
  // 꽉 찬(면) 실루엣 아이콘: 선 굵기에 흔들리지 않고 작게 봐도 또렷하다. fg=아이콘색, bg=칼집·무늬 색
  const GLYPH = {
    cafe: (fg, bg) => `<path fill="${fg}" d="M3 8h13v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z"/><path fill="none" stroke="${fg}" stroke-width="2.4" stroke-linecap="round" d="M16 10h1.2a2.8 2.8 0 0 1 0 5.600H15.800"/><path fill="${fg}" d="M6.500 2.500a1 1 0 0 1 2 0c0 1.200-1 1.500-1 2.700h-1c0-1.700 1-1.900 1-2.700zM10.500 2.500a1 1 0 0 1 2 0c0 1.200-1 1.500-1 2.700h-1c0-1.700 1-1.900 1-2.700z"/>`,
    food: (fg, bg) => `<ellipse fill="${fg}" cx="6.500" cy="7.500" rx="3.500" ry="5"/><path fill="${fg}" d="M5.300 11.500h2.400V21.500a1.200 1.200 0 0 1-2.400 0z"/><path fill="${fg}" d="M13 2.500h1.700v5.200h.9V2.500h1.700v5.200h.9V2.500H20v6.600a3.300 3.300 0 0 1-2.400 3.200v9.200a1.300 1.300 0 0 1-2.600 0v-9.200A3.300 3.300 0 0 1 13 9.100z"/>`,
    bakery: (fg, bg) => `<path fill="${fg}" d="M2.500 11.500A5 5 0 0 1 7.500 6.500h9a5 5 0 0 1 5 5c0 1.500-.8 2.600-1.800 3.100V19a1.500 1.500 0 0 1-1.500 1.500H5.800A1.500 1.500 0 0 1 4.300 19v-4.400c-1-.5-1.800-1.600-1.800-3.100z"/><path fill="none" stroke="${bg}" stroke-width="1.800" stroke-linecap="round" d="M8.500 10l-1.200 3.500M12.500 10l-1.200 3.500M16.500 10l-1.200 3.500"/>`,
  };
  const KIND = {
    // c = 아이콘 모양의 실제 가운데 좌표(24x24 기준): 이 점을 핀 머리 정중앙에 맞춘다
    cafe:   { color: "#3b82f6", glyph: GLYPH.cafe, c: [11.5, 11.3] },
    food:   { color: "#ff5a3c", glyph: GLYPH.food, c: [11.5, 12.6] },
    bakery: { color: "#f59e0b", glyph: GLYPH.bakery, c: [12, 13.5] },
  };
  window.KIND = KIND;
  // 칩 등에서 쓰는 아이콘 (kind 색으로 채움)
  window.kindIcon = (kind, size = 20) => { const k = KIND[kind]; return `<svg class="kico" width="${size}" height="${size}" viewBox="0 0 24 24"><g transform="translate(${12 - k.c[0]} ${12 - k.c[1]})">${k.glyph(k.color, "#fff")}</g></svg>`; };
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // 38x44 물방울 핀. w = 가로 픽셀
  const pinSvg = (kind, w) => {
    const k = KIND[kind] || KIND.food;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${Math.round((w * 44) / 38)}" viewBox="0 0 38 44">
      <path d="M19 43C19 43 3 28 3 17a16 16 0 0 1 32 0c0 11-16 26-16 26z" fill="${k.color}" stroke="#fff" stroke-width="2.5"/>
      <g transform="translate(19 17) scale(.88) translate(${-k.c[0]} ${-k.c[1]})">${k.glyph("#fff", k.color)}</g></svg>`;
  };
  const pinHtml = (p) => `<div class="pin" data-id="${esc(p.id)}">${pinSvg(p.kind, 28)}</div>`;
  const labelHtml = (p) => `<div class="pin-label">${esc(p.name)}</div>`;
  const svgUri = (kind, w) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(pinSvg(kind, w));

  const loadScript = (src) => new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src; s.onload = res; s.onerror = () => rej(new Error("load fail " + src));
    document.head.appendChild(s);
  });
  const toggleActiveDom = (id) => {
    document.querySelectorAll(".pin.active").forEach((n) => n.classList.remove("active"));
    if (id != null) document.querySelectorAll(`.pin[data-id="${CSS.escape(String(id))}"]`).forEach((n) => n.classList.add("active"));
  };

  // ───────── 카카오맵 (JavaScript 키 필요) ─────────
  async function createKakao(el, cfg) {
    await loadScript(`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(cfg.KAKAO_JS_KEY)}&autoload=false&libraries=clusterer,services`);
    await new Promise((r) => kakao.maps.load(r));
    const km = kakao.maps;
    const map = new km.Map(el, { center: new km.LatLng(cfg.CENTER[0], cfg.CENTER[1]), level: Math.max(1, 19 - cfg.ZOOM) });
    // 폰에서는 손가락으로 확대·축소하므로 +/- 컨트롤을 빼서 위쪽 검색창과 겹치지 않게 한다
    if (!matchMedia("(max-width: 820px)").matches) map.addControl(new km.ZoomControl(), km.ControlPosition.TOPRIGHT);
    const clusterer = new km.MarkerClusterer({
      map, averageCenter: true, minLevel: 5,
      styles: [{ width: "38px", height: "38px", background: "#2b2118", color: "#fff", borderRadius: "50%",
        border: "3px solid #fff", textAlign: "center", fontWeight: "800", lineHeight: "32px" }],
    });
    const icon = (p, big) => {
      const w = big ? 40 : 28, h = Math.round((w * 44) / 38);
      return new km.MarkerImage(svgUri(p.kind, w), new km.Size(w, h), { offset: new km.Point(w / 2, h - 1) });
    };
    let markers = new Map(), byId = new Map(), me = null, active = null, label = null;
    return {
      provider: "kakao",
      setPlaces(places, onSelect) {
        clusterer.clear(); markers = new Map(); byId = new Map();
        const list = places.map((p) => {
          const m = new km.Marker({ position: new km.LatLng(p.lat, p.lng), image: icon(p, false), title: p.name });
          km.event.addListener(m, "click", () => onSelect(p));
          markers.set(p.id, m); byId.set(p.id, p); return m;
        });
        clusterer.addMarkers(list);
      },
      fit(places) {
        if (!places.length) return;
        const b = new km.LatLngBounds();
        places.forEach((p) => b.extend(new km.LatLng(p.lat, p.lng)));
        map.setBounds(b, 60, 60, 60, 60);
      },
      overview(lat, lng) { map.setLevel(4); map.setCenter(new km.LatLng(lat, lng)); },
      getView() { const b = map.getBounds(), sw = b.getSouthWest(), ne = b.getNorthEast(), c = map.getCenter(); return { s: sw.getLat(), w: sw.getLng(), n: ne.getLat(), e: ne.getLng(), lat: c.getLat(), lng: c.getLng() }; },
      onMove(cb) { km.event.addListener(map, "dragend", cb); km.event.addListener(map, "zoom_changed", cb); },
      // 동네·건물 이름 → 좌표 (우리 가게 목록에 없는 곳도 찾아가기 위해 카카오 장소검색 사용)
      geocode(q) {
        return new Promise((res) => {
          try {
            new km.services.Places().keywordSearch(q, (data, st) => {
              if (st !== km.services.Status.OK || !data.length) return res(null);
              res({ lat: +data[0].y, lng: +data[0].x, name: data[0].place_name });
            }, { size: 1 });
          } catch (e) { res(null); }
        });
      },
      focus(p, dx = 0, dy = 0) {
        // 샤아악 확대: 해당 가게를 기준으로 부드럽게 줌인한 뒤, 카드에 안 가리게 살짝 밀어준다
        const pos = new km.LatLng(p.lat, p.lng);
        const already = map.getLevel() <= 2;
        if (already) { map.panTo(pos); } else { map.setLevel(2, { anchor: pos, animate: { duration: 700 } }); }
        setTimeout(() => { map.setCenter(pos); if (dx || dy) map.panBy(dx, dy); }, already ? 350 : 760);
      },
      setActive(id) {
        if (active && markers.get(active)) { markers.get(active).setImage(icon(byId.get(active), false)); markers.get(active).setZIndex(0); }
        if (label) { label.setMap(null); label = null; }
        active = markers.has(id) ? id : null;
        if (!active) return;
        const p = byId.get(id), m = markers.get(id);
        m.setImage(icon(p, true)); m.setZIndex(999);
        label = new km.CustomOverlay({ position: new km.LatLng(p.lat, p.lng), content: labelHtml(p), xAnchor: 0.5, yAnchor: 0, zIndex: 1000, map });
      },
      showMe(lat, lng) {
        if (me) me.setMap(null);
        me = new km.CustomOverlay({ position: new km.LatLng(lat, lng), content: '<div class="me"></div>', map });
        map.setLevel(4); map.setCenter(new km.LatLng(lat, lng));
      },
      resize() { map.relayout(); },
      // 가까운 지하철역(직선거리 1km 이내). 네이버에 역 정보가 없는 가게용
      nearSubway(lat, lng, colors) {
        return new Promise((res) => {
          try {
            new km.services.Places().categorySearch("SW8", (data, st) => {
              if (st !== km.services.Status.OK || !data.length) return res(null);
              const name = (data[0].place_name.match(/^(\S+역)/) || [])[1];
              if (!name) return res(null);
              const lines = [...new Set(data.filter((d) => d.place_name.startsWith(name)).map((d) => d.place_name.slice(name.length).trim()).filter(Boolean))]
                .map((n) => ({ n, c: colors[parseInt(n)] || "#8a8a8a" }));
              res({ station: name, m: Math.round(+data[0].distance / 10) * 10 || +data[0].distance, lines });
            }, { location: new km.LatLng(lat, lng), radius: 1000, sort: km.services.SortBy.DISTANCE });
          } catch (e) { res(null); }
        });
      },
    };
  }

  // ───────── Leaflet + OpenStreetMap (키 불필요) ─────────
  async function createLeaflet(el, cfg) {
    await loadScript("https://unpkg.com/leaflet@1.9.4/dist/leaflet.js");
    await loadScript("https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js");
    const map = L.map(el, { zoomControl: false }).setView(cfg.CENTER, cfg.ZOOM);
    L.control.zoom({ position: "topright" }).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OpenStreetMap" }).addTo(map);
    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 44,
      iconCreateFunction: (c) => L.divIcon({ html: `<div class="cluster">${c.getChildCount()}</div>`, className: "", iconSize: [38, 38] }),
    });
    map.addLayer(cluster);
    let markers = new Map(), byId = new Map(), me = null, activeM = null;
    return {
      provider: "osm",
      setPlaces(places, onSelect) {
        cluster.clearLayers(); markers = new Map(); byId = new Map(); activeM = null;
        places.forEach((p) => {
          const m = L.marker([p.lat, p.lng], { icon: L.divIcon({ html: pinHtml(p), className: "", iconSize: [28, 32], iconAnchor: [14, 31] }) })
            .on("click", () => onSelect(p));
          markers.set(p.id, m); byId.set(p.id, p); cluster.addLayer(m);
        });
      },
      fit(places) {
        if (!places.length) return;
        map.fitBounds(L.latLngBounds(places.map((p) => [p.lat, p.lng])), { padding: [60, 60], maxZoom: 15 });
      },
      overview(lat, lng) { map.setView([lat, lng], 16, { animate: false }); },
      getView() { const b = map.getBounds(), c = map.getCenter(); return { s: b.getSouth(), w: b.getWest(), n: b.getNorth(), e: b.getEast(), lat: c.lat, lng: c.lng }; },
      onMove(cb) { map.on("dragend", cb); map.on("zoomend", cb); },
      focus(p, dx = 0, dy = 0) {
        const m = markers.get(p.id);
        const go = () => {
          map.setView([p.lat, p.lng], 17, { animate: false });
          if (dx || dy) map.panBy([dx, dy], { animate: false });
        };
        if (m) cluster.zoomToShowLayer(m, go); else go();
      },
      setActive(id) {
        if (activeM) { activeM.unbindTooltip(); activeM = null; }
        toggleActiveDom(id);
        const m = markers.get(id);
        if (m) {
          activeM = m;
          m.bindTooltip(labelHtml(byId.get(id)), { permanent: true, direction: "bottom", offset: [0, 2], className: "pin-tip" }).openTooltip();
        }
      },
      showMe(lat, lng) {
        if (me) map.removeLayer(me);
        me = L.circleMarker([lat, lng], { radius: 8, color: "#fff", weight: 3, fillColor: "#2f6fed", fillOpacity: 1 }).addTo(map);
        map.setView([lat, lng], 15);
      },
      resize() { map.invalidateSize(); },
    };
  }

  // ───────── 네이버 지도 (Client ID 필요) ─────────
  async function createNaver(el, cfg) {
    await loadScript(`https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${encodeURIComponent(cfg.NAVER_MAP_CLIENT_ID)}`);
    const nv = naver.maps;
    const map = new nv.Map(el, {
      center: new nv.LatLng(cfg.CENTER[0], cfg.CENTER[1]), zoom: cfg.ZOOM + 1,
      zoomControl: true, zoomControlOptions: { position: nv.Position.TOP_RIGHT },
    });
    let markers = new Map(), byId = new Map(), me = null, labelM = null;
    return {
      provider: "naver",
      setPlaces(places, onSelect) {
        markers.forEach((m) => m.setMap(null)); markers = new Map(); byId = new Map();
        places.forEach((p) => {
          const m = new nv.Marker({ position: new nv.LatLng(p.lat, p.lng), map, icon: { content: pinHtml(p), anchor: new nv.Point(14, 31) } });
          nv.Event.addListener(m, "click", () => onSelect(p));
          markers.set(p.id, m); byId.set(p.id, p);
        });
      },
      fit(places) {
        if (!places.length) return;
        const b = new nv.LatLngBounds();
        places.forEach((p) => b.extend(new nv.LatLng(p.lat, p.lng)));
        map.fitBounds(b, { top: 60, right: 60, bottom: 60, left: 60 });
      },
      overview(lat, lng) { map.setCenter(new nv.LatLng(lat, lng)); map.setZoom(16); },
      getView() { const b = map.getBounds(), c = map.getCenter(); return { s: b.south(), w: b.west(), n: b.north(), e: b.east(), lat: c.lat(), lng: c.lng() }; },
      onMove(cb) { nv.Event.addListener(map, "dragend", cb); nv.Event.addListener(map, "zoom_changed", cb); },
      focus(p, dx = 0, dy = 0) { map.setCenter(new nv.LatLng(p.lat, p.lng)); map.setZoom(17, true); if (dx || dy) map.panBy(new nv.Point(dx, dy)); },
      setActive(id) {
        toggleActiveDom(id);
        if (labelM) { labelM.setMap(null); labelM = null; }
        const p = byId.get(id);
        if (p) labelM = new nv.Marker({ position: new nv.LatLng(p.lat, p.lng), map, zIndex: 999, clickable: false,
          icon: { content: `<div style="transform:translateX(-50%)">${labelHtml(p)}</div>`, anchor: new nv.Point(0, 0) } });
      },
      showMe(lat, lng) {
        if (me) me.setMap(null);
        me = new nv.Marker({ position: new nv.LatLng(lat, lng), map, icon: { content: '<div class="me"></div>', anchor: new nv.Point(9, 9) } });
        map.setCenter(new nv.LatLng(lat, lng)); map.setZoom(16, true);
      },
      resize() { nv.Event.trigger(map, "resize"); },
    };
  }

  // 한국 지도(카카오·네이버)는 일본 지도가 없다 → 일본 장소를 볼 때는 세계 지도(OSM)로 자동 전환한다
  const inJapan = (lat, lng) => (lat < 35.7 && lng > 129.9) || lng > 131.9;
  const isJp = (p) => p && p.area === "일본";
  function withAbroad(main, el, cfg) {
    if (main.provider === "osm") return main; // 이미 세계 지도
    const el2 = document.createElement("div");
    el2.id = "map2"; el2.style.display = "none";
    el.parentNode.insertBefore(el2, el.nextSibling);
    let jp = null, jpP = null, abroad = false, onSel = null;
    const moveCbs = [];
    const ensure = () => jpP || (jpP = createLeaflet(el2, cfg).then((a) => { jp = a; moveCbs.forEach((cb) => a.onMove && a.onMove(cb)); return a; }));
    const J = (fn) => ensure().then(fn);
    const mode = (b) => {
      if (b === abroad) return;
      abroad = b;
      el.style.display = b ? "none" : ""; el2.style.display = b ? "block" : "none";
      if (b) J((a) => a.resize()); else main.resize();
    };
    return {
      get provider() { return main.provider; },
      setPlaces(list, cb) {
        onSel = cb;
        const ja = list.filter(isJp), ko = list.filter((p) => !isJp(p));
        const b = !ko.length && ja.length > 0;
        main.setPlaces(b ? [] : ko, cb);
        if (b) { mode(true); J((a) => a.setPlaces(ja, cb)); }
        else { mode(false); if (jp) jp.setPlaces([], cb); }
      },
      fit(list) { const ja = list.filter(isJp); if (abroad) J((a) => a.fit(ja)); else main.fit(list.filter((p) => !isJp(p))); },
      overview(lat, lng) { const b = inJapan(lat, lng); mode(b); if (b) J((a) => a.overview(lat, lng)); else main.overview(lat, lng); },
      focus(p, dx, dy) { const b = isJp(p); mode(b); if (b) J((a) => a.focus(p, dx, dy)); else main.focus(p, dx, dy); },
      setActive(id) { if (abroad) J((a) => a.setActive(id)); else main.setActive(id); },
      showMe(lat, lng) { const b = inJapan(lat, lng); mode(b); if (b) J((a) => a.showMe(lat, lng)); else main.showMe(lat, lng); },
      getView() { return abroad ? (jp ? jp.getView() : null) : main.getView(); },
      onMove(cb) { moveCbs.push(cb); main.onMove && main.onMove(cb); if (jp && jp.onMove) jp.onMove(cb); },
      geocode: main.geocode ? (q) => main.geocode(q) : undefined,
      nearSubway: main.nearSubway ? (...a) => main.nearSubway(...a) : undefined,
      resize() { if (abroad) { if (jp) jp.resize(); } else main.resize(); },
    };
  }

  window.MapAdapter = {
    async create(el, cfg) {
      let main = null;
      if (cfg.KAKAO_JS_KEY) {
        try { main = await createKakao(el, cfg); }
        catch (e) { console.warn("카카오맵 로드 실패 → 다음 지도로 대체", e); }
      }
      if (!main && cfg.NAVER_MAP_CLIENT_ID) {
        try { main = await createNaver(el, cfg); }
        catch (e) { console.warn("네이버 지도 로드 실패 → OSM으로 대체", e); }
      }
      if (!main) main = await createLeaflet(el, cfg);
      return withAbroad(main, el, cfg);
    },
  };
})();
