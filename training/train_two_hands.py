"""Train an experimental browser MLP on coordinated ISL hand landmarks."""
import hashlib
import json
import sys
import zipfile
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from sklearn.metrics import accuracy_score, f1_score, confusion_matrix
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "machine-learning"))
from rtslr_ml.features import dual_hand_vector

archive = root / "datasets/raw/dataset_ISL.zip"
assert hashlib.sha256(archive.read_bytes()).hexdigest() == "b6e253c70ee65d6cbd3805e6ed2a0656673bbf3e0684c6e9ea2011f3caa6fb78"
splits = json.loads((root / "models/experimental-image-v1/splits.json").read_text())
out = root / "models/experimental-two-hand-v2"
out.mkdir(parents=True, exist_ok=True)
cache = out / "features.npz"
if not cache.exists():
    options = mp.tasks.vision.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=sys.argv[1]),
        num_hands=2, min_hand_detection_confidence=0.3,
    )
    baseline = root / "models/experimental-two-hand-v1"
    prior_report = json.loads((baseline / "report.json").read_text())
    one_hand_labels = set("CLOUV")
    if (baseline / "features.npz").exists():
        with np.load(baseline / "features.npz", allow_pickle=False) as previous:
            keep = ~np.isin(previous["y"], list(one_hand_labels))
            x, y, partition = (previous[key][keep].tolist() for key in ("x", "y", "partition"))
    else:
        x, y, partition = [], [], []
    cached = bool(x)
    with zipfile.ZipFile(archive) as images, mp.tasks.vision.HandLandmarker.create_from_options(options) as detector:
        for split, names in splits.items():
            # Bound CPU time, while sampling each letter across the entire split.
            rng = np.random.default_rng(42)
            selected = []
            for label in sorted({name.split("/")[0] for name in names}):
                group = [name for name in names if name.split("/")[0] == label]
                ordered = rng.permutation(group)
                upper = label.upper()
                if upper in one_hand_labels:
                    continue
                initial = 110 if split == "train" else 38
                if upper in prior_report["classes"]:
                    if not cached:
                        selected.extend((name, False) for name in ordered[:initial])
                    continue
                if not cached:
                    selected.extend((name, False) for name in ordered[:initial])
                selected.extend((name, True) for name in ordered[initial:])
            for name, retry_with_padding in selected:
                frame = cv2.imdecode(np.frombuffer(images.read(name), np.uint8), cv2.IMREAD_COLOR)
                if frame is None:
                    continue
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
                if retry_with_padding and len(result.hand_landmarks) != 2:
                    padded = cv2.copyMakeBorder(rgb, 24, 24, 24, 24, cv2.BORDER_REPLICATE)
                    result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=padded))
                    if len(result.hand_landmarks) == 2:
                        rgb = padded
                if len(result.hand_landmarks) != 2:
                    continue
                hands = [[[point.x, point.y, point.z] for point in hand] for hand in result.hand_landmarks]
                x.append(dual_hand_vector(*hands, rgb.shape[1], rgb.shape[0]))
                y.append(name.split("/")[0].upper())
                partition.append(split)
            print(split, len(selected), partition.count(split), flush=True)
    np.savez_compressed(cache, x=x, y=y, partition=partition)

with np.load(cache, allow_pickle=False) as data:
    x, y, partition = (data[key] for key in ("x", "y", "partition"))
detected_train, detected_val, detected_test = (partition == name for name in ("train", "validation", "test"))
labels = sorted(label for label in set(y[detected_train])
                if sum(detected_train & (y == label)) >= 8 and sum(detected_val & (y == label)) >= 1)
if len(labels) < 2:
    raise ValueError("Fewer than two classes have sufficient two-hand examples")
supported = np.isin(y, labels)
train, val, test = (subset & supported for subset in (detected_train, detected_val, detected_test))
scale = StandardScaler().fit(x[train])
models = [MLPClassifier(hidden_layer_sizes=(n,), max_iter=240, random_state=42).fit(scale.transform(x[train]), y[train]) for n in (48, 96)]
scores = [accuracy_score(y[val], m.predict(scale.transform(x[val]))) for m in models]
best = int(np.argmax(scores))
model = models[best]
prediction = model.predict(scale.transform(x[test]))
scores_test = model.predict_proba(scale.transform(x[test]))
ranked = np.sort(scores_test, axis=1)
accepted = (ranked[:, -1] >= 0.75) & (ranked[:, -1] - ranked[:, -2] >= 0.2)
document = {
    "labels": model.classes_.tolist(), "mean": scale.mean_.tolist(), "scale": scale.scale_.tolist(),
    "layers": [{"weights": w.T.tolist(), "bias": b.tolist()} for w, b in zip(model.coefs_, model.intercepts_)],
}
report = {
    "classes": document["labels"], "retained": {name: int(sum(partition == name)) for name in splits},
    "validation_accuracy": scores, "test_accuracy": accuracy_score(y[test], prediction),
    "test_images": int(sum(test)),
    "detected_counts": {label: {name: int(sum((y == label) & (partition == name))) for name in splits} for label in "ABDEFGHIJKMNPQRSTWXYZ"},
    "test_macro_f1": f1_score(y[test], prediction, labels=model.classes_, average="macro", zero_division=0),
    "runtime_accepted_test_images": int(sum(accepted)),
    "runtime_accuracy_on_accepted": float(np.mean(prediction[accepted] == y[test][accepted])) if accepted.any() else None,
    "per_class_counts": {label: {name: int(sum((y == label) & (partition == name))) for name in splits} for label in labels},
    "confusion_matrix": confusion_matrix(y[test], prediction, labels=model.classes_).tolist(),
    "limitation": "Image groups are held out. Signer IDs and independent webcam data are unavailable.",
}
(out / "model.json").write_text(json.dumps(document, separators=(",", ":")))
(out / "report.json").write_text(json.dumps(report, indent=2))
print(json.dumps({k:v for k,v in report.items() if k != "confusion_matrix"}), flush=True)
