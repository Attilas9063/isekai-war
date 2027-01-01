"""重新產生只含遊戲用字的字型。用法：python3 tools/subset-font.py（需 fonttools、brotli）"""
import glob, subprocess
from fontTools.ttLib import TTFont
files = glob.glob('src/*.ts') + glob.glob('src/*/*.ts') + glob.glob('src/data/*.json')
chars = {c for f in files for c in open(f, encoding='utf-8').read() if c.isprintable()} | set(map(chr, range(32, 127)))
src = 'node_modules/@fontsource/noto-serif-tc/files/noto-serif-tc-chinese-traditional-700-normal.woff2'
subprocess.run(['pyftsubset', src, '--text=' + ''.join(sorted(chars)), '--flavor=woff2', '--output-file=src/ui/serif.woff2'], check=True)
print('缺字：', ''.join(sorted(c for c in chars if ord(c) not in TTFont('src/ui/serif.woff2').getBestCmap())))
