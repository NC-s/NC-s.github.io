"""Offline release checks for the site and an optional profile checkout."""
import argparse
import base64
import hashlib
import html
import json
import os
import posixpath
import re
import struct
import subprocess
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse, unquote

ROOT = Path(__file__).resolve().parents[1]
CHECKS = {
    'email': r'(?i)[\w.+-]+@[\w.-]+\.[a-z]{2,}',
    'phone': r'(?<![\w.#])(?:\+?852[ -]?)?[2356789]\d{3}[ -]\d{4}(?!\w)|\+852[ .-]?\d{4}[ .-]?\d{4}\b|(?:tel|mailto):',
    'phone number': r'(?i)(?:phone|tel(?:ephone)?|mobile|電話|手機號碼)\s*[:=]\s*["\x27]?\+?[\d -]{8,}',
    'credential pattern': r'(?i)(?:api[_-]?key|access[_-]?token|client[_-]?secret|password)\s*[:=]\s*["\x27][^"\x27\s]{8,}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-|AKIA|ASIA)[a-z0-9_-]{16,}',
    'internal address': r'(?i)//[a-z0-9_.-]+\.(?:local|internal|lan|corp)\b|(?<![\w.])(?:10\.\d{1,3}|192\.168|172\.(?:1[6-9]|2\d|3[01]))(?:\.\d{1,3}){2}\b',
    'local path': r'(?i)(?:[a-z]:[\\/]+(?:users|work)[\\/]|/(?:users|workspace|home)/[^/\s]+/)',
}
HOSTS = {'nc-s.github.io','www.w3.org','github.com','raw.githubusercontent.com'}
URLS = r'https?://[^\s"<>)(\x27\x60]+'


def snapshot(root, staged=False):
    out = {}
    if staged:
        def git(*args):
            return subprocess.check_output(['git', *args], cwd=root)
        for record in filter(None, git('ls-files', '-s', '-z').split(b'\x00')):
            meta, key = record.split(b'\t', 1)
            mode, sha, stage = meta.split()
            if mode not in (b'100644', b'100755') or stage != b'0':
                raise ValueError('unsupported index entry')
            out[key.decode()] = git('cat-file','blob',sha.decode())
        return out
    for p in root.rglob('*'):
        rel = p.relative_to(root)
        if rel.parts[0] == '.git':
            continue
        if p.is_symlink():
            raise ValueError('symlinks are not accepted')
        if p.is_file():
            out[rel.as_posix()] = p.read_bytes()
    return out


def png(data):
    if not data.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError('invalid PNG')
    pos = 8
    while pos + 12 <= len(data):
        length, kind = struct.unpack_from('>I4s', data, pos)
        pos += length + 12
        if kind not in (b'IHDR', b'PLTE', b'IDAT', b'IEND', b'tRNS', b'pHYs', b'sRGB', b'sBIT', b'gAMA'):
            raise ValueError('unreviewed PNG metadata')
        if kind == b'IEND' and pos == len(data):
            return
    raise ValueError('unexpected PNG data')


