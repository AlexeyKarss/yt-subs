"""Build a load-unpacked ZIP from extension/ only, with a SHA-256 inventory."""
from pathlib import Path
import hashlib
import json
import zipfile

ALLOWED = frozenset({"manifest.json", "background.js", "core.js", "page-bridge.js", "content.js",
                     "appearance.js", "popup.html", "popup.css", "popup.js", "README.md"})


def build(source, target, license_file):
    """Fail closed on unexpected files, directories and symlinks, including secret files."""
    entries = list(source.iterdir())
    if {p.name for p in entries} != ALLOWED:
        raise ValueError("Unexpected or missing extension files")
    if any(p.is_symlink() or not p.is_file() for p in entries) or license_file.is_symlink():
        raise ValueError("Links and directories are forbidden in the extension package")
    files = {p.name: p.read_bytes() for p in entries}
    files["LICENSE"] = license_file.read_bytes()
    for body in files.values():
        body.decode("utf-8")
    inventory = {name: hashlib.sha256(body).hexdigest() for name, body in sorted(files.items())}
    target.mkdir(exist_ok=True)
    with zipfile.ZipFile(target / "youtube-subtitle-sync.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        for name, body in sorted(files.items()):
            info = zipfile.ZipInfo(name, (2020, 1, 1, 0, 0, 0))
            info.compress_type = zipfile.ZIP_DEFLATED
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, body)
    (target / "SHA256.json").write_text(json.dumps(inventory, indent=2) + "\n", encoding="utf-8")
    return inventory


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1]
    inventory = build(root / "extension", root / "dist", root / "LICENSE")
    print(f"Packaged {len(inventory)} files: {root / 'dist' / 'youtube-subtitle-sync.zip'}")
