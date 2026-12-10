#!/usr/bin/env python3
"""찐해삐데이 블로그 전체 글을 수집해 data/posts_raw.json 으로 저장.

각 글에 삽입된 네이버 '장소' 모듈(se-placesMap)에서 이름·주소·위도·경도·placeId를 그대로 읽으므로
별도 지오코딩이 필요 없다. 이미 수집한 글은 건너뛰므로 다시 실행하면 새 글만 추가된다.
"""
import html, json, re, sys, time, urllib.parse, urllib.request
from pathlib import Path

BLOG = "jjinhabbyday"
OUT = Path(__file__).resolve().parent.parent / "data" / "posts_raw.json"
UA = {"User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36"}


def get(url):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read().decode("utf-8", "replace")


def list_posts():
    posts, page = [], 1
    while True:
        url = (f"https://blog.naver.com/PostTitleListAsync.naver?blogId={BLOG}"
               f"&currentPage={page}&categoryNo=0&countPerPage=30")
        txt = re.sub(r'\\(?!["\\/bfnrtu])', "", get(url))
        d = json.loads(txt, strict=False)
        batch = d.get("postList", [])
        if not batch:
            break
        posts += batch
        if len(posts) >= int(d["totalCount"]):
            break
        page += 1
        time.sleep(0.3)
    return posts


def parse_post(log_no):
    h = get(f"https://blog.naver.com/PostView.naver?blogId={BLOG}&logNo={log_no}"
            "&redirect=Dlog&widgetTypeCall=true&noTrackingCode=true&directAccess=false")
    g = lambda p: (re.search(p, h) or [None, ""])[1]
    title = html.unescape(g(r'og:title" content="([^"]*)"'))
    thumb = g(r'og:image" content="([^"]*)"')
    cat = urllib.parse.unquote(g(r'categoryName = "([^"]*)"'))
    date = g(r'se_publishDate[^>]*>([^<]*)<').strip()
    places = []
    for m in re.finditer(r"data-linktype=\"map\" data-linkdata='(\{.*?\})'", h, re.S):
        try:
            p = json.loads(m.group(1), strict=False)
        except json.JSONDecodeError:
            continue
        places.append({k: p.get(k, "") for k in
                       ("placeId", "name", "address", "latitude", "longitude", "tel")})
    # 본문 첫 문단 몇 개를 요약 재료로
    paras = [re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", "", x))).strip()
             for x in re.findall(r'<p class="se-text-paragraph[^>]*>(.*?)</p>', h, re.S)]
    paras = [p for p in paras if len(p) > 8 and "​" not in p[:1]]
    return {"logNo": log_no, "url": f"https://blog.naver.com/{BLOG}/{log_no}",
            "title": title, "category": cat, "date": date, "thumb": thumb,
            "places": places, "excerpt": paras[:6],
            "body": " ".join(paras)[:4000]}  # 본문 전체(태그·상황 분류용)


def main():
    OUT.parent.mkdir(exist_ok=True)
    done = {p["logNo"]: p for p in json.loads(OUT.read_text())} if OUT.exists() else {}
    listing = list_posts()
    print(f"블로그 글 {len(listing)}개 / 기수집 {len(done)}개", flush=True)
    for i, it in enumerate(listing, 1):
        if it["logNo"] in done and "body" in done[it["logNo"]]:  # 본문까지 수집된 글만 건너뜀
            continue
        try:
            done[it["logNo"]] = parse_post(it["logNo"])
        except Exception as e:  # 네트워크 오류는 건너뛰고 다음 실행에서 재시도
            print("실패", it["logNo"], e, file=sys.stderr)
            continue
        if i % 20 == 0:
            OUT.write_text(json.dumps(list(done.values()), ensure_ascii=False, indent=1))
            print(f"{i}/{len(listing)}", flush=True)
        time.sleep(0.3)
    OUT.write_text(json.dumps(list(done.values()), ensure_ascii=False, indent=1))
    print("완료", len(done))


if __name__ == "__main__":
    main()
