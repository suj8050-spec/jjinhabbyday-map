#!/usr/bin/env python3
"""data/posts_raw.json → data/places.js (+ places.json)

- 뷰티·헬스·숙소·리빙 글은 제외하고 맛집/카페류만 남긴다.
- 같은 장소(placeId)를 여러 글에서 다뤘으면 가장 최근 글을 대표로 쓰고 후기 수(reviews)를 센다.
- kind(카페/맛집/빵집)·tags·region·summary 는 제목과 본문 앞부분에서 규칙으로 뽑는다.
  → 마음에 안 드는 분류는 data/overrides.json 에 {"장소id": {"kind": "...", "tags": [...], "summary": "..."}} 로 덮어쓸 수 있다.
"""
import html, json, re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "posts_raw.json"
OVR = ROOT / "data" / "overrides.json"

SKIP_CAT = ("뷰티", "리빙", "블챌", "왓츠인마이블로그", "여행")
SKIP_TITLE = re.compile(r"\d박 ?\d일|일차|미용실|헬스|PT\b|속눈썹|호텔|숙소|염색|네일|피부|왁싱")
BAKERY = re.compile(r"카스테라|꽈배기|요거트|빵|베이글|스콘|크루아상|소금빵|타르트|구움과자|케이크|머랭|국화빵|도넛|마카롱")
CAFE = re.compile(r"카페|커피|라떼|디저트")
# 음식 종류: 제목에서 먼저 찾고, 없으면 본문 앞부분에서 찾는다. (위에서부터 먼저 맞는 것)
CUISINE = [
    ("일식", r"일식|돈부리|가츠|카츠|스시|초밥|라멘|우동|소바|오마카세|이자카야|텐동|규동|사케동|스프카레|야키|꼬치|일본|돈까스|돈카츠|샤브|나베|연어|사시미|회덮밥|물회|덮밥|오뎅"),
    ("중식", r"홍콩|도삭면|중식|중국|대만|탄탄면|마라|짜장|짬뽕|탕수육|딤섬|훠궈|양꼬치|마라탕"),
    ("아시안", r"베트남|쌀국수|태국|팟타이|분짜|똠얌|인도|아시안|웨스턴|멕시|타코|네팔|에베레스트|커리|사마르칸트"),
    ("주점", r"에일|술집|주점|맥주|호프|포차|막걸리|이자카야|와인바"),
    ("양식", r"양식|파스타|피자|스테이크|햄버거|버거|리조또|브런치|샐러드|함박|화덕|샌드위치|이탈리|프렌치|오므라이스|함바그|포케|뇨끼|스페인|수플레|오믈렛|레스토랑|그릭"),
    ("한식", r"한식|국밥|찌개|순두부|냉면|비빔밥|곰탕|칼국수|삼겹|고기|갈비|구이|보쌈|족발|막국수|백반|전골|죽\b|국수|누룽지|한정식|뚝배기|분식|떡볶이|김밥|순대|설렁탕|장어|닭|해장|찜|탕\b|밥상|정식|쭈꾸미|불백|흑돼지|해녀|김가네|제육|볶음|민어|만두|밥상"),
]
TAGS = [
    ("노트북", r"노트북|작업하기|작업 ?하기|공부하기|콘센트|독서"),
    ("커피", r"원두|로스팅|로스터|핸드드립|스페셜티|산미|바리스타|커피 ?맛집|커피 ?강추|커피가 ?(?:맛있|진하|고소|일품|좋)|커피 ?(?:전문|퀄리티)"),
    ("디저트", r"디저트|케이크|스콘|타르트|구움과자|마들렌|크루아상|빙수|쿠키|푸딩|와플"),
    ("뷰·감성", r"통창|뷰가|숲 ?뷰|숲길|감성|인테리어|분위기|루프탑|테라스|한옥"),
    ("혼밥", r"혼밥|혼자 (?:먹|가|오|방문|식사|왔|갔)|1인 ?(?:석|식사|메뉴|손님|샤브|세트)|혼술|카운터석|바 ?좌석"),
    ("모임·회식", r"회식|모임|단체석|단체 ?(?:예약|손님|이용)|룸 ?(?:석|예약|있|완비)|별실|프라이빗|상견례|가족 ?(?:외식|식사|모임)|송년회|워크샵"),
    ("데이트", r"데이트|소개팅|기념일|프로포즈|분위기 ?(?:좋|맛집|있)"),
    ("웨이팅", r"줄 ?(?:을 )?서|오픈런|웨이팅 ?(?:이 ?)?(?:있|길|많|필수|\d|했|해서)|웨이팅 ?(?:\d)"),
    ("조용한", r"조용|한적|여유|잔잔|쾌적"),
    ("선물", r"선물"),
    ("가성비", r"가성비|저렴|합리적|착한 ?가격|만 ?원 ?(?:대|이하|으로|에)"),
    ("반려견", r"상주견|강아지|댕댕|반려"),
]


