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
      if (cfg.NAVER_MAP_CLIENT_ID) {
        try { return await createNaver(el, cfg); }
        catch (e) { console.warn("네이버 지도 로드 실패 → OSM으로 대체", e); }
      }
      return createLeaflet(el, cfg);
    },
  };
})();
