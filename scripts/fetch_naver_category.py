"""네이버 플레이스의 '업종(카테고리)'과 '메뉴 이름'을 가져와 data/place_cat.json 에 저장 (검색 분류용).
   받은 장소는 건너뛰므로 여러 번 이어서 실행해도 된다."""
import json, sys, time, random, pathlib
sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import fetch_place_info as F

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "data" / "place_cat.json"


def parse(s, pid):
    b = s.get(f"PlaceDetailBase:{pid}") or {}
    menus = []
    for k, v in s.items():
        if k.startswith("PlaceMenuItem:") and v.get("name") and v["name"] not in menus:
            menus.append(v["name"])
    return {"cat": b.get("category") or "", "menus": menus[:15]}


if __name__ == "__main__":
    places = json.load(open(ROOT / "data" / "places.json"))
    info = json.load(open(OUT)) if OUT.exists() else {}
    fails = 0
    for i, p in enumerate(places):
        pid = p["placeId"]
        if pid in info:
            continue
        try:
            s = F.fetch(pid)
            info[pid] = parse(s, pid) if s else {"cat": "", "menus": []}
            fails = 0
        except Exception as e:
            print("오류", pid, str(e)[:60], flush=True)
            fails += 1
            if "429" in str(e) or "302" in str(e):
                OUT.write_text(json.dumps(info, ensure_ascii=False)); time.sleep(240)
            if fails > 8: break
            continue
        if len(info) % 20 == 0:
            OUT.write_text(json.dumps(info, ensure_ascii=False)); print(len(info), flush=True)
        time.sleep(2 + random.random() * 2)
    OUT.write_text(json.dumps(info, ensure_ascii=False))
    print("완료", len(info))