class Markup(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs, self.ids = [], set()

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if 'id' in d:
            if d['id'] in self.ids:
                raise ValueError('duplicate id')
            self.ids.add(d['id'])
        for key in ('href','src','poster','srcset'):
            if d.get(key):
                self.refs.append(d[key].split(' ')[0] if key == 'srcset' else d[key])
        if d.get('property') == 'og:image':
            self.refs.append(d['content'])


def destination(name, link, site, profile):
    if link.startswith(('data:', '#')):
        return
    u = urlparse(link)
    path = unquote(u.path)
    parts = path.strip('/').split('/')
    if u.netloc:
        if name.endswith('.md') and u.netloc in ('127.0.0.1:8080','localhost:8080'):
            return
        if u.netloc not in HOSTS or u.username:
            raise ValueError('unapproved host')
        if u.netloc == 'www.w3.org':
            return
        if u.netloc in ('github.com','raw.githubusercontent.com'):
            if parts[0] != 'NC-s' or len(parts)>1 and parts[1] not in ('NC-s','NC-s.github.io'):
                raise ValueError('unapproved repository')
            if len(parts) < 3:
                return
            target = site if parts[1]=='NC-s.github.io' else profile
            offset = 4 if parts[2] in ('blob','tree') else 3
            if target is not None and '/'.join(parts[offset:]) not in target:
                raise ValueError('stale repository link')
            return
        dest = path.lstrip('/')
    else:
        if u.scheme:
            raise ValueError('unexpected link')
        dest = posixpath.join(posixpath.dirname(name),path) if not path.startswith('/') else path[1:]
    key = posixpath.normpath(dest or '.')
    if key == '.':
        key = 'index.html'
    if key not in site and key+'/index.html' not in site:
        raise ValueError('missing local page or asset')


def review(name, data, digest, site, profile, banned):
    if name.endswith(('.svg','.png','.woff')):
        if hashlib.sha256(data).hexdigest() != digest:
            raise ValueError('changed artwork needs visual review')
        if name.endswith('.png'):
            return png(data)
        if name.endswith('.woff'):
            return
    elif not name.endswith(('.md','.js','.cjs','.css','.html','.py','.json')) and name not in ('.nojekyll','.githooks/pre-commit'):
        raise ValueError('unexpected format')
    raw = data.decode('utf-8')
    if name.endswith('.svg'):
        parsed = ET.fromstring(raw)
        if any(el.tag.split('}')[-1] in ('metadata','script','foreignObject') for el in parsed.iter()):
            raise ValueError('SVG metadata or script')
        for b64 in re.findall(r'data:image/png;base64,([a-zA-Z0-9+/=]+)',raw):
            png(base64.b64decode(b64, validate=True))
        raw = ' '.join(parsed.itertext())
    if name.endswith('.json'):
        return
    for title, pattern in CHECKS.items():
        if re.search(pattern,raw):
            raise ValueError(title)
    text = html.unescape(unquote(raw)).casefold()
    if any(re.search(r'(?<!\w)' + re.escape(phrase) + r'(?!\w)', text) for phrase in banned):
        raise ValueError('excluded phrase')
    refs = re.findall(URLS,raw)
    if name.endswith(('.html','.md')):
        m = Markup()
        m.feed(raw)
        refs.extend(m.refs)
    if name.endswith('.md'):
        refs.extend(re.findall(r'\]\(([^\s\)]+)\)',raw))
    if name.endswith(('.html','.js')):
        refs.extend(re.findall(r'''(?:from\s+|import\s*\()\s*["'](\.[^"']+)["']''',raw))
    if name.endswith('.css'):
        refs.extend(re.findall(r'''url\(["']?(\.[^"')]+)''',raw))
    for link in set(refs):
        destination(name, link, site, profile)


def run():
    args = argparse.ArgumentParser()
    args.add_argument('--profile', type=Path)
    args.add_argument('--staged', action='store_true')
    opts = args.parse_args()
    site = snapshot(ROOT, opts.staged)
    profile = snapshot(opts.profile) if opts.profile else None
    manifest = json.loads(site['tools/public.json'])
    banned = []
    if exclusions := os.environ.get('PORTFOLIO_EXCLUSIONS'):
        banned = [s.strip().casefold() for s in Path(exclusions).read_text(encoding='utf-8').splitlines() if s.strip()]
    failed = False
    for section, files in [('site',site), ('profile',profile)]:
        if files is None:
            continue
        expected = manifest[section]
        if set(expected) != set(files):
            print(section, 'has an unexpected or missing file. Review the manifest.')
            failed = True
        for name in sorted(set(expected) & set(files)):
            try:
                review(name,files[name],expected[name],site,profile,banned)
            except Exception as exc:
                reason = str(exc) if type(exc) is ValueError else 'invalid file'
                print(section, name, reason)
                failed = True
        print(section, len(files), 'files checked')
    if failed:
        raise SystemExit(1)


if __name__ == '__main__':
    try:
        run()
    except Exception:
        raise SystemExit('Review failed. Check the manifest, exclusions file and checkout.') from None
