# 찐해삐데이 맛집지도

블로그(blog.naver.com/jjinhabbyday)에 올린 맛집·카페를 지도에 찍고, 핀 → 카드 → **블로그 후기로 유입**시키는 정적 사이트입니다. 서버·DB 없이 파일만 올리면 돼요.

## 구조
```
index.html            화면
config.js             지도 키·초기 위치·블로그 주소
assets/               style.css, app.js(필터·카드·랜덤), map-adapter.js(OSM ↔ 네이버지도)
data/places.js        지도에 찍히는 장소 (자동 생성)
data/overrides.json   분류·요약 수정용 (선택)
scripts/              scrape_blog.py(수집) · build_places.py(변환)
update.sh             새 글 반영 한 방 명령
```

## 새 글 반영
```bash
./update.sh
```
블로그 글에 넣은 **네이버 장소 첨부**(주소·좌표 포함)를 그대로 읽습니다. 그래서 글 쓸 때 장소 첨부만 꼭 해두면 지도에 자동으로 생겨요.

## 분류가 마음에 안 들 때
`data/overrides.json` 에 장소 id(=네이버 placeId)로 덮어쓰기:
```json
{ "2086702176": { "kind": "food", "tags": ["카레", "혼밥"], "summary": "한 줄 소개를 직접 쓰기" } }
```
`kind`: `cafe` | `food` | `bakery`. 수정 후 `python3 -I scripts/build_places.py`.

## 지도 API
- 기본: **Leaflet + OpenStreetMap** — 키 없이 동작. 트래픽이 많아지면 OSM 타일 정책상 부담이 되므로 아래 네이버 지도 권장.
- **네이버 지도로 전환**: 네이버 클라우드 플랫폼 → Application 등록 → *Maps · Dynamic Map* 선택 → 서비스 URL에 배포 주소 등록 → Client ID를 `config.js` 의 `NAVER_MAP_CLIENT_ID` 에 입력. (키가 없거나 로드에 실패하면 자동으로 OSM으로 대체됩니다.)

## 댓글 켜기 (지도 안 댓글, Firebase Firestore 무료)
1. https://console.firebase.google.com → **프로젝트 추가** (Google Analytics는 꺼도 됨, 요금제는 무료 Spark 그대로)
2. **빌드 → Firestore Database → 데이터베이스 만들기** → 위치 `asia-northeast3 (서울)` → **프로덕션 모드**
3. **규칙** 탭에 [firestore.rules](firestore.rules) 내용을 붙여넣고 **게시**
4. **프로젝트 설정(톱니) → 일반 → 내 앱 → 웹(</>)** 앱 추가 → 보이는 `apiKey`, `projectId` 를 [config.js](config.js)의 `FIREBASE` 에 입력 후 push
- 키가 비어 있으면 댓글 영역은 숨겨집니다.
- 부적절한 댓글 삭제: Firestore Database → `comments` 컬렉션에서 해당 문서 삭제.
- 스팸 방어: 글자 수 제한(닉네임 필수, 2~100자), 20초 쿨다운, 봇용 숨김 입력칸, 서버 규칙(형식 검증, 수정·삭제 금지). 링크는 클릭되지 않는 일반 글자로만 표시됩니다.

## 배포 (무료)
폴더 전체를 GitHub Pages / Netlify Drop / Vercel 중 아무 데나 올리면 끝. 올린 주소를 **블로그 프로필·글 하단·인스타 링크**에 걸어주세요.

## 유입 늘리는 운영 팁
- 글 하단에 "🗺 이 가게 지도에서 보기 → `https://배포주소/#가게id`" 링크 (핀이 바로 열림).
- 글 쓸 때 태그를 맞추면 필터가 풍성해집니다: 제목·본문에 `노트북`, `혼밥`, `데이트`, `웨이팅`, `조용`, `통창뷰` 등.
