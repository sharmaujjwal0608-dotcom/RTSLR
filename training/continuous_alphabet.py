"""Resume bounded experiments on alphabet photos without touching the test partition."""
import argparse
import csv
import hashlib
import json
import random
import string
import subprocess
import sys
import tempfile
import time
import zipfile
from collections import Counter, defaultdict
from pathlib import Path, PurePosixPath

import cv2
import joblib
import mediapipe as mp
import numpy as np
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix
from sklearn.ensemble import RandomForestClassifier
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler
from sklearn.svm import SVC
from sklearn.utils.class_weight import compute_sample_weight

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "machine-learning"))
from rtslr_ml.features import dual_hand_vector, single_hand_vector

ALPHABET = string.ascii_uppercase
ONE = set("CLOUV")
CHECKPOINT = ROOT / "checkpoints"
RAW = ROOT / "datasets/raw"
SOURCES = {
    "realsign": ("RealSign.zip", 656689688, "008cae248e346b8c31fbbea057fcc3f69c6909d29a88e6bb1fb0369f528de2b5"),
    "ayesha": ("dataset_ISL.zip", 120701659, "b6e253c70ee65d6cbd3805e6ed2a0656673bbf3e0684c6e9ea2011f3caa6fb78"),
}


def write_json(path, value):
    temp = path.with_suffix(".tmp")
    temp.write_text(json.dumps(value, indent=2), encoding="utf-8")
    for attempt in range(8):
        try:
            temp.replace(path)
            return
        except PermissionError:
            if attempt == 7:
                raise
            time.sleep(.1 * (attempt + 1))


def digest(path):
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def publisher_files(source):
    raw = (ROOT / f"datasets/metadata/{source}.json").read_text(encoding="utf-8-sig")
    return json.loads(raw)["files"]


def eligible_sources():
    sources = dict(SOURCES)
    for name, source, filename, local in [
        ("multimodal", "2tj6c7pzfk", "Dataset.zip", "multimodal.zip"),
    ]:
        entry = next(item for item in publisher_files(source) if item["filename"] == filename)
        details = entry["content_details"]
        if (RAW / local).exists() and (RAW / local).stat().st_size == details["size"]:
            sources[name] = (local, details["size"], details["sha256_hash"])
    n34 = RAW / "n34-gesture.rar"
    details = next(item for item in publisher_files("n34wm8sb3x") if item["filename"].endswith(".rar"))["content_details"]
    if n34.exists() and n34.stat().st_size == details["size"]:
        subset = make_n34_subset(n34, details["sha256_hash"])
        sources["n34wm8sb3x"] = (subset.name, subset.stat().st_size, digest(subset))
    return sources


def make_n34_subset(archive, expected):
    if digest(archive) != expected:
        raise ValueError("N34 publisher archive checksum mismatch")
    output = RAW / f"n34-sample-{expected[:12]}.zip"
    if output.exists():
        return output
    listing = subprocess.check_output(["tar", "-tf", str(archive)], text=True).splitlines()
    verbose = subprocess.check_output(["tar", "-tvf", str(archive)], text=True).splitlines()
    if len(listing) != len(verbose) or any(line[0] not in "-d" for line in verbose):
        raise ValueError("N34 archive contains non-regular entries")
    members = defaultdict(list)
    for name in listing:
        path = PurePosixPath(name)
        if len(path.parts) != 3 or path.parts[0] != "ISL custom Data":
            continue
        if path.parent.name in ALPHABET and path.stem.isdecimal() and path.suffix.lower() == ".jpg":
            members[path.parent.name].append(name)
    if set(members) != set(ALPHABET):
        raise ValueError(f"N34 class paths do not match A–Z: {sorted(members)}")
    rng = random.Random(42)
    chosen = [name for names in members.values() for name in rng.sample(sorted(names), min(50, len(names)))]
    with tempfile.TemporaryDirectory(prefix="rtslr-n34-") as folder:
        directory = Path(folder)
        member_list = directory / "members.txt"
        member_list.write_text("\n".join(chosen) + "\n", encoding="utf-8")
        subprocess.run(["tar", "-xf", str(archive), "-C", folder, "-T", str(member_list)], check=True)
        temp = output.with_suffix(".tmp")
        with zipfile.ZipFile(temp, "w") as result:
            for name in chosen:
                result.write(directory.joinpath(*PurePosixPath(name).parts), name)
        temp.replace(output)
    return output


