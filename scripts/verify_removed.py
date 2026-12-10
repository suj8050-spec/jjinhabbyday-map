"""data/removed.json 의 가게가 정말 없어졌는지 네이버 검색으로 다시 확인한다.
   1) 이름으로 검색해 나오는 네이버 플레이스 후보 중 같은 구(區)에 같은 이름이 있는지
   2) '이름 폐업' 검색 결과 제목에 폐업·폐점 언급이 있는지
   결과: data/verify_removed.json"""
import json, re, sys, time, random, urllib.request, urllib.parse, pathlib, importlib.util

ROOT = pathlib.Path(__file__).resolve().parent.parent
spec = importlib.util.spec_from_file_location("f", ROOT / "scripts" / "fetch_place_info.py")
F = importlib.util.module_from_spec(spec); spec.loader.exec_module(F)
UA = F.UA
OUT = ROOT / "data" / "verify_removed.json"
norm = lambda s: re.sub(r"[\s\-·()]", "", s or "").lower()


def search(q):
    u = "https://m.search.naver.com/search.naver?" + urllib.parse.urlencode({"query": q})
    return urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": UA}), timeout=20).read().decode("utf-8", "ignore")


def main():
    removed = json.load(open(ROOT / "data" / "removed.json"))
    posts = json.load(open(ROOT / "data" / "posts_raw.json"))
    info = {}
    for p in posts:
        for pl in p.get("places", []):
            info[str(pl.get("placeId"))] = pl
    res = json.load(open(OUT)) if OUT.exists() else {}
    for r in removed:
        if r["id"] in res:
            continue
        pl = info.get(r["id"], {})
        addr = pl.get("address", "")
        gu = (re.search(r"(\S+[구군시])\b", addr) or [None, ""])[1]
        base = norm(r["name"].split()[0])
        out = {"name": r["name"], "address": addr, "alive": [], "closed_mentions": []}
        try:
            h = search(r["name"])
            ids = list(dict.fromkeys(re.findall(r"m\.place\.naver\.com/(?:place|restaurant|cafe|bakery|hospital)/(\d+)", h)))[:4]
            for pid in ids:
                time.sleep(3 + random.random() * 2)
                try:
                    s = F.fetch(pid)
                except Exception:
                    continue
                b = (s or {}).get(f"PlaceDetailBase:{pid}") or {}
                nm, ad = b.get("name") or "", b.get("roadAddress") or b.get("address") or ""
                if base and base in norm(nm) and gu and gu in ad:
                    out["alive"].append({"id": pid, "name": nm, "address": ad})
            time.sleep(3 + random.random() * 2)
            h2 = search(r["name"] + " 폐업")
            for t in re.findall(r'"title":"([^"]{5,120})"', h2):
                if base in norm(t) and re.search(r"폐업|폐점|영업 ?종료|문 ?닫|문을 닫|이전", t):
                    out["closed_mentions"].append(t)
            out["closed_mentions"] = list(dict.fromkeys(out["closed_mentions"]))[:3]
        except Exception as e:
            print("오류", r["name"], str(e)[:50], flush=True)
            if "429" in str(e):
                time.sleep(240)
            continue
        res[r["id"]] = out
        OUT.write_text(json.dumps(res, ensure_ascii=False, indent=1))
        print(len(res), r["name"], "살아있음" if out["alive"] else "-", len(out["closed_mentions"]), flush=True)
        time.sleep(3 + random.random() * 2)
    print("완료", len(res))


main()
