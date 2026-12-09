"""Genera la extensión instalable, con su propia copia offline del cuaderno."""
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

root = Path(__file__).resolve().parent
ext_dir = root / 'proyecto-frontend' / 'extension'
web_dir = root / 'proyecto-frontend' / 'web'
out_dir = root / 'dist'
out_dir.mkdir(exist_ok=True)

with ZipFile(out_dir / 'Extension-IA-con-Criterio.zip', 'w', ZIP_DEFLATED) as archive:
    for path in sorted(ext_dir.iterdir()):
        if path.is_file():
            archive.write(path, path.name)
    for path in sorted(web_dir.iterdir()):
        if path.is_file() and path.suffix != '.zip':
            archive.write(path, 'app/' + path.name)
