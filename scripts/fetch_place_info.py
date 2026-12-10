"""네이버 플레이스에서 영업시간·가까운 지하철역을 가져와 data/place_info.json 에 저장.
   이미 받은 장소는 건너뛰므로 update.sh 에서 새 글만 추가로 가져온다."""
import json, re, sys, time, urllib.request, pathlib, random

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "place_info.json"
UA = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148"


def fetch(pid):
    req = urllib.request.Request(f"https://m.place.naver.com/place/{pid}/home", headers={"User-Agent": UA})
    h = urllib.request.urlopen(req, timeout=20).read().decode("utf-8", "ignore")
    m = re.search(r"window\.__APOLLO_STATE__\s*=\s*(\{.*?\});\s*window", h, re.S)
    if not m:
        return None
    return json.loads(m.group(1))


def find(o, key):
    """상태 트리에서 key 를 가진 첫 비어있지 않은 값을 찾는다."""
    if isinstance(o, dict):
        if o.get(key):
            return o[key]
        for v in o.values():
            r = find(v, key)
            if r:
                return r
    elif isinstance(o, list):
        for v in o:
            r = find(v, key)
            if r:
                return r
    return None


def parse(s, pid):
    base = s.get(f"PlaceDetailBase:{pid}") or {}
    out = {"name": base.get("name"), "hours": [], "subway": []}
    root = next((v for k, v in s.items() if k == "ROOT_QUERY"), {})
    nbh = find(root, "newBusinessHours")
    if nbh:
        for w in nbh[0].get("businessHours") or []:
            bh = w.get("businessHours")
            row = {"day": w.get("day")}
            if bh:
                row["start"], row["end"] = bh.get("start"), bh.get("end")
                br = w.get("breakHours") or []
                if br:
                    row["brk"] = " ".join(f"{b.get('start')}-{b.get('end')}" for b in br)
            else:
                row["off"] = w.get("description") or "휴무"
            out["hours"].append(row)
    subs = find(root, "subwayStations") or []
    for st in subs:
        info = s.get((st.get("station") or {}).get("__ref")) or {}
        if not info:
            continue
        lines = [{"n": st.get("no"), "c": st.get("color")}] + [{"n": t.get("no"), "c": t.get("color")} for t in st.get("transfers") or []]
        out["subway"].append({"station": info.get("displayName"), "m": info.get("walkingDistance"), "exit": info.get("nearestExit"), "lines": lines})
    out["subway"].sort(key=lambda x: x["m"] or 10**9)
    return out


if __name__ == "__main__":
    places = json.load(open(ROOT / "data" / "places.json"))
    info = json.load(open(OUT)) if OUT.exists() else {}
    limit = int(sys.argv[1]) if len(sys.argv) > 1 else 10**9
    n = 0
    for p in places:
        pid = p["placeId"]
        if pid in info:
            continue
        if n >= limit:
            break
        try:
            s = fetch(pid)
            info[pid] = parse(s, pid) if s else {"error": "no-state"}
        except Exception as e:
            # 차단(429 등)이면 기록하지 않고 쉬었다가 다음 실행에서 다시 시도
            print("오류", pid, str(e)[:60], flush=True)
            if "429" in str(e) or "302" in str(e):
                OUT.write_text(json.dumps(info, ensure_ascii=False)); time.sleep(240); fails = locals().get("fails", 0) + 1
                if fails > 8: break
            continue
        n += 1
        if n % 20 == 0:
            OUT.write_text(json.dumps(info, ensure_ascii=False))
            print(n, flush=True)
        time.sleep(3 + random.random() * 2)
    OUT.write_text(json.dumps(info, ensure_ascii=False))
    print("완료", len(info))
