"""Validate and assemble the CWS handoff; no upload, credentials, or external dependencies."""
from pathlib import Path
import hashlib
import html
import importlib.util
import json
import re
import shutil
import struct
import zipfile

ROOT = Path(__file__).resolve().parents[1]


def markdown_html(text):
    result = []
    for line in text.splitlines():
        value = html.escape(line)
        value = re.sub(r"https://[^\s]+", lambda match: '<a href="' + match[0].rstrip('.') + '">' + match[0].rstrip('.') + '</a>' + ('.' if match[0].endswith('.') else ''), value)
        if line.startswith("### "):
            result.append("<h3>" + value[4:] + "</h3>")
        elif line.startswith("## "):
            result.append("<h2>" + value[3:] + "</h2>")
        elif line.startswith("# "):
            result.append("<h1>" + value[2:] + "</h1>")
        elif line.startswith("- "):
            result.append('<p class="item">• ' + value[2:] + '</p>')
        elif line:
            result.append("<p>" + value + "</p>")
    return "\n".join(result)


def render_pages():
    style = "body{max-width:880px;margin:48px auto;padding:0 24px;color:#eaf1f5;background:#11171d;font:17px/1.65 system-ui,sans-serif}p{overflow-wrap:anywhere}a{color:#8edbc4}h1{font-size:clamp(28px,5vw,38px);line-height:1.15}h2{margin-top:42px}h3{margin-top:28px}.item{margin:8px 0;padding-left:14px}nav{display:flex;flex-wrap:wrap;gap:22px;align-items:center;margin-bottom:32px}nav img{width:64px;height:64px}.lead{font-size:23px}.muted{color:#b5c5ce}.button{display:inline-block;background:#f55055;color:white;padding:10px 18px;border-radius:10px;text-decoration:none}footer{margin:48px 0;font-size:14px;color:#a6bbc4}"
    head = '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src \'self\'; style-src \'unsafe-inline\'; base-uri \'none\'; form-action \'none\'"><title>{title}</title><style>' + style + '</style><nav><img src="icon-128.png" alt=""><a href="index.html">YouTube Subtitle Sync</a><a href="privacy.html">Privacy policy</a></nav><main>'
    policy = markdown_html((ROOT / "PRIVACY.md").read_text(encoding="utf-8"))
    footer = '</main><footer>Independent open-source project. Not affiliated with or endorsed by YouTube or Google. <a href="https://github.com/AlexeyKarss/yt-subs">Source and support</a>.</footer></html>'
    (ROOT / "docs/privacy.html").write_text(head.replace("{title}", "Privacy — YouTube Subtitle Sync") + policy + footer, encoding="utf-8")
    home = '<h1>Subtitles. Right on time.</h1><p class="lead">Adjust YouTube captions without seeking the video.</p><p>Z/X shortcuts, precise offsets, transcript search, two-click alignment and local memory for ten videos.</p><p><a class="button" href="https://github.com/AlexeyKarss/yt-subs/releases/latest">Download extension</a></p><p>Currently installed from an unpacked ZIP via chrome://extensions. Chrome Web Store publication has not been completed.</p><h2>On your device. In plain sight.</h2><p>Caption text and search stay in memory. Chrome stores the enabled flag and settings for up to ten adjusted video IDs. Additional track requests go only to YouTube with ordinary browser authentication. This data is not sent to the developer. There is no analytics or advertising SDK.</p><p><a href="privacy.html">Read the full privacy policy / Политика конфиденциальности</a></p><h2>Before installing</h2><p>An available CC track on a regular video is required. Shorts, embedded players and live streams are unsupported. The interface is English. Native fallback and a full integration switch are available.</p><p><a href="https://github.com/AlexeyKarss/yt-subs#readme">Instructions</a> · <a href="https://github.com/AlexeyKarss/yt-subs/blob/main/README.ru.md">Русская документация</a> · <a href="https://github.com/AlexeyKarss/yt-subs/issues">Support</a> · MIT license</p>'
    (ROOT / "docs/index.html").write_text(head.replace("{title}", "YouTube Subtitle Sync") + home + footer, encoding="utf-8")
    shutil.copyfile(ROOT / "extension/icons/icon-128.png", ROOT / "docs/icon-128.png")
    (ROOT / "docs/.nojekyll").write_text("", encoding="utf-8")


