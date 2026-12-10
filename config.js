// ───────── 지도 설정 ─────────
// 비워 두면 → Leaflet + OpenStreetMap(키 불필요, 바로 동작)
// 네이버 지도를 쓰려면 → 네이버 클라우드 플랫폼(console.ncloud.com) > AI·NAVER API >
//   Application 등록 > "Maps - Dynamic Map" 선택, 서비스 URL에 배포 주소(예: https://내아이디.github.io) 등록
//   → 발급된 Client ID(ncpKeyId)를 아래에 붙여넣기
window.MAP_CONFIG = {
  NAVER_MAP_CLIENT_ID: "",
  BLOG_URL: "https://blog.naver.com/jjinhabbyday",
  BLOG_NAME: "찐해삐데이",
  CENTER: [37.5665, 126.9780], // 처음 보여줄 위치(서울시청)
  ZOOM: 11,
};
