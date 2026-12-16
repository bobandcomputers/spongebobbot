from pathlib import Path
import stat
import zipfile


root = Path(__file__).resolve().parent.parent
files = [root / name for name in (
    'index.js', 'package.json', 'package-lock.json', '.env.example', '.gitignore', 'README.md',
)]
for directory in ('src', 'test', 'scripts'):
    files.extend(sorted((root / directory).rglob('*')))

sources = []
for path in files:
    if path.is_symlink():
        raise SystemExit(f'Symlinks are not allowed: {path.relative_to(root)}')
    if path.is_dir():
        continue
    content = path.read_bytes()
    content.decode('utf-8')
    if b'\0' in content:
        raise SystemExit(f'Binary file is not allowed: {path.relative_to(root)}')
    sources.append((path.relative_to(root).as_posix(), content))

total = sum(len(content) for _, content in sources)
if len(sources) > 200 or total > 5_000_000:
    raise SystemExit(f'Hosting limit exceeded: {len(sources)} files, {total} bytes')

target = root / 'spongebobbot.zip'
with zipfile.ZipFile(target, 'w', compression=zipfile.ZIP_DEFLATED) as archive:
    for name, content in sources:
        entry = zipfile.ZipInfo(name)
        entry.create_system = 3
        entry.external_attr = (stat.S_IFREG | 0o644) << 16
        entry.compress_type = zipfile.ZIP_DEFLATED
        archive.writestr(entry, content)

with zipfile.ZipFile(target) as archive:
    assert archive.testzip() is None
    assert '.env' not in archive.namelist()
    assert all(not name.startswith('node_modules/') for name in archive.namelist())

print(f'{target.name}: {len(sources)} UTF-8 source files, {total:,} bytes uncompressed, {target.stat().st_size:,} bytes zipped')