def samples(archive, source, limit):
    groups = defaultdict(list)
    if source == "ayesha":
        split = json.loads((ROOT / "models/experimental-image-v1/splits.json").read_text())
        for name in split["train"]:
            groups[("training", name.split("/")[0].upper())].append(name)
    else:
        valid_indices = set()
        if source == "multimodal":
            with (RAW / "multimodal-manifest.csv").open(encoding="utf-8-sig", newline="") as stream:
                for row in csv.DictReader(stream):
                    if row["language"] == "English" and row["is_padded_duplicate"] == "False":
                        valid_indices.add((row["class"].upper(), row["index"]))
        for member in archive.namelist():
            path = PurePosixPath(member)
            label = path.parent.name.upper()
            if len(label) != 1 or label not in ALPHABET or path.suffix.lower() not in {".jpg", ".jpeg", ".png"}:
                continue
            parts = {part.lower() for part in path.parts}
            if source == "realsign":
                for partition in ("training", "validation"):
                    if partition in parts:
                        groups[(partition, label)].append(member)
            elif source == "multimodal":
                if "english" in parts and ("rgb" in parts or "rgb_images" in parts) and (label, path.stem) in valid_indices:
                    groups[("training", label)].append(member)
            elif source == "n34wm8sb3x":
                groups[("training", label)].append(member)
        if not groups:
            raise ValueError(f"No verified A–Z entries for {source}; sample paths: {archive.namelist()[:8]}")
    rng = random.Random(42)
    for (partition, label), names in sorted(groups.items()):
        count = limit if partition == "training" else 20
        for member in rng.sample(sorted(names), min(count, len(names))):
            yield partition, label, member


def extract(source, spec, detector_path, limit):
    filename, size, expected_digest = spec
    path = RAW / filename
    if path.stat().st_size != size or digest(path) != expected_digest:
        raise ValueError(f"Archive integrity check failed: {path}")
    cache = CHECKPOINT / f"{source}-{expected_digest[:10]}-{digest(detector_path)[:10]}-{limit}.jsonl"
    progress = {}
    if cache.exists():
        lines = cache.read_text(encoding="utf-8").splitlines()
        for n, line in enumerate(lines):
            try:
                item = json.loads(line)
            except json.JSONDecodeError:
                if n != len(lines) - 1:
                    raise
                cache.write_text("\n".join(lines[:n]) + ("\n" if n else ""), encoding="utf-8")
                break
            progress[item["member"]] = item
    options = mp.tasks.vision.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(detector_path)), num_hands=2,
    )
    with zipfile.ZipFile(path) as archive, mp.tasks.vision.HandLandmarker.create_from_options(options) as detector, cache.open("a", encoding="utf-8") as stream:
        for partition, label, member in samples(archive, source, limit):
            if member in progress:
                continue
            item = {"source": source, "partition": partition, "label": label, "member": member, "hand_count": 0}
            try:
                data = archive.read(member)
                frame = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
            except (zipfile.BadZipFile, cv2.error):
                frame = None
            if frame is not None:
                gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
                small = cv2.resize(gray, (9, 8), interpolation=cv2.INTER_AREA)
                item["hash"] = hashlib.sha256(frame.tobytes() + str(frame.shape).encode()).hexdigest()
                item["visual_hash"] = np.packbits(small[:, 1:] > small[:, :-1]).tobytes().hex()
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
                hands = [[[p.x, p.y, p.z] for p in hand] for hand in result.hand_landmarks]
                item["hand_count"] = len(hands)
                if hands:
                    vector = (dual_hand_vector if len(hands) == 2 else single_hand_vector)(*hands, frame.shape[1], frame.shape[0])
                    if np.isfinite(vector).all():
                        item["features"] = vector.tolist()
            else:
                item["corrupt"] = True
            stream.write(json.dumps(item, separators=(",", ":")) + "\n")
            stream.flush()
            progress[member] = item
            if len(progress) % 250 == 0:
                print(source, len(progress), flush=True)
    return list(progress.values())


