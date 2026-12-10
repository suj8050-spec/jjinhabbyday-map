#!/bin/zsh
# 새 블로그 글을 지도에 반영: 새 글만 수집 → 지도 데이터 재생성 → 파일 버전 갱신(캐시 방지)
cd "$(dirname "$0")" || exit 1
python3 -I scripts/scrape_blog.py && python3 -I scripts/build_places.py && python3 -I scripts/fetch_place_info.py && python3 -I scripts/build_places.py && python3 -I scripts/bump_version.py
echo "끝! 'python3 -m http.server 8765' 로 로컬 확인 후 git add/commit/push 로 올리세요."
