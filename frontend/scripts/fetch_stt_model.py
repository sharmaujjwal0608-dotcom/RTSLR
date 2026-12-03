"""Download a Vosk speech model and put it where the app serves it.

    python scripts/fetch_stt_model.py            # English (the only one wired up)
    python scripts/fetch_stt_model.py --zip path/to/already-downloaded.zip

The official model is a .zip; the in-browser engine wants a .tar.gz whose top
folder is "model". This script downloads the zip, checks its SHA-256, and
repacks it to frontend/public/models/stt/<name>.tar.gz. Standard library only.

The model is about 40 MB and is not committed to git.

To add Hindi later: add its entry to MODELS here and to STT_MODELS in
src/features/call/speechToText.ts.
"""

from __future__ import annotations

import argparse
import hashlib
import io
import sys
import tarfile
import urllib.request
import zipfile
from pathlib import Path

MODELS = {
    "en": {
        "name": "vosk-model-small-en-us-0.15",
        "url": "https://alphacephei.com/vosk/models/vosk-model-small-en-us-0.15.zip",
        "sha256": "30f26242c4eb449f948e42cb302dd7a686cb29a3423a8367f99ff41780942498",
    },
}

MAX_ZIP_BYTES = 200 * 1024 * 1024
MAX_UNPACKED_BYTES = 600 * 1024 * 1024
OUT_DIR = Path(__file__).resolve().parent.parent / "public" / "models" / "stt"


def read_zip(args: argparse.Namespace, model: dict[str, str]) -> bytes:
    if args.zip:
        data = Path(args.zip).read_bytes()
    else:
        print(f"Downloading {model['url']} ...")
        with urllib.request.urlopen(model["url"], timeout=120) as response:  # noqa: S310 (fixed https URL)
            data = response.read(MAX_ZIP_BYTES + 1)
    if len(data) > MAX_ZIP_BYTES:
        sys.exit("The download is larger than expected. Stopping.")
    digest = hashlib.sha256(data).hexdigest()
    if digest != model["sha256"]:
        sys.exit(f"SHA-256 mismatch: expected {model['sha256']}, got {digest}. Not using this file.")
    return data


def repack(zip_bytes: bytes, out_path: Path) -> int:
    """zip with one top folder -> tar.gz with top folder 'model'. Returns the file count."""
    count = 0
    total = 0
    made_dirs: set[str] = set()

    def add_dirs(tar: tarfile.TarFile, parts: tuple[str, ...]) -> None:
        # Explicit folder entries with normal permissions. Without them the
        # in-browser extractor creates folders it cannot read back, and saving
        # the model to browser storage fails ("FS error").
        for depth in range(1, len(parts) + 1):
            name = "/".join(parts[:depth])
            if name in made_dirs:
                continue
            made_dirs.add(name)
            entry = tarfile.TarInfo(name)
            entry.type = tarfile.DIRTYPE
            entry.mode = 0o755
            tar.addfile(entry)

    with zipfile.ZipFile(io.BytesIO(zip_bytes)) as archive, tarfile.open(out_path, "w:gz") as tar:
        for info in archive.infolist():
            if info.is_dir():
                continue
            parts = Path(info.filename.replace("\\", "/")).parts
            # Refuse anything that could land outside the model folder.
            if len(parts) < 2 or any(part in ("", ".", "..") for part in parts) or Path(info.filename).is_absolute():
                sys.exit(f"Unexpected path in the archive: {info.filename!r}")
            total += info.file_size
            if total > MAX_UNPACKED_BYTES:
                sys.exit("The archive unpacks to more than expected. Stopping.")
            data = archive.read(info)
            add_dirs(tar, ("model", *parts[1:-1]))
            entry = tarfile.TarInfo("/".join(("model", *parts[1:])))
            entry.size = len(data)
            entry.mode = 0o644
            tar.addfile(entry, io.BytesIO(data))
            count += 1
    return count


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--language", default="en", choices=sorted(MODELS))
    parser.add_argument("--zip", help="use this already-downloaded official zip instead of downloading")
    args = parser.parse_args()

    model = MODELS[args.language]
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out_path = OUT_DIR / f"{model['name']}.tar.gz"

    zip_bytes = read_zip(args, model)
    count = repack(zip_bytes, out_path)
    print(f"Wrote {out_path} ({out_path.stat().st_size / 1e6:.1f} MB, {count} files)")


if __name__ == "__main__":
    main()
