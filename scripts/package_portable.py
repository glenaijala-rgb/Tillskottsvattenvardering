"""Package an existing PyInstaller onedir build, excluding every user's data."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import zipfile

root = Path(__file__).resolve().parents[1]
version = (root / "VERSION").read_text().strip()
parser = argparse.ArgumentParser()
parser.add_argument("build", type=Path, help="PyInstaller dist/Tillskottsvattenvardering")
parser.add_argument("output", type=Path)
args = parser.parse_args()
args.output.mkdir(parents=True, exist_ok=True)
folder = args.output / f"Tillskottsvattenvardering-v{version}"
if folder.exists():
    raise SystemExit("Leveransmappen finns redan. Välj en ny mapp; befintliga projekt får inte skrivas över.")
if not (args.build / "Tillskottsvattenvardering.exe").is_file():
    raise SystemExit("Bygg först den fristående exe-filen.")
for path in args.build.rglob("*"):
    if path.is_file() and (path.suffix.lower() in {".sqlite3", ".sqlite", ".db", ".tsvanalys", ".bak"} or "data" in path.relative_to(args.build).parts[:1]):
        raise SystemExit("Byggmappen innehåller användardata. Paketet avbröts.")
shutil.copytree(args.build, folder)
shutil.copy2(root / "docs/STARTA_PORTABEL.md", folder / "LAS_MIG.txt")
shutil.copy2(root / f"docs/VERSION_{version}.md", folder / f"Nyheter-{version}.txt")
archive = args.output / f"Tillskottsvattenvardering-v{version}-Windows.zip"
hashes = {}
with zipfile.ZipFile(archive, "w", zipfile.ZIP_DEFLATED) as z:
    for path in sorted(folder.rglob("*")):
        if path.is_file():
            name = path.relative_to(args.output).as_posix()
            z.write(path, name)
            hashes[name] = hashlib.sha256(path.read_bytes()).hexdigest()
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
    assert all(hashlib.sha256(z.read(name)).hexdigest() == value for name, value in hashes.items())
manifest = dict(version=version, archive=archive.name, sha256=hashlib.sha256(archive.read_bytes()).hexdigest(), files=hashes)
(args.output / f"manifest-v{version}.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
print(f"Verifierat {len(hashes)} filer. Paket: {archive}")
