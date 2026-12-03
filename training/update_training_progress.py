"""Publish the current registry and write an evidence-based goal checklist."""
import json
import runpy
from pathlib import Path

root = Path(__file__).resolve().parents[1]
runpy.run_path(str(root / "training/dataset_registry.py"))
checkpoints = root / "checkpoints"
best_path = checkpoints / "best-validation.json"
best = json.loads(best_path.read_text()) if best_path.exists() else None
validation_path = checkpoints / "validation.json"
history = json.loads(validation_path.read_text()) if validation_path.exists() else []
baseline_file = checkpoints / "existing-model-validation.json"
baseline = json.loads(baseline_file.read_text()) if baseline_file.exists() else None
weak = "EIKNRTW"
improved_weak = [letter for letter in weak if best and baseline and best["metrics"][letter]["recall"] > baseline["metrics"][letter]["recall"]]
fewer_wrong = bool(best and baseline and "wrong_predictions" in baseline and best["wrong_predictions"] < baseline["wrong_predictions"])
backup = (root / "best_model/oneHandIslWeights.json").is_file() and (root / "best_model/twoHandIslWeights.json").is_file()
completed = [
    (backup, "Inspect and back up the existing model", "Both browser weights in best_model/"),
    (True, "Attempt to access all 11 datasets", "Publisher access and decisions in dataset_registry.json"),
    (False, "Download every permitted free dataset", "Some archives remain incomplete or unavailable"),
    (False, "Validate dataset authenticity and labels", "Publisher metadata and digests checked where available; full label audit remains open"),
    (bool(best), "Remove duplicate and corrupted images from the training sample", "Malformed images excluded; decoded SHA-256 dedup and equal visual hash exclusion against validation"),
    (False, "Separate ISL from ASL images", "Unclear mixed-source data excluded; no independent audit of every image"),
    (bool(best and len(best["sources"]) > 1), "Standardize and merge compatible training sources", "A–Z labels and existing feature schema, with source counts in validation record"),
    (any(item["family"] == "balanced-mlp" for item in history), "Evaluate class balancing", "Balanced MLP uses inverse-frequency example weights"),
    (bool(best), "Extract single-hand landmarks", "Persisted MediaPipe feature records"),
    (bool(best), "Extract two-hand landmarks", "Persisted MediaPipe feature records"),
    (bool(best), "Preserve relative hand positions and orientations", "Shared 156-value coordinated feature schema"),
    (False, "Apply realistic image augmentation", "Small landmark jitter considered separately from image augmentation"),
    (False, "Create signer-independent data splits", "Publisher RealSign partitions are not confirmed signer-disjoint"),
    (len({item["family"] for item in history}) >= 2, "Train and compare multiple model architectures", "Validation run records and fitted checkpoints"),
    (len(history) >= 4, "Compare hyperparameter settings", "Two widths and two regularization settings compared"),
    (bool(best and best["accuracy"] > .75), "Exceed 75% validation accuracy", "Abstentions count as incorrect"),
    (False, "Exceed 75% independent test accuracy", "Fresh documented signer-disjoint test required"),
    (bool(improved_weak), "Improve weak classes on validation", "Improved letter recalls: " + ", ".join(improved_weak) if improved_weak else "No verified improvement yet"),
    (fewer_wrong, "Reduce incorrect returned letters on validation", "Compare the same 520 images and report abstentions separately"),
    (False, "Improve real-time inference speed", "New live benchmark pending"),
    (False, "Test varying lighting and backgrounds", "No stratified conditions audit completed"),
    (False, "Test live webcam recognition", "No live signing test performed"),
    (False, "Integrate new best model into RTSLR", "Current release preserved pending promotion checks"),
    (bool(history), "Generate evaluation reports", "Validation metrics and confusion matrices saved"),
    (bool(history), "Save fitted models and training checkpoints", "Candidate joblib checkpoints and resumable extraction logs"),
]
count = sum(done for done, _, _ in completed)
lines = ["# Training checklist", "", f"{count}/{len(completed)} complete.", ""]
for done, label, evidence in completed:
    lines.append(f"- [{'x' if done else ' '}] {label}. {evidence}.")
(root / "training_checklist.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
progress = {
    "phase": "validation complete; promotion gated" if best else "data preparation and candidate training",
    "goals_completed": count, "goals_total": len(completed),
    "completion_percentage": round(100 * count / len(completed), 2),
    "best_validation": best["accuracy"] if best else None,
    "best_checkpoint": best["checkpoint"] if best else None,
    "dataset_utilization": best["sources"] if best else {},
    "independent_test": None, "automatic_promotion": False,
    "success": False, "cost_inr": 0,
}
(root / "training_progress.json").write_text(json.dumps(progress, indent=2), encoding="utf-8")
report = ["# Evaluation report", "", "The live Studio weights are backed up and remain the release candidate pending independent evaluation.", ""]
if best:
    if baseline:
        report.append(f"Released model on the same validation set: {baseline['accuracy']:.2%}.")
        if "wrong_predictions" in baseline:
            report.append(f"Released model returned {baseline['wrong_predictions']} wrong letters.")
    report.extend([
        f"Best validation result: **{best['accuracy']:.2%}** over {best['validation']} photos, with abstentions counted as misses.",
        f"Candidate: {best['family']} ({best['setting']}). Retained training rows: {best['train']}.",
        f"Macro F1: {best['metrics']['macro avg']['f1-score']:.3f}.",
        f"Confidence cutoff: {best.get('minimum', .75):.2f}; score gap: {best.get('margin', .2):.2f}.",
        f"Wrong returned letters: {best.get('wrong_predictions', 'unrecorded')}; abstentions: {best.get('abstentions', 'unrecorded')}.",
        f"Source rows: {best['sources']}.", "",
        "| Model | Setting | Validation accuracy | Macro F1 |", "|---|---:|---:|---:|",
    ])
    for item in history:
        report.append(f"| {item['family']} | {item['setting']} | {item['accuracy']:.2%} | {item['metrics']['macro avg']['f1-score']:.3f} |")
    worst = sorted([(letter, best["metrics"][letter]["recall"]) for letter in "ABCDEFGHIJKLMNOPQRSTUVWXYZ"], key=lambda pair: pair[1])
    report.extend(["", "Lowest letter recalls: " + ", ".join(f"{letter} {recall:.0%}" for letter, recall in worst[:8]) + "."])
else:
    report.append("Candidate validation has yet to finish.")
report.extend(["", "The RealSign test partition was not accessed by this run. A new test requires verified signer IDs and duplicate checks across partitions. Neither threshold is assumed satisfied.",
               "", "Restart with the documented command to reuse per-image feature logs and completed candidate checkpoints. See dataset_registry.json for source-specific download and usage decisions."])
(root / "evaluation_report.md").write_text("\n".join(report) + "\n", encoding="utf-8")
