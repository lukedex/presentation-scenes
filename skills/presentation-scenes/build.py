"""Pack three.js into a scene page so it opens offline as one file.

Usage: python build.py <source.html> <output.html>
The source loads three.js with <script src="three.min.js"></script>; that tag is replaced with the
library from vendor/three.min.js (three.js r128, MIT licence).
"""
import pathlib
import sys

TAG = '<script src="three.min.js"></script>'
HERE = pathlib.Path(__file__).resolve().parent


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    html = src.read_text(encoding='utf-8')
    if TAG not in html:
        sys.exit(f'No {TAG} in {src}')
    three = (HERE / 'vendor' / 'three.min.js').read_text(encoding='utf-8').replace('</script', '<\\/script')
    html = html.replace(TAG, '<script>/* three.js r128, MIT licence, packed in so the page works offline */\n'
                        + three + '\n</script>')
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding='utf-8')
    kb = out.stat().st_size // 1024
    print(f'Built {out} ({kb} KB). Opens offline by double-click. To preview it in a tool that refuses large files, '
          f'serve the folder: python -m http.server 8000 --directory "{out.parent}"')


if __name__ == '__main__':
    main()
