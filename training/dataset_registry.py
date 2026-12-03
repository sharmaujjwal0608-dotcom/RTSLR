"""Record publisher access, local archive progress, and actual run utilization."""
import json
from pathlib import Path

root = Path(__file__).resolve().parents[1]
raw = root / "datasets/raw"
metadata = root / "datasets/metadata"
checkpoints = root / "checkpoints"

entries = [
    ("realsign", "https://github.com/RealSign62/RealSign-Indian-Sign-Language-Dataset", "CC0-1.0", "RealSign.zip", 656689688, 26000, "A–Z", "Publisher partitions; signer assignments not verified."),
    ("kaggle", "https://www.kaggle.com/datasets/prathumarikeri/indian-sign-language-isl", "CC BY-SA 4.0 as listed; third-party components unverified", "kaggle-isl.zip", 294458379, 42745, "A–Z and 1–9", "Downloaded for inspection. Publisher describes a mixture of sources without per-image provenance; quarantined from model training."),
    ("ayesha", "https://github.com/ayesha-hannure/Indian-Sign-Language-dataset", "Apache-2.0", "dataset_ISL.zip", 120701659, 12624, "A–Z", "Count is decoded unique images. Publisher augmentations and absent signer IDs limit split independence."),
    ("2tj6c7pzfk", "https://data.mendeley.com/datasets/2tj6c7pzfk/2", "CC BY 4.0", "multimodal.zip", 1289793002, 4740, "79 signs across 3 modalities", "Only original RGB English-alphabet entries are eligible for this run; publisher manifest identifies padded copies."),
    ("rc349j45m5", "https://data.mendeley.com/datasets/rc349j45m5/1", "CC BY 4.0", "islan-alphabets.zip", 1151256692, 700, "English alphanumeric", "Alphabet download attempted. Archive label layout and consent evidence for the existing project manifest still require review."),
    ("n34wm8sb3x", "https://data.mendeley.com/datasets/n34wm8sb3x/1", "CC BY 4.0", "n34-gesture.rar", 611559893, 14300, "26 signs, exact class mapping pending", "Public download attempted. Inspect archive labels before allowing it into alphabet training."),
    ("7tsw22y96w", "https://data.mendeley.com/datasets/7tsw22y96w/1", "CC BY 4.0 badge; publisher text restricts reuse to research", None, None, 102470, "English alphabet, Hindi vowels and digits", "Publisher catalog and folder API reached. Rights conflict unresolved for software weights; media not fetched."),
    ("y8vg69brn2", "https://data.mendeley.com/datasets/y8vg69brn2/1", "CC BY 4.0", "common-phrases.zip", 259952340, 1200, "40 phrases", "Separate vocabulary; no defensible A–Z target labels."),
    ("w7fgy7jvs8", "https://data.mendeley.com/datasets/w7fgy7jvs8/3", "CC BY 4.0", "everyday-phrases.zip", 336561911, None, "Everyday phrases and words", "Separate vocabulary; no defensible A–Z target labels."),
    ("kinect", "https://github.com/zafar142007/Gesture-Recognition-for-Indian-Sign-Language-using-Kinect", "Apache-2.0 repository", None, None, 5041, "140 Kinect gestures", "Repository reached. Author-linked Google Drive folder returned 404; no media retrieved."),
    ("s6kgb6r3ss", "https://data.mendeley.com/datasets/s6kgb6r3ss/2", "CC BY 4.0", "real-life-words", 528952177, 18000, "20 medical-context words", "The official folder exposes 20 archives. Separate vocabulary; reserved for word recognition."),
]

candidate = checkpoints / "best-validation.json"
used = json.loads(candidate.read_text())["sources"] if candidate.exists() else {}
registry = []
for source, url, license_name, filename, expected, count, classes, note in entries:
    archive = raw / filename if filename else None
    if archive and archive.is_dir():
        size = sum(file.stat().st_size for file in archive.glob("*.zip"))
    else:
        size = archive.stat().st_size if archive and archive.exists() else 0
    snapshot = metadata / f"{source}.json"
    training_rows = used.get("multimodal" if source == "2tj6c7pzfk" else source, 0)
    registry.append({
        "id": source, "publisher_url": url, "license": license_name,
        "image_count": count, "count_kind": "locally inspected" if source in {"ayesha", "kaggle"} else "publisher-reported or unknown",
        "classes": classes, "archive": filename, "downloaded_bytes": size, "expected_bytes": expected,
        "download_status": ("downloaded" if size == expected else "partial" if size else "not started") if filename else "no archive acquired",
        "publisher_metadata": str(snapshot.relative_to(root)) if snapshot.exists() else None,
        "preprocessing_status": "landmarks processed" if training_rows else "not used in A–Z training",
        "training_rows": training_rows, "note": note,
    })
(root / "dataset_registry.json").write_text(json.dumps(registry, indent=2, ensure_ascii=False), encoding="utf-8")
