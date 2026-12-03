"""Train a separate landmark model for the chart's visibly one-hand poses."""
import json
import sys
import zipfile
from pathlib import Path

import cv2
import mediapipe as mp
import numpy as np
from sklearn.metrics import accuracy_score, f1_score
from sklearn.neural_network import MLPClassifier
from sklearn.preprocessing import StandardScaler

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / "machine-learning"))
from rtslr_ml.features import single_hand_vector

labels = {"C", "L", "O", "U", "V"}
splits = json.loads((root / "models/experimental-image-v1/splits.json").read_text())
out = root / "models/experimental-chart-one-hand-v1"
out.mkdir(parents=True, exist_ok=True)
options = mp.tasks.vision.HandLandmarkerOptions(
    base_options=mp.tasks.BaseOptions(model_asset_path=sys.argv[1]),
    num_hands=2, min_hand_detection_confidence=0.3,
)
features, classes, partitions = [], [], []
attempted = {}
with zipfile.ZipFile(root / "datasets/raw/dataset_ISL.zip") as images, mp.tasks.vision.HandLandmarker.create_from_options(options) as detector:
    for partition, names in splits.items():
        rng = np.random.default_rng(42)
        attempted[partition] = 0
        for label in sorted(labels):
            group = [name for name in names if name.split("/")[0].upper() == label]
            for name in rng.permutation(group)[:75 if partition == "train" else 30]:
                attempted[partition] += 1
                frame = cv2.imdecode(np.frombuffer(images.read(name), np.uint8), cv2.IMREAD_COLOR)
                if frame is None:
                    continue
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                result = detector.detect(mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb))
                if len(result.hand_landmarks) != 1:
                    continue
                points = [[point.x, point.y, point.z] for point in result.hand_landmarks[0]]
                features.append(single_hand_vector(points, frame.shape[1], frame.shape[0]))
                classes.append(label)
                partitions.append(partition)
        print(partition, attempted[partition], partitions.count(partition), flush=True)

x, y, split = np.asarray(features), np.asarray(classes), np.asarray(partitions)
counts = {label: {s: int(np.sum((y == label) & (split == s))) for s in splits} for label in sorted(labels)}
supported = [label for label, count in counts.items() if count["train"] >= 10 and count["validation"] >= 3]
if len(supported) < 2:
    raise ValueError(f"Insufficient one-hand data: {counts}")
train, validation, test = [(split == s) & np.isin(y, supported) for s in ("train", "validation", "test")]
scale = StandardScaler().fit(x[train])
model = MLPClassifier(hidden_layer_sizes=(48,), max_iter=400, random_state=42).fit(scale.transform(x[train]), y[train])
prediction = model.predict(scale.transform(x[test]))
prob = np.sort(model.predict_proba(scale.transform(x[test])), axis=1)
accepted = (prob[:, -1] >= 0.75) & (prob[:, -1] - prob[:, -2] >= 0.2)
report = {
    "classes": model.classes_.tolist(), "attempted": attempted, "per_class_counts": counts,
    "validation_accuracy": accuracy_score(y[validation], model.predict(scale.transform(x[validation]))),
    "test_images": int(test.sum()), "test_accuracy": accuracy_score(y[test], prediction),
    "test_macro_f1": f1_score(y[test], prediction, average="macro"),
    "accepted": int(accepted.sum()),
    "accepted_accuracy": float(np.mean(prediction[accepted] == y[test][accepted])) if accepted.any() else None,
    "limitation": "Images are split by visual hash group. Signer and webcam performance are unverified.",
}
document = {
    "labels": model.classes_.tolist(), "mean": scale.mean_.tolist(), "scale": scale.scale_.tolist(),
    "layers": [{"weights": w.T.tolist(), "bias": b.tolist()} for w, b in zip(model.coefs_, model.intercepts_)],
}
(out / "report.json").write_text(json.dumps(report, indent=2))
(out / "model.json").write_text(json.dumps(document, separators=(",", ":")))
print(json.dumps(report), flush=True)
