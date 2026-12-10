#!/usr/bin/env python3
"""index.html 의 css/js/data 주소 뒤에 ?v=시각 을 붙여, 배포 후 브라우저가 옛 파일을 쓰지 않게 한다."""
import re, time
from pathlib import Path
p = Path(__file__).resolve().parent.parent / "index.html"
v = time.strftime("%Y%m%d%H%M%S")
h = p.read_text()
h = re.sub(r'((?:assets/[\w.-]+|config\.js|data/places\.js))(\?v=\d+)?(")', rf'\1?v={v}\3', h)
p.write_text(h)
print("버전", v)
