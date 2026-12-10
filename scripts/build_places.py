#!/usr/bin/env python3
"""data/posts_raw.json → data/places.js (+ places.json)

- 뷰티·헬스·숙소·리빙 글은 제외하고 맛집/카페류만 남긴다.
- 같은 장소(placeId)를 여러 글에서 다뤘으면 가장 최근 글을 대표로 쓰고 후기 수(reviews)를 센다.
- kind(카페/맛집/빵집)·tags·region·summary 는 제목과 본문 앞부분에서 규칙으로 뽑는다.
  → 마음에 안 드는 분류는 data/overrides.json 에 {"장소id": {"kind": "...", "tags": [...], "summary": "..."}} 로 덮어쓸 수 있다.
"""
import json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "posts_raw.json"
OVR = ROOT / "data" / "overrides.json"

SKIP_CAT = ("뷰티", "리빙", "블챌", "왓츠인마이블로그")
SKIP_TITLE = re.compile(r"미용실|헬스|PT\b|속눈썹|호텔|숙소|염색|네일|피부|왁싱")
BAKERY = re.compile(r"빵|베이글|스콘|크루아상|소금빵|타르트|구움과자|케이크|머랭|국화빵|도넛|마카롱")
CAFE = re.compile(r"카페|커피|라떼|디저트")
TAGS = [
    ("노트북", r"노트북|작업하기|공부하기|독서"),
    ("혼밥", r"혼밥|혼자"),
    ("데이트", r"데이트"),
    ("웨이팅", r"줄 ?서|웨이팅|오픈런"),
    ("조용한", r"조용|한적|여유|잔잔|쾌적"),
    ("선물", r"선물"),
    ("가성비", r"가성비|만 ?원"),
    ("통창뷰", r"통창|뷰가|숲 ?뷰|숲길"),
    ("반려견", r"상주견|강아지|댕댕|반려"),
]


def region_of(addr: str) -> str:
    t = addr.split()
    if not t:
        return "기타"
    city = {"서울특별시": "서울", "대전광역시": "대전", "부산광역시": "부산", "인천광역시": "인천",
            "대구광역시": "대구", "광주광역시": "광주", "울산광역시": "울산", "세종특별자치시": "세종",
            "제주특별자치도": "제주"}.get(t[0])
    if city == "서울":
        return t[1] if len(t) > 1 else "서울"
    if city:
        return f"{city} {t[1]}" if len(t) > 1 else city
    return t[1] if len(t) > 1 else t[0]  # 경기도 의정부시 → 의정부시


def summarize(post) -> str:
    ex = [e for e in post["excerpt"] if e != post["title"] and not e.startswith(post["title"][:12])]
    checks = [re.sub(r"^[✔✅☑️•\-\s]+", "", e) for e in ex if re.match(r"^[✔✅☑]", e)]
    pick = checks[:2] or ex[:2]
    s = " · ".join(pick)
    return s[:90] + ("…" if len(s) > 90 else "")


def main():
    posts = json.loads(RAW.read_text())
    ovr = json.loads(OVR.read_text()) if OVR.exists() else {}
    best, reviews = {}, {}
    for p in sorted(posts, key=lambda x: x["date"], reverse=True):
        cat = p["category"].replace("+", " ")
        if cat.startswith(SKIP_CAT) or SKIP_TITLE.search(p["title"]) or not p["places"]:
            continue
        pl = p["places"][0]
        try:
            lat, lng = float(pl["latitude"]), float(pl["longitude"])
        except (TypeError, ValueError):
            continue
        if not (33.0 <= lat <= 38.7 and 124.5 <= lng <= 131.9):  # 국내 지도: 해외 장소 제외
            continue
        pid = pl["placeId"] or p["logNo"]
        reviews[pid] = reviews.get(pid, 0) + 1
        if pid in best:
            continue
        text = p["title"] + " " + " ".join(p["excerpt"])
        if re.search(r"노트북", p["title"]):
            kind = "cafe"
        elif BAKERY.search(p["title"]):
            kind = "bakery"
        elif cat in ("서울 카페", "카페") or CAFE.search(p["title"]):
            kind = "cafe"
        else:
            kind = "food"
        m = re.match(r"(\d{4})\. (\d+)\. (\d+)", p["date"])
        best[pid] = {
            "id": pid, "name": pl["name"], "address": pl["address"], "lat": lat, "lng": lng,
            "placeId": pl["placeId"], "tel": pl["tel"], "kind": kind,
            "tags": [t for t, rx in TAGS if re.search(rx, text)],
            "region": region_of(pl["address"]), "title": p["title"], "url": p["url"],
            "date": f"{m[1]}-{int(m[2]):02d}-{int(m[3]):02d}" if m else "",
            "thumb": re.sub(r"type=w\d+\w*", "type=w2", p["thumb"]),  # blogthumb 은 w2 만 지원
             "summary": summarize(p),
            "honest": "내돈내산" in text, "category": cat,
        }
    for pid, p in best.items():
        p["reviews"] = reviews[pid]
        p.update(ovr.get(pid, {}))
    out = sorted(best.values(), key=lambda x: x["date"], reverse=True)
    (ROOT / "data" / "places.json").write_text(json.dumps(out, ensure_ascii=False, indent=1))
    (ROOT / "data" / "places.js").write_text(
        "window.PLACES = " + json.dumps(out, ensure_ascii=False, separators=(",", ":")) + ";\n")
    kinds = {}
    for p in out:
        kinds[p["kind"]] = kinds.get(p["kind"], 0) + 1
    print(f"장소 {len(out)}곳 (글 {len(posts)}개 중) · 종류 {kinds}")


if __name__ == "__main__":
    main()