# 본문 전체에서 찾으면 거의 모든 글에 걸리는 태그는 제목·앞부분만 본다
HEAD_ONLY = {"디저트", "뷰·감성", "조용한", "선물", "반려견"}


# 종류별로 보여줄 태그만 남긴다 (예: 카페에 혼밥·회식 태그는 의미 없음)
TAGS_FOR = {
    "cafe": {"노트북", "커피", "디저트", "뷰·감성", "조용한", "반려견"},
    "food": {"혼밥", "모임·회식", "데이트", "가성비", "웨이팅", "조용한", "뷰·감성"},
    "bakery": {"웨이팅", "선물", "디저트", "가성비"},
}


def cuisine_of(title: str, body: str) -> str:
    for text in (title, body):
        for name, rx in CUISINE:
            if re.search(rx, text):
                return name
    return "기타"


# 한국 시·도만 인정(해외 주소 제외) + '서울 외' 묶음
GROUP = {
    "서울특별시": "서울", "경기도": "경기·인천", "인천광역시": "경기·인천",
    "제주특별자치도": "제주", "강원특별자치도": "강원", "강원도": "강원",
    "전라남도": "전라", "전북특별자치도": "전라", "전라북도": "전라", "광주광역시": "전라",
    "경상남도": "경상", "경상북도": "경상", "부산광역시": "경상", "대구광역시": "경상", "울산광역시": "경상",
    "충청북도": "충청·대전", "충청남도": "충청·대전", "대전광역시": "충청·대전", "세종특별자치시": "충청·대전",
}


# 일본(해외) 장소: 주소의 영문 도시명으로 도시·묶음을 정한다
JP_CITY = [("Tokyo", "도쿄", "도쿄"), ("Saitama", "사이타마", "도쿄"), ("Kyoto", "교토", "간사이"), ("Osaka", "오사카", "간사이"),
           ("Hyogo", "고베", "간사이"), ("Kobe", "고베", "간사이"), ("Fukuoka", "후쿠오카", "규슈"), ("Oita", "유후인", "규슈")]


def jp_of(addr: str):
    if not re.search(r"일본|Japan", addr or ""):
        return None
    for k, city, grp in JP_CITY:
        if k in addr:
            return city, grp
    return None


def jp_name(name: str, title: str) -> str:
    """구글 주소 그대로 들어온 이름(번지·우편번호)은 글 제목에서 가게 이름을 뽑는다."""
    n = html.unescape(name or "")
    n = re.sub(r"(?<=[가-힣])\s*(?=[A-Z]{3,}\b).*$", "", n) if len(n) > 24 else n
    if not re.search(r"Chome|chōme|〒|^\d|^일본|^\w{1,3}$", n):
        return n
    t = re.sub(r"^\s*(\[[^\]]*\]\s*)+", "", html.unescape(title))
    q = re.search(r"['‘’\"]([^'‘’\"]{2,40})['‘’\"]", t)  # 제목에 '가게이름'처럼 따옴표로 묶여 있으면 그걸 쓴다
    if q:
        t = q.group(1)
    t = re.split(r"\s*[\(（|｜]\s*|\s+-\s+", t)[0].strip()
    t = re.sub(r"(?<=[가-힣])\s*(?=[A-Z]{3,}\b).*$", "", t) if len(t) > 24 else t
    return t or n


def jp_summary(summary, title):
    """일본 글은 본문 첫머리가 주소('위치: …')인 경우가 있어서, 그럴 땐 글 제목을 한 줄 소개로 쓴다."""
    if summary and not re.match(r"\s*위치|일본\s*〒", summary) and not re.search(r"Chome|〒", summary):
        return summary
    t = re.sub(r"^\s*(\[[^\]]*\]\s*)+", "", html.unescape(title))
    t = re.sub(r"\s*[\(（][^\)）]*[\)）]?\s*$", "", t).strip(" |｜-")
    return t[:40]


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


