// 지도 어댑터: Leaflet(OSM) ↔ 네이버 지도를 같은 인터페이스로 감싼다.
//   create(el) → { setPlaces(places, onSelect), fit(places), focus(place), setActive(id), showMe(lat,lng), provider }
(function () {
  const KIND = {
    cafe:   { emoji: "☕", color: "#2f6fed" },
    food:   { emoji: "🍚", color: "#ff5a3c" },
    bakery: { emoji: "🥐", color: "#f2a900" },
  };
  window.KIND = KIND;

  const pinHtml = (p) => {
    const k = KIND[p.kind] || KIND.food;
    return `<div class="pin" data-id="${p.id}" style="--c:${k.color}"><span>${k.emoji}</span></div>`;
  };

  const loadScript = (src) => new Promise((res, rej) => {
    const s = document.createElement("script");
    s.src = src; s.onload = res; s.onerror = () => rej(new Error("load fail " + src));
    document.head.appendChild(s);
  });

  // ───────── Leaflet + OpenStreetMap (키 불필요) ─────────
  async function createLeaflet(el, cfg) {
    await loadScript("https://unpkg.com/leaflet@1.9.4/dist/leaflet.js");
    await loadScript("https://unpkg.com/leaflet.markercluster@1.5.3/dist/leaflet.markercluster.js");
    const map = L.map(el, { zoomControl: false }).setView(cfg.CENTER, cfg.ZOOM);
    L.control.zoom({ position: "topright" }).addTo(map);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19, attribution: "© OpenStreetMap",
    }).addTo(map);
    const cluster = L.markerClusterGroup({
      showCoverageOnHover: false, maxClusterRadius: 44,
      iconCreateFunction: (c) => L.divIcon({
        html: `<div class="cluster">${c.getChildCount()}</div>`, className: "", iconSize: [38, 38],
      }),
    });
    map.addLayer(cluster);
    let markers = new Map(), me = null;
    return {
      provider: "osm",
      setPlaces(places, onSelect) {
        cluster.clearLayers(); markers = new Map();
        places.forEach((p) => {
          const m = L.marker([p.lat, p.lng], {
            icon: L.divIcon({ html: pinHtml(p), className: "", iconSize: [36, 36], iconAnchor: [18, 34] }),
          }).on("click", () => onSelect(p));
          markers.set(p.id, m); cluster.addLayer(m);
        });
      },
      fit(places) {
        if (!places.length) return;
        map.fitBounds(L.latLngBounds(places.map((p) => [p.lat, p.lng])), { padding: [60, 60], maxZoom: 15 });
      },
      focus(p) {
        const m = markers.get(p.id);
        const go = () => map.setView([p.lat, p.lng], Math.max(map.getZoom(), 16), { animate: true });
        if (m) cluster.zoomToShowLayer(m, go); else go();
      },
      setActive(id) {
        document.querySelectorAll(".pin.active").forEach((n) => n.classList.remove("active"));
        document.querySelectorAll(`.pin[data-id="${id}"]`).forEach((n) => n.classList.add("active"));
      },
      showMe(lat, lng) {
        if (me) map.removeLayer(me);
        me = L.circleMarker([lat, lng], { radius: 8, color: "#fff", weight: 3, fillColor: "#2f6fed", fillOpacity: 1 }).addTo(map);
        map.setView([lat, lng], 15);
      },
      resize() { map.invalidateSize(); },
    };
  }

  // ───────── 카카오맵 (JavaScript 키 필요) ─────────
  async function createKakao(el, cfg) {
    await loadScript(`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(cfg.KAKAO_JS_KEY)}&autoload=false&libraries=clusterer`);
    await new Promise((r) => kakao.maps.load(r));
    const km = kakao.maps;
    const map = new km.Map(el, { center: new km.LatLng(cfg.CENTER[0], cfg.CENTER[1]), level: Math.max(1, 19 - cfg.ZOOM) });
    map.addControl(new km.ZoomControl(), km.ControlPosition.TOPRIGHT);
    const clusterer = new km.MarkerClusterer({
      map, averageCenter: true, minLevel: 5,
      styles: [{ width: "38px", height: "38px", background: "#2b2118", color: "#fff", borderRadius: "50%",
        border: "3px solid #fff", textAlign: "center", fontWeight: "800", lineHeight: "32px" }],
    });
    const icon = (p, big) => {
      const k = KIND[p.kind] || KIND.food, s = big ? 52 : 38;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s + 6}" viewBox="0 0 38 44">
        <path d="M19 43C19 43 3 28 3 17a16 16 0 0 1 32 0c0 11-16 26-16 26z" fill="${k.color}" stroke="#fff" stroke-width="3"/>
        <text x="19" y="23" font-size="15" text-anchor="middle">${k.emoji}</text></svg>`;
      return new km.MarkerImage("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg),
        new km.Size(s, s + 6), { offset: new km.Point(s / 2, s + 4) });
    };
    let markers = new Map(), byId = new Map(), me = null, active = null;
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
      focus(p) { map.setLevel(3); map.setCenter(new km.LatLng(p.lat, p.lng)); },
      setActive(id) {
        if (active && markers.get(active)) markers.get(active).setImage(icon(byId.get(active), false));
        active = markers.has(id) ? id : null;
        if (active) { const m = markers.get(id); m.setImage(icon(byId.get(id), true)); m.setZIndex(999); }
      },
      showMe(lat, lng) {
        if (me) me.setMap(null);
        me = new km.CustomOverlay({ position: new km.LatLng(lat, lng), content: '<div class="me"></div>', map });
        map.setLevel(4); map.setCenter(new km.LatLng(lat, lng));
      },
      resize() { map.relayout(); },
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
    let markers = new Map(), me = null;
    return {
      provider: "naver",
      setPlaces(places, onSelect) {
        markers.forEach((m) => m.setMap(null)); markers = new Map();
        places.forEach((p) => {
          const m = new nv.Marker({
            position: new nv.LatLng(p.lat, p.lng), map,
            icon: { content: pinHtml(p), anchor: new nv.Point(18, 34) },
          });
          nv.Event.addListener(m, "click", () => onSelect(p));
          markers.set(p.id, m);
        });
      },
      fit(places) {
        if (!places.length) return;
        const b = new nv.LatLngBounds();
        places.forEach((p) => b.extend(new nv.LatLng(p.lat, p.lng)));
        map.fitBounds(b, { top: 60, right: 60, bottom: 60, left: 60 });
      },
      focus(p) { map.setCenter(new nv.LatLng(p.lat, p.lng)); map.setZoom(17, true); },
      setActive(id) {
        document.querySelectorAll(".pin.active").forEach((n) => n.classList.remove("active"));
        document.querySelectorAll(`.pin[data-id="${id}"]`).forEach((n) => n.classList.add("active"));
      },
      showMe(lat, lng) {
        if (me) me.setMap(null);
        me = new nv.Marker({ position: new nv.LatLng(lat, lng), map,
          icon: { content: '<div class="me"></div>', anchor: new nv.Point(9, 9) } });
        map.setCenter(new nv.LatLng(lat, lng)); map.setZoom(16, true);
      },
      resize() { nv.Event.trigger(map, "resize"); },
    };
  }

  window.MapAdapter = {
    async create(el, cfg) {
      if (cfg.KAKAO_JS_KEY) {
        try { return await createKakao(el, cfg); }
        catch (e) { console.warn("카카오맵 로드 실패 → 다음 지도로 대체", e); }
      }
      if (cfg.NAVER_MAP_CLIENT_ID) {
        try { return await createNaver(el, cfg); }
        catch (e) { console.warn("네이버 지도 로드 실패 → OSM으로 대체", e); }
      }
      return createLeaflet(el, cfg);
    },
  };
})();
