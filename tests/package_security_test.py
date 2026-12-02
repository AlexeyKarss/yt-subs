"""Release artifact regressions, isolated from the installed extension folder."""
import hashlib
import importlib.util
import json
from pathlib import Path
import tempfile
import unittest
import zipfile

root = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("packager", root / "tools" / "package.py")
packager = importlib.util.module_from_spec(spec)
spec.loader.exec_module(packager)


class PackageSecurity(unittest.TestCase):
    def fixture(self, base):
        source = base / "extension"
        source.mkdir()
        for name in packager.ALLOWED:
            (source / name).parent.mkdir(parents=True, exist_ok=True)
            (source / name).write_bytes((root / "extension" / name).read_bytes())
        license_file = base / "LICENSE"
        license_file.write_bytes((root / "LICENSE").read_bytes())
        return source, base / "dist", license_file

    def test_zip_allowlist_hashes_and_reproducibility(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, target, license_file = self.fixture(Path(tmp))
            inventory = packager.build(source, target, license_file)
            first = (target / "youtube-subtitle-sync.zip").read_bytes()
            packager.build(source, target, license_file)
            self.assertEqual(first, (target / "youtube-subtitle-sync.zip").read_bytes())
            self.assertEqual(inventory, json.loads((target / "SHA256.json").read_text(encoding="utf-8")))
            with zipfile.ZipFile(target / "youtube-subtitle-sync.zip") as archive:
                self.assertEqual(set(archive.namelist()), packager.ALLOWED | {"LICENSE"})
                for name in archive.namelist():
                    self.assertNotIn("..", name)
                    self.assertEqual(hashlib.sha256(archive.read(name)).hexdigest(), inventory[name])

    def test_secret_or_unexpected_file_fails_closed(self):
        for name in [".env", "token.key", "debug.json", "backup.js"]:
            with self.subTest(name=name), tempfile.TemporaryDirectory() as tmp:
                source, target, license_file = self.fixture(Path(tmp))
                (source / name).write_text("secret", encoding="utf-8")
                with self.assertRaises(ValueError):
                    packager.build(source, target, license_file)
                self.assertFalse(target.exists())

    def test_directory_masquerading_as_source_file_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, target, license_file = self.fixture(Path(tmp))
            (source / "core.js").unlink()
            (source / "core.js").mkdir()
            with self.assertRaises(ValueError):
                packager.build(source, target, license_file)

    def test_nested_secret_and_invalid_png_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, target, license_file = self.fixture(Path(tmp))
            (source / "icons" / ".env").write_text("private", encoding="utf-8")
            with self.assertRaises(ValueError):
                packager.build(source, target, license_file)
            (source / "icons" / ".env").unlink()
            (source / "icons" / "icon-16.png").write_bytes(b"not a PNG")
            with self.assertRaises(ValueError):
                packager.build(source, target, license_file)


if __name__ == "__main__":
    unittest.main()