def guarded_predictions(labels, scores, minimum=0.75, margin=0.2):
    rank = np.argsort(scores, axis=1)
    best, next_best = rank[:, -1], rank[:, -2]
    index = np.arange(len(scores))
    accepted = (scores[index, best] >= minimum) & (scores[index, best] - scores[index, next_best] >= margin)
    return np.where(accepted, np.asarray(labels)[best], "abstain")


def benchmark_current(validation):
    predictions = np.full(len(validation), "abstain", dtype="<U7")
    for hand, filename in [(1, "oneHandIslWeights.json"), (2, "twoHandIslWeights.json")]:
        model = json.loads((ROOT / "best_model" / filename).read_text())
        ids = [i for i, row in enumerate(validation) if row["hand_count"] == hand and "features" in row]
        if not ids:
            continue
        raw = np.array([validation[i]["features"] for i in ids])
        values = (raw - model["mean"]) / model["scale"]
        for index, layer in enumerate(model["layers"]):
            values = values @ np.asarray(layer["weights"]).T + layer["bias"]
            if index + 1 < len(model["layers"]):
                values = np.maximum(values, 0)
        scores = np.exp(values - values.max(axis=1, keepdims=True))
        predictions[ids] = guarded_predictions(model["labels"], scores / scores.sum(axis=1, keepdims=True))
    y = [row["label"] for row in validation]
    return {
        "accuracy": accuracy_score(y, predictions),
        "validation": len(y),
        "wrong_predictions": int(np.sum((predictions != "abstain") & (predictions != y))),
        "metrics": classification_report(y, predictions, labels=list(ALPHABET), output_dict=True, zero_division=0),
    }


