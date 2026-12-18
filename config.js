// ───────── 지도 설정 ─────────
// 우선순위: 카카오맵 → 네이버 지도 → OSM. 키를 넣은 것 중 앞선 지도가 쓰입니다.
//
// 비워 두면 → Leaflet + OpenStreetMap(키 불필요, 바로 동작)
// 네이버 지도를 쓰려면 → 네이버 클라우드 플랫폼(console.ncloud.com) > AI·NAVER API >
//   Application 등록 > "Maps - Dynamic Map" 선택, 서비스 URL에 배포 주소(예: https://내아이디.github.io) 등록
//   → 발급된 Client ID(ncpKeyId)를 아래에 붙여넣기
// 카카오맵을 쓰려면 → developers.kakao.com > 내 애플리케이션 > 앱 만들기 >
//   앱 키의 "JavaScript 키" 복사 + 플랫폼(Web)에 사이트 도메인 등록 + (제품 설정) 카카오맵 "사용 설정 ON"
// 지도 안 댓글(Firebase Firestore): README 의 "댓글 켜기" 참고. 비우면 댓글 영역이 숨겨집니다.
window.MAP_CONFIG = {
  FIREBASE: { projectId: "jjinhabbyday-map", apiKey: "AIzaSyB56jyOWZmEBc0wmXGdpu1WDHMpFv8DmI0" },
  KAKAO_JS_KEY: "ccdb4e520864425248f4422b9fb6ca9b",
  NAVER_MAP_CLIENT_ID: "",
  GA_MEASUREMENT_ID: "G-ZFP53C558R", // GA4 측정 ID (예: G-XXXXXXXXXX). 비우면 분석이 꺼집니다
  BLOG_URL: "https://blog.naver.com/jjinhabbyday",
  BLOG_NAME: "찐해삐데이",
  CENTER: [37.5665, 126.9780], // 처음 보여줄 위치(서울시청)
  ZOOM: 11,
};