def revisit_of(body: str):
    """글머리 요약의 '재방문 의사' 표시를 읽는다: 100% 같은 숫자, 또는 ⭕/🙆(있음)·❌/🙅(없음)."""
    m = re.search(r"재방문 ?의사 ?:? ?(\d{1,5}) ?%", body)
    if m:
        return {"pct": int(m.group(1))}
    m = re.search(r"재방문 ?의사 ?:? ?(⭕|🙆|❌|🙅)", body)
    if m:
        return {"yes": m.group(1) in ("⭕", "🙆")}
    return None


TIME = re.compile(r"\d{1,2} ?: ?\d{2}|\d{1,2}시 ?(?:~|-|부터)")
INFO_LINE = re.compile(r"^(?:[\W_]*)(영업 ?시간|화장실|위치 ?정보|주차|재방문|휴무|휴일|브레이크|라스트|웨이팅|주소|전화|메뉴 ?가격)")
MENU_KEY = re.compile(r"추천|필수|강추|시그니처|인기|대표|꼭 ?(?:먹|드)|맛있는|메뉴")
PROVINCE = r"(?:서울|경기|인천|부산|대구|대전|광주|울산|세종|강원|충북|충남|전북|전남|경북|경남|제주)"


def check_lines(post):
    ex = [e for e in post["excerpt"] if e != post["title"] and not e.startswith(post["title"][:12])]
    checks = [re.sub(r"^[✔✅☑️•\-\s]+", "", e) for e in ex if re.match(r"^[✔✅☑]", e) and not TIME.search(e)]
    plain = [e for e in ex if not INFO_LINE.match(e) and not TIME.search(e) and len(e) >= 8]
    return checks, plain


def cut(s, n=90):
    return s[:n] + ("…" if len(s) > n else "")


KEY = re.compile(r"추천|강추|유명|시그니처|대표|맛집|전문|성지|인기|필수")


def summarize(post, pick_line=None) -> str:
    """가게 한 줄 평: ✔ 요약 중 핵심 단어(추천·유명·맛집…)가 든 짧은 줄 가운데 가장 정보가 많은 것. 없으면 첫 줄."""
    checks, plain = check_lines(post)
    cands = [c for c in checks if not INFO_LINE.match(c)] or plain
    keyed = [c for c in cands if KEY.search(c) and len(c) <= 34]
    best = max(keyed, key=len) if keyed else (cands[0] if cands else "")
    return cut(best, 36)


def pick_of(post):
    """추천 메뉴·가장 큰 특징 한 줄: ✔ 요약 중 '추천/필수/시그니처…'가 든 줄, 없으면 본문의 '추천 메뉴: ○○'."""
    checks, _ = check_lines(post)
    for c in checks:
        if MENU_KEY.search(c) and not INFO_LINE.match(c):
            return c
    m = re.search(r"(?:추천 ?메뉴|대표 ?메뉴|시그니처(?: ?메뉴)?|인기 ?메뉴)\s*[:：]\s*([^.\n!?✔]{2,40})", post.get("body", ""))
    return m.group(1).strip() if m else None


def hours_text(body):
    """네이버에 영업시간이 없는 가게: 블로그 글 머리 요약에서 시간을 뽑는다."""
    m = re.search(r"영업 ?시간 ?[:：]? ?([^\n]{3,60}?)(?= ?(?:화장실|위치|주차|재방문|휴무|$))", body[:600])
    if m and re.search(r"\d{1,2}:\d{2}", m.group(1)):
        return m.group(1).strip()
    m = re.search(r"재방문 ?의사 ?(?:\d+|\.+) ?% ?([^\n]{4,70}?) ?(?=" + PROVINCE + r" )", body[:700])
    if m and re.search(r"\d{1,2}:\d{2}", m.group(1)):
        return m.group(1).strip()
    return None


POS = re.compile(r"재방문|또 (?:가|오|방문|먹)|다시 (?:가|오|방문|먹)|단골|강추|인생|최고|맛있|맛집|추천|만족|좋았|훌륭|감동|반했")
NEG = re.compile(r"아쉬|별로|실망|비추|굳이|그저 그|평범|불친절|비싸|후회")


def revisit_pct(post):
    """글 머리에 '재방문 의사'를 적어 둔 곳은 그 값을 쓰고, 없는 곳은 글의 분위기로 추정한다."""
    r = revisit_of(post.get("body", ""))
    if r:
        return r.get("pct") if "pct" in r else (100 if r["yes"] else 0), False
    b = post.get("body", "")
    pos, neg = len(POS.findall(b)), len(NEG.findall(b))
    v = 70 + 3 * min(pos, 10) - 10 * min(neg, 3)
    return max(40, min(100, int(round(v / 5.0)) * 5)), True


def load_info():
    f = Path(__file__).resolve().parent.parent / "data" / "place_info.json"
    return json.loads(f.read_text()) if f.exists() else {}