def run(rows):
    validation = [r for r in rows if r["partition"] == "validation" and not r.get("corrupt")]
    val_hash = {r["hash"] for r in validation}
    val_visual = {r["visual_hash"] for r in validation}
    train = []
    detected_train = []
    seen = set()
    for row in rows:
        if row["partition"] != "training" or "features" not in row:
            continue
        if row["hash"] in seen or row["hash"] in val_hash or row["visual_hash"] in val_visual:
            continue
        seen.add(row["hash"])
        detected_train.append(row)
        if (row["label"] in ONE) == (row["hand_count"] == 1):
            train.append(row)
    y_val = [item["label"] for item in validation]
    counts = Counter(row["source"] for row in train)
    missing = sorted(set(ALPHABET) - {row["label"] for row in train})
    if missing:
        raise ValueError(f"Training rows missing for {missing}")
    write_json(CHECKPOINT / "existing-model-validation.json", benchmark_current(validation))
    history = []
    for family, setting in [("mlp", 48), ("mlp", 96), ("svm", 3), ("svm", 10), ("forest", 150), ("balanced-mlp", 96), ("visible-hand-mlp", 96), ("visible-hand-mlp-cutoff", 96), ("visible-hand-mlp-cutoff", 48), ("visible-hand-mlp-cutoff", 128)]:
        uses_visible = family.startswith("visible-hand-mlp")
        selected_train = detected_train if uses_visible else train
        estimator_name = "visible-hand-mlp" if uses_visible else family
        checkpoint = CHECKPOINT / f"candidate-{estimator_name}-{setting}.joblib"
        minimum, margin = (0.55, 0.12) if family.endswith("-cutoff") else (0.75, 0.2)
        run_key = hashlib.sha256(json.dumps(selected_train, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
        if checkpoint.exists():
            saved = joblib.load(checkpoint)
            fitted = saved["models"] if saved.get("run_key") == run_key else {}
        else:
            fitted = {}
        predictions = np.full(len(validation), "abstain", dtype="<U7")
        for hand in (1, 2):
            subset = [r for r in selected_train if r["hand_count"] == hand]
            x = [r["features"] for r in subset]
            y = [r["label"] for r in subset]
            if hand not in fitted:
                scale = StandardScaler().fit(x)
                if family in {"mlp", "balanced-mlp"} or uses_visible:
                    estimator = MLPClassifier(hidden_layer_sizes=(setting,), max_iter=300, random_state=42)
                elif family == "forest":
                    estimator = RandomForestClassifier(n_estimators=setting, class_weight="balanced", random_state=42, n_jobs=2)
                else:
                    estimator = SVC(C=setting, probability=True, class_weight="balanced", random_state=42)
                values = scale.transform(x)
                if family == "balanced-mlp" or uses_visible:
                    # Small landmark measurement jitter only on training examples.
                    rng = np.random.default_rng(42)
                    jittered = values + rng.normal(0, 0.015, values.shape)
                    estimator.fit(np.concatenate([values, jittered]), y + y, sample_weight=compute_sample_weight("balanced", y + y))
                else:
                    estimator.fit(values, y)
                fitted[hand] = (scale, estimator)
            scale, estimator = fitted[hand]
            ids = [i for i, r in enumerate(validation) if r["hand_count"] == hand and "features" in r]
            if ids:
                values = scale.transform([validation[i]["features"] for i in ids])
                predictions[ids] = guarded_predictions(estimator.classes_, estimator.predict_proba(values), minimum, margin)
        temp = checkpoint.with_suffix(".tmp")
        joblib.dump({"run_key": run_key, "models": fitted}, temp)
        temp.replace(checkpoint)
        accuracy = accuracy_score(y_val, predictions)
        entry = {"family": family, "setting": setting, "accuracy": accuracy, "train": len(selected_train), "validation": len(validation),
                 "abstentions": int(np.sum(predictions == "abstain")),
                 "wrong_predictions": int(np.sum((predictions != "abstain") & (predictions != y_val))),
                 "minimum": minimum, "margin": margin,
                 "sources": dict(Counter(r["source"] for r in selected_train)) if uses_visible else dict(counts)}
        entry["metrics"] = classification_report(y_val, predictions, labels=list(ALPHABET), output_dict=True, zero_division=0)
        entry["confusion_matrix"] = confusion_matrix(y_val, predictions, labels=[*ALPHABET, "abstain"]).tolist()
        entry["checkpoint"] = str(checkpoint.relative_to(ROOT))
        history.append(entry)
        write_json(CHECKPOINT / "validation.json", history)
        progress_path = ROOT / "training_progress.json"
        current = json.loads(progress_path.read_text()) if progress_path.exists() else {}
        current.update({
            "phase": "validation", "candidates": [{k: e[k] for k in ("family", "setting", "accuracy", "checkpoint")} for e in history],
            "fresh_independent_test": "missing", "automatic_promotion": False,
        })
        write_json(progress_path, current)
        with (ROOT / "training_history.csv").open("w", newline="", encoding="utf-8") as stream:
            fields = ["family", "setting", "accuracy", "precision", "recall", "f1", "train", "validation", "checkpoint"]
            writer = csv.DictWriter(stream, fieldnames=fields)
            writer.writeheader()
            for result in history:
                macro = result["metrics"]["macro avg"]
                writer.writerow({key: result[key] for key in fields if key in result} | {key: macro[key] for key in ("precision", "recall")} | {"f1": macro["f1-score"]})
        print(family, setting, accuracy, flush=True)
    best = max(history, key=lambda e: e["accuracy"])
    write_json(CHECKPOINT / "best-validation.json", best)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("detector", type=Path)
    parser.add_argument("--per-letter", type=int, default=50)
    args = parser.parse_args()
    CHECKPOINT.mkdir(exist_ok=True)
    cv2.setNumThreads(1)
    rows = []
    errors = {}
    for source, spec in eligible_sources().items():
        try:
            rows.extend(extract(source, spec, args.detector, args.per_letter))
        except (ValueError, OSError, zipfile.BadZipFile) as error:
            if source in SOURCES:
                raise
            errors[source] = str(error)
            print(f"{source}: {error}", file=sys.stderr)
    write_json(CHECKPOINT / "preprocessing-errors.json", errors)
    run(rows)
