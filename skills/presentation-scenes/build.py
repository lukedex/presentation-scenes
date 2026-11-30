"""Pack a deck into one offline file.

Usage: python build.py <source.html> <output.html>
Every <script src="NAME"></script> in the source is replaced with the file's contents. NAME is looked for next to
the source first, then in this skill's folder and its vendor/ folder (deck.js, three.min.js).
"""
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent


def find(name, src_dir):
    for d in (src_dir, HERE, HERE / 'vendor'):
        p = d / name
        if p.is_file():
            return p
    return None


def main():
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    src, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
    html = src.read_text(encoding='utf-8')

    def inline(m):
        name = m.group(1)
        if '://' in name:
            return m.group(0)
        p = find(name, src.parent)
        if not p:
            sys.exit(f'Cannot find {name} (looked next to {src}, in {HERE} and {HERE / "vendor"})')
        body = p.read_text(encoding='utf-8').replace('</script', '<\\/script')
        return f'<script>/* {name} */\n{body}\n</script>'

    html = re.sub(r'<script src="([^"]+)"></script>', inline, html)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding='utf-8')
    print(f'Built {out} ({out.stat().st_size // 1024} KB). Opens offline by double-click. To preview it in a tool '
          f'that refuses large files, serve the folder: python -m http.server 8000 --directory "{out.parent}"')


if __name__ == '__main__':
    main()