def load_cat():
    """네이버 플레이스 업종·메뉴(검색 분류용). scripts/fetch_naver_category.py 로 받는다."""
    f = Path(__file__).resolve().parent.parent / "data" / "place_cat.json"
    return json.loads(f.read_text()) if f.exists() else {}


def main():
    INFO = load_info()
    NCAT = load_cat()
    RMF = Path(__file__).resolve().parent.parent / "data" / "removed.json"
    REMOVED = {r["id"] for r in json.loads(RMF.read_text())} if RMF.exists() else set()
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
        group = GROUP.get(pl["address"].split()[0] if pl["address"] else "")
        jp = None if group else jp_of(pl["address"])
        if jp:
            group = jp[1]
            if not (24.0 <= lat <= 46.0 and 122.0 <= lng <= 146.0):
                continue
        elif not group:  # 한국·일본 주소가 아니면 제외
            continue
        elif not (33.0 <= lat <= 38.7 and 124.5 <= lng <= 131.9):  # 국내 장소 좌표 검사
            continue
        pid = pl["placeId"] or p["logNo"]
        reviews[pid] = reviews.get(pid, 0) + 1
        if pid in best:
            continue
        head = p["title"] + " " + " ".join(p["excerpt"])
        text = head + " " + p.get("body", "")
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
            "id": pid, "name": (jp_name(pl["name"], p["title"]) if jp else pl["name"]), "address": pl["address"], "lat": lat, "lng": lng,
            "placeId": pl["placeId"], "tel": pl["tel"], "kind": kind,
            "cuisine": cuisine_of(p["title"], " ".join(p["excerpt"])) if kind == "food" else "",
            "tags": [t for t, rx in TAGS if t in TAGS_FOR[kind] and re.search(rx, head if t in HEAD_ONLY else text)],
            "region": jp[0] if jp else region_of(pl["address"]),
            "area": "서울" if group == "서울" else "일본" if jp else "서울 외", "group": group, "title": p["title"], "url": p["url"],
            "date": f"{m[1]}-{int(m[2]):02d}-{int(m[3]):02d}" if m else "",
            "thumb": re.sub(r"type=w\d+\w*", "type=w2", p["thumb"]),  # blogthumb 은 w2 만 지원
             "summary": jp_summary(summarize(p, pick_of(p)), p["title"]) if jp else summarize(p, pick_of(p)), "pick": cut(pick_of(p) or "", 60) or None,
            "hoursText": None if (INFO.get(str(pid)) or {}).get("hours") else hours_text(p.get("body", "")),
            "hours": (INFO.get(str(pid)) or {}).get("hours", []), "subway": (INFO.get(str(pid)) or {}).get("subway", []),
            "honest": "내돈내산" in text, "revisit": {"pct": min(100, revisit_pct(p)[0]), "est": revisit_pct(p)[1]}, "category": cat,
            "cat": (NCAT.get(str(pl["placeId"])) or {}).get("cat", ""), "menus": (NCAT.get(str(pl["placeId"])) or {}).get("menus", []),
        }
    for pid in list(best):
        if str(pid) in REMOVED:
            del best[pid]
    SUMF = Path(__file__).resolve().parent.parent / "data" / "summaries.json"
    SUMS = json.loads(SUMF.read_text()) if SUMF.exists() else {}  # 한 줄 소개(본문을 읽고 다시 쓴 것)
    WHO = ("혼밥", "데이트", "모임·회식")  # 나 혼자 / 둘이서 / 여럿이서: 가게당 하나만
    WHO_RX = dict(TAGS)
    for pid, p in best.items():
        p["reviews"] = reviews[pid]
        if p["kind"] == "food" and any(t in p["tags"] for t in WHO):
            body = p["title"] + " " + next((x.get("body", "") for x in posts if x.get("url") == p["url"]), "")
            sc = {t: len(re.findall(WHO_RX[t], body)) for t in WHO if t in p["tags"]}
            top = max(sc.values())
            cand = [t for t in sc if sc[t] == top]
            if len(cand) > 1:  # 동점이면 음식 종류로 정한다
                pref = "혼밥" if p["cuisine"] in ("일식", "아시안", "간식") else "모임·회식" if p["cuisine"] in ("한식", "주점", "중식") else "데이트"
                cand = [pref] if pref in cand else cand[:1]
            p["tags"] = [t for t in p["tags"] if t not in WHO] + cand
        if SUMS.get(str(pid)):
            p["summary"] = SUMS[str(pid)]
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
