# Packs the colours that tanah.mjs painted: python3 scripts/peta/warna.py warna.raw public/peta/warna.webp
import sys
from PIL import Image
raw = open(sys.argv[1], 'rb').read(); n = round((len(raw) / 3) ** .5)
Image.frombytes('RGB', (n, n), raw).save(sys.argv[2], quality=82, method=6); print(sys.argv[2], n)
