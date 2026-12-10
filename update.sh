#!/bin/zsh
# 새 블로그 글을 지도에 반영: 새 글만 수집 → 지도 데이터 재생성
cd "$(dirname "$0")" || exit 1
python3 -I scripts/scrape_blog.py && python3 -I scripts/build_places.py
echo "끝! 'python3 -m http.server 8765' 로 로컬 확인 후 배포 폴더에 올리세요."