def png_info(path):
    data = path.read_bytes()
    if data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError(f"Not a PNG: {path.name}")
    width, height, depth, color = struct.unpack(">IIBB", data[16:26])
    if depth != 8:
        raise ValueError(f"Expected 8-bit PNG: {path.name}")
    return width, height, color


def prepare():
    manifest = json.loads((ROOT / "extension/manifest.json").read_text(encoding="utf-8"))
    listing = json.loads((ROOT / "store/listing.json").read_text(encoding="utf-8"))
    package_json = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
    assert manifest["version"] == listing["version"] == package_json["version"]
    assert manifest["name"] == listing["name"] and len(manifest["description"]) <= 132
    assert all(len(listing[key]) <= 132 for key in ["short_description_ru", "short_description_en"])
    for size, name in manifest["icons"].items():
        assert png_info(ROOT / "extension" / name)[:2] == (int(size), int(size))
    images = {"store-icon-128.png": (128, 128), "promo-440x280.png": (440, 280), "marquee-1400x560.png": (1400, 560), **{f"{name}-1280x800.png": (1280, 800) for name in ["01-sync", "02-search", "03-align"]}}
    for name, dimensions in images.items():
        width, height, color = png_info(ROOT / "store/assets" / name)
        assert (width, height) == dimensions
        if "1280x800" in name or name.startswith(("promo", "marquee")):
            assert color == 2, f"Store screenshot/promo must be RGB without alpha: {name}"
    render_pages()
    spec = importlib.util.spec_from_file_location("package", ROOT / "tools/package.py")
    packager = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(packager)
    packager.build(ROOT / "extension", ROOT / "dist", ROOT / "LICENSE")
    target = ROOT / "dist/chrome-web-store"
    (target / "assets").mkdir(parents=True, exist_ok=True)
    archive_name = f'youtube-subtitle-sync-{manifest["version"]}.zip'
    shutil.copyfile(ROOT / "dist/youtube-subtitle-sync.zip", target / archive_name)
    for name in ["listing.json", "listing-ru.md", "listing-en.md", "privacy-answers.md", "privacy-answers.ru.md", "reviewer-instructions.md", "SUBMISSION.md", "SUBMISSION.ru.md"]:
        shutil.copyfile(ROOT / "store" / name, target / name)
    shutil.copyfile(ROOT / "PRIVACY.md", target / "PRIVACY.md")
    for name in images:
        shutil.copyfile(ROOT / "store/assets" / name, target / "assets" / name)
    bundle_files = [archive_name, "listing.json", "listing-ru.md", "listing-en.md", "privacy-answers.md", "privacy-answers.ru.md", "reviewer-instructions.md", "SUBMISSION.md", "SUBMISSION.ru.md", "PRIVACY.md", *[f"assets/{name}" for name in images]]
    # Never include unrelated/stale files that someone put in the generated directory.
    inventory = {name: hashlib.sha256((target / name).read_bytes()).hexdigest() for name in sorted(bundle_files)}
    (target / "SHA256.json").write_text(json.dumps(inventory, indent=2) + "\n", encoding="utf-8")
    with zipfile.ZipFile(ROOT / "dist/chrome-web-store-submission.zip", "w", zipfile.ZIP_DEFLATED) as archive:
        for name in [*sorted(bundle_files), "SHA256.json"]:
            archive.write(target / name, name)
    print(f"CWS kit ready: {target}; {len(inventory)} verified files, extension {manifest['version']}")


if __name__ == "__main__":
    import sys
    if "--pages-only" in sys.argv:
        render_pages()
    else:
        prepare()
