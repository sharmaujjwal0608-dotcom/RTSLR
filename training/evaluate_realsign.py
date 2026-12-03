"""Evaluate exported A–Z weights on a separate, checksum-verified image source."""
import hashlib
import json
import random
import string
import sys
from collections import Counter, defaultdict
from pathlib import Path, PurePosixPath
from time import perf_counter
from zipfile import ZipFile

import cv2
import mediapipe as mp
import numpy as np
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "machine-learning"))
from rtslr_ml.features import dual_hand_vector, single_hand_vector

archive = root / "datasets/raw/RealSign.zip"
with archive.open("rb") as stream:
    if hashlib.file_digest(stream, "sha256").hexdigest() != "008cae248e346b8c31fbbea057fcc3f69c6909d29a88e6bb1fb0369f528de2b5":
        raise ValueError("RealSign archive checksum mismatch")
models = {
    1: json.loads((root / "models/experimental-chart-one-hand-v1/model.json").read_text()),
    2: json.loads((root / "models/experimental-two-hand-v2/model.json").read_text()),
}
train_mode = "--train" in sys.argv
partition = "training" if train_mode else "validation" if "--validation" in sys.argv else "testing"
limit = 85 if train_mode else 12
training_rows = {1: [], 2: []}
if "--adapted" in sys.argv:
    for hand_count in models:
        models[hand_count] = json.loads((root / f"models/realsign-adapted-{hand_count}.json").read_text())
alphabet = list(string.ascii_uppercase)
rng = random.Random(42)
options = mp.tasks.vision.HandLandmarkerOptions(
    base_options=mp.tasks.BaseOptions(model_asset_path=sys.argv[1]), num_hands=2,
)
expected, predictions, times = [], [], []
counts = Counter()
groups = defaultdict(list)
seen = set()
with ZipFile(archive) as images, mp.tasks.vision.HandLandmarker.create_from_options(options) as detector:
    for name in images.namelist():
        path = PurePosixPath(name)
        if path.suffix.lower() in {".jpg", ".jpeg", ".png"} and partition in tuple(p.lower() for p in path.parts) and path.parent.name.upper() in alphabet:
            groups[path.parent.name.upper()].append(name)
    if set(groups) != set(alphabet):
        raise ValueError(f"Unexpected RealSign test classes: {sorted(groups)}")
    for label in alphabet:
        selected = 0
        for name in rng.sample(sorted(groups[label]), len(groups[label])):
            data = images.read(name)
            digest = hashlib.sha256(data).digest()
            if digest in seen:
                continue
            seen.add(digest)
            frame = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
            if frame is None:
                continue
            start = perf_counter()
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
            hand_count = len(result.hand_landmarks)
            counts[hand_count] += 1
            decision = "abstain"
            if hand_count:
                hands = [[[p.x, p.y, p.z] for p in hand] for hand in result.hand_landmarks]
                vector = (dual_hand_vector if hand_count == 2 else single_hand_vector)(*hands, frame.shape[1], frame.shape[0])
                model = models[hand_count]
                if train_mode and label in model["labels"]:
                    training_rows[hand_count].append((vector, label))
                values = (vector - np.array(model["mean"])) / model["scale"]
                for index, layer in enumerate(model["layers"]):
                    values = np.asarray(layer["weights"]) @ values + layer["bias"]
                    if index + 1 < len(model["layers"]):
                        values = np.maximum(values, 0)
                probabilities = np.exp(values - values.max())
                probabilities /= probabilities.sum()
                runner_up, best = np.argsort(probabilities)[-2:]
                if probabilities[best] >= 0.75 and probabilities[best] - probabilities[runner_up] >= 0.2:
                    decision = model["labels"][best]
            times.append((perf_counter() - start) * 1000)
            expected.append(label)
            predictions.append(decision)
            selected += 1
            if selected == limit:
                break
        print(label, selected, flush=True)
if train_mode:
    for hand_count, rows in training_rows.items():
        vectors, labels = zip(*rows)
        coverage = Counter(labels)
        print(hand_count, dict(sorted(coverage.items())), flush=True)
        if not set(models[hand_count]["labels"]) <= coverage.keys():
            # Preserve training coverage for poses whose RealSign variant is different.
            if hand_count == 1:
                print("Keeping original one-hand weights due to missing RealSign classes", flush=True)
                (root / f"models/realsign-adapted-{hand_count}.json").write_text(json.dumps(models[hand_count]))
                continue
        if hand_count == 2:
            with np.load(root / "models/experimental-two-hand-v2/features.npz") as previous:
                keep = (previous["partition"] == "train") & np.isin(previous["y"], models[hand_count]["labels"])
                vectors = [*vectors, *previous["x"][keep]]
                labels = [*labels, *previous["y"][keep]]
        scale = StandardScaler().fit(vectors)
        model = MLPClassifier(hidden_layer_sizes=(96,), max_iter=200, random_state=42).fit(scale.transform(vectors), labels)
        document = {
            "labels": model.classes_.tolist(), "mean": scale.mean_.tolist(), "scale": scale.scale_.tolist(),
            "layers": [{"weights": w.T.tolist(), "bias": b.tolist()} for w, b in zip(model.coefs_, model.intercepts_)],
        }
        (root / f"models/realsign-adapted-{hand_count}.json").write_text(json.dumps(document, separators=(",", ":")))
    (root / "reports/realsign-training-counts.json").write_text(json.dumps({h: Counter(label for _, label in rows) for h, rows in training_rows.items()}, indent=2))
    sys.exit()
accepted = sum(value != "abstain" for value in predictions)
correct = sum(actual == predicted for actual, predicted in zip(expected, predictions))
report = {
    "source": f"RealSign CC0-1.0, publisher {partition} partition",
    "source_counts": {label: len(groups[label]) for label in alphabet},
    "evaluated_images": len(expected), "hand_detection_counts": dict(counts),
    "accuracy_including_abstentions": correct / len(expected),
    "accepted": accepted, "correct": correct,
    "accepted_accuracy": correct / accepted if accepted else None,
    "classification_report": classification_report(expected, predictions, labels=alphabet, output_dict=True, zero_division=0),
    "confusion_labels": [*alphabet, "abstain"],
    "confusion_matrix": confusion_matrix(expected, predictions, labels=[*alphabet, "abstain"]).tolist(),
    "median_cpu_ms_including_detection": float(np.median(times)),
    "limitations": "Different dataset. Signer overlap is unknown. Measures static photos, not webcam video.",
}
suffix = "-adapted" if "--adapted" in sys.argv else ""
if partition == "validation":
    suffix += "-validation"
(root / f"reports/realsign-a-z{suffix}.json").write_text(json.dumps(report, indent=2))
print({key: report[key] for key in ("evaluated_images", "accuracy_including_abstentions", "accepted", "median_cpu_ms_including_detection")})
