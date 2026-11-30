"""Pack a deck into one offline file.

Usage: python build.py <source.html> <output.html>
1. Every <script src="NAME"></script> is replaced with the file's contents. NAME is looked for next to the source
   first, then in this skill's folder and its vendor/ folder (deck.js, moves.js, three.min.js).
2. Every string '@inline:PATH' (in quotes, anywhere in the page or its scripts) becomes a data: URL of that file,
   so logos, fonts and small videos travel inside the deck. PATH is relative to the source file.
3. Add --lite at the end for the lighter backup copy: each packed file NAME.ext is swapped for NAME-lite.ext when
   that file exists (models made with bake_export.py --lite, 720p clips).
"""
import base64
import mimetypes
import pathlib
import re
import sys

HERE = pathlib.Path(__file__).resolve().parent
TYPES = {'.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp',
         '.gif': 'image/gif', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf', '.otf': 'font/otf',
         '.mp4': 'video/mp4', '.webm': 'video/webm', '.glb': 'model/gltf-binary'}


def find(name, src_dir):
    for d in (src_dir, HERE, HERE / 'vendor'):
        p = d / name
        if p.is_file():
            return p
    return None


def main():
    args = [a for a in sys.argv[1:] if a != '--lite']
    lite = '--lite' in sys.argv[1:]
    if len(args) != 2:
        sys.exit(__doc__)
    src, out = pathlib.Path(args[0]), pathlib.Path(args[1])
    if src.resolve() == out.resolve():
        sys.exit('The output must be a different file from the source (the source would be overwritten).')
    html = src.read_text(encoding='utf-8')

    def inline_script(m):
        name = m.group(1)
        if '://' in name:
            return m.group(0)
        p = find(name, src.parent)
        if not p:
            sys.exit(f'Cannot find {name} (looked next to {src}, in {HERE} and {HERE / "vendor"})')
        body = p.read_text(encoding='utf-8').replace('</script', '<\\/script')
        return f'<script>/* {name} */\n{body}\n</script>'

    html = re.sub(r'<script\b[^>]*?\bsrc\s*=\s*["\']([^"\']+)["\'][^>]*>\s*</script>', inline_script, html, flags=re.I)
    for ext in re.findall(r'(?:src|href)\s*=\s*["\'](https?://[^"\']+)', html, flags=re.I):
        print(f'Warning: the deck still loads {ext} from the internet; it will not work offline.')

    def inline_file(m):
        q, rel = m.group(1), m.group(2)
        p = (src.parent / rel).resolve()
        if lite and p.with_name(p.stem + '-lite' + p.suffix).is_file():
            p = p.with_name(p.stem + '-lite' + p.suffix)
        if not p.is_file():
            print(f'Warning: @inline file not found, left as a path: {rel} (looked at {p})')
            return m.group(0)
        kind = TYPES.get(p.suffix.lower()) or mimetypes.guess_type(p.name)[0] or 'application/octet-stream'
        size = p.stat().st_size
        if size > 15 * 1024 * 1024:
            print(f'Warning: {rel} is {size // (1024 * 1024)} MB; keep big videos as separate files instead.')
        return q + f'data:{kind};base64,' + base64.b64encode(p.read_bytes()).decode('ascii') + q

    html, n = re.subn(r'(["\'])@inline:([^"\']+)\1', inline_file, html)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding='utf-8')
    print(f'Built {out} ({out.stat().st_size // 1024} KB, {n} file(s) packed in). Opens offline by double-click. To preview '
          f'it in a tool that refuses large files, serve the folder: python -m http.server 8000 --directory "{out.parent}"')


if __name__ == '__main__':
    main()
