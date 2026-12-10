// 지도 안 댓글 (Firebase Firestore REST). config.js 의 FIREBASE 가 비어 있으면 댓글 영역을 숨긴다.
(function () {
  const F = () => (window.MAP_CONFIG || {}).FIREBASE || {};
  const enabled = () => !!(F().projectId && F().apiKey);
  const base = () => `https://firestore.googleapis.com/v1/projects/${F().projectId}/databases/(default)/documents`;
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  async function list(placeId) {
    const r = await fetch(`${base()}:runQuery?key=${F().apiKey}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ structuredQuery: {
        from: [{ collectionId: "comments" }],
        where: { fieldFilter: { field: { fieldPath: "placeId" }, op: "EQUAL", value: { stringValue: String(placeId) } } },
        limit: 100 } }),
    });
    if (!r.ok) throw new Error("list " + r.status);
    return (await r.json()).filter((x) => x.document).map((x) => {
      const f = x.document.fields;
      return { name: f.name?.stringValue || "익명", text: f.text?.stringValue || "", at: f.createdAt?.timestampValue || "" };
    }).sort((a, b) => b.at.localeCompare(a.at));
  }

  // 최근 댓글 (모든 가게). 알림 종 모양에 쓴다
  async function recent(limit = 30) {
    const r = await fetch(`${base()}:runQuery?key=${F().apiKey}`, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ structuredQuery: { from: [{ collectionId: "comments" }], orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }], limit } }),
    });
    if (!r.ok) throw new Error("recent " + r.status);
    return (await r.json()).filter((x) => x.document).map((x) => {
      const f = x.document.fields;
      return { placeId: f.placeId?.stringValue || "", placeName: f.placeName?.stringValue || "", name: f.name?.stringValue || "익명",
        text: f.text?.stringValue || "", at: f.createdAt?.timestampValue || "" };
    });
  }

  // 마지막으로 알림을 확인한 시각 (처음 오는 기기는 일주일 전부터 새 댓글로 본다)
  const SEEN = "cm_seen";
  const seenAt = () => localStorage.getItem(SEEN) || new Date(Date.now() - 7 * 864e5).toISOString();
  const markSeen = () => localStorage.setItem(SEEN, new Date().toISOString());
  const SESSION_SEEN = seenAt(); // 이번 방문 동안은 '새 댓글' 표시를 유지한다
  const mine = (nick) => nick && nick === localStorage.getItem("cm_nick");

  async function post(fields) {
    return fetch(`${base()}/comments?key=${F().apiKey}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ fields }),
    });
  }
  // placeName: 콘솔에서 어느 가게 댓글인지 알아보려고 같이 저장.
  // (서버 규칙이 아직 placeName 을 모르면 거절되므로, 그땐 없이 다시 저장해서 댓글이 막히지 않게 한다)
  async function add(placeId, placeName, name, text) {
    const f = {
      placeId: { stringValue: String(placeId) }, name: { stringValue: name },
      text: { stringValue: text }, createdAt: { timestampValue: new Date().toISOString() } };
    let r = await post({ ...f, placeName: { stringValue: String(placeName || "").slice(0, 60) } });
    if (!r.ok) r = await post(f);
    if (!r.ok) throw new Error("add " + r.status);
  }

  const ago = (iso) => {
    const s = (Date.now() - new Date(iso)) / 1000;
    if (s < 60) return "방금"; if (s < 3600) return Math.floor(s / 60) + "분 전";
    if (s < 86400) return Math.floor(s / 3600) + "시간 전"; if (s < 86400 * 30) return Math.floor(s / 86400) + "일 전";
    return iso.slice(0, 10);
  };

  // 카드 안에 댓글 영역을 붙인다
  async function mount(el, place) {
    if (!enabled()) return;
    el.innerHTML = `
      <h3>💬 쩝쩝 담소 <span class="n"></span></h3>
      <form autocomplete="off">
        <input name="nick" maxlength="20" required placeholder="닉네임 (필수)" value="${esc(localStorage.getItem("cm_nick") || "")}">
        <input name="website" class="hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <textarea name="text" maxlength="100" rows="2" required placeholder="100자 이내로 아무말 대잔치"></textarea>
        <div class="fr"><small class="msg"></small><small class="cnt">0/100</small><button type="submit" class="primary">등록</button></div>
      </form>
      <ul class="cl"><li class="muted">불러오는 중…</li></ul>`;
    const ul = el.querySelector(".cl"), msg = el.querySelector(".msg"), n = el.querySelector(".n");
    const render = (items) => {
      n.textContent = items.length ? items.length : "";
      ul.innerHTML = items.length
        ? items.map((c) => `<li><b>${esc(c.name)}</b> <time>${esc(ago(c.at))}</time>${c.at > SESSION_SEEN && !mine(c.name) ? '<em class="new">NEW</em>' : ""}<p>${esc(c.text)}</p></li>`).join("")
        : `<li class="muted">첫 댓글을 남겨주세요 ✍️</li>`;
    };
    const load = () => list(place.id).then(render).catch(() => (ul.innerHTML = `<li class="muted">댓글을 불러오지 못했어요</li>`));
    load();
    const ta = el.querySelector("textarea"), cnt = el.querySelector(".cnt");
    ta.oninput = () => { cnt.textContent = ta.value.length + "/100"; cnt.classList.toggle("over", ta.value.length >= 100); };
    el.querySelector("form").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target, text = f.text.value.trim(), nick = f.nick.value.trim();
      if (f.website.value) return;                                  // 봇(허니팟)
      if (!nick) { msg.textContent = "닉네임을 입력해주세요"; f.nick.focus(); return; }
      if (text.length > 100) { msg.textContent = "100자 이내로 적어주세요"; return; }
      if (text.length < 2) { msg.textContent = "두 글자 이상 적어주세요"; return; }
      if (Date.now() - Number(localStorage.getItem("cm_last") || 0) < 20000) { msg.textContent = "잠깐만요, 20초 뒤에 다시 남길 수 있어요"; return; }
      f.querySelector("button").disabled = true; msg.textContent = "";
      try {
        await add(place.id, place.name, nick, text);
        localStorage.setItem("cm_last", Date.now()); localStorage.setItem("cm_nick", f.nick.value.trim());
        f.text.value = ""; cnt.textContent = "0/100"; await load(); window.dispatchEvent(new Event("comment-posted"));
      } catch { msg.textContent = "등록에 실패했어요. 잠시 후 다시 시도해주세요"; }
      f.querySelector("button").disabled = false;
    };
  }

  window.Comments = { enabled, mount, recent, seenAt, markSeen, mine, ago, SESSION_SEEN };
})();
