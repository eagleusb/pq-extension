"""Create a reproducible temporary Firefox extension from src/."""
import json
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile, ZipInfo

root = Path(__file__).resolve().parents[1]
source = root / "src"
version = json.loads((source / "manifest.json").read_text())["version"]
archive = root / "artifacts" / f"pq-extension-{version}.xpi"
archive.parent.mkdir(exist_ok=True)

with ZipFile(archive, "w") as package:
    for path in sorted(source.iterdir()):
        entry = ZipInfo(path.name)
        entry.external_attr = 0o100644 << 16
        package.writestr(entry, path.read_bytes(), compress_type=ZIP_DEFLATED)

print(archive)
