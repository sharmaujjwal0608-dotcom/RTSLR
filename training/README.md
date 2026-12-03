# Experimental ISL alphabet training

For the current resumable run, use PowerShell from the project root:

```powershell
./training/run_training.ps1 -PythonPath path/to/python.exe -DetectorPath path/to/hand_landmarker.task
```

The Python environment needs the pinned two-hand requirements. The runner reuses image checkpoints, verifies archive digests and saved candidate models, and refreshes the root evaluation and progress files. Use `-WaitForArchivesMinutes 25` to check for newly completed multimodal and N34 archives within a bounded time window. The published RealSign test partition stays outside this loop. Model selection and confidence settings use validation only.

Studio's default ISL model includes a two-hand classifier and a one-hand classifier. The two-hand training script `train_two_hands.py` uses the verified alphabet archive and the image baseline's saved split, then retains frames with two detected hands. The 156 inputs preserve both shapes and their relative positions. Run `train_chart_one_hand.py` with the same detector path to reproduce the one-hand C, L, O, U and V classifier. Its report is in `models/experimental-chart-one-hand-v1/report.json`.

To reproduce the two-hand run, install the pinned training dependencies, generate the image baseline split if it is missing, then run:

```powershell
python training/train_two_hands.py path/to/hand_landmarker.task
```

Use version 1 of the MediaPipe float16 hand detector, the same detector that Studio uses. The expanded two-hand report is in `models/experimental-two-hand-v2/report.json`. Studio's bundled weights live in `frontend/src/features/recognition/models/`. To reproduce the RealSign comparison, download the checksum-pinned archive from the source review to `datasets/raw/RealSign.zip`. Run `evaluate_realsign.py` with the detector path. Add `--train` to fit the adaptation candidate, `--validation` to evaluate on the publisher's validation partition, and `--adapted` to evaluate the adaptation candidate.

The training images are static examples and include publisher-generated augmentations. The model can classify the supported poses when both hands are visible. Its test split does not establish performance on new signers, moving signs or a real webcam. See the [ISLRTC dictionary references](https://islrtc.nic.in/faq/) for sign examples.

The [A–Z model report](../reports/ALPHABET_TRAINING.md) records the bundled default model’s evaluation. The scripts generate local checkpoints from publisher archives and do not overwrite the bundled weights. Obtain the archives listed in the [source review](../reports/SOURCE_REVIEW.md) separately. For the optional multimodal archive, place the publisher’s manifest at `datasets/raw/multimodal-manifest.csv`.

## Image benchmark

Run from the project root with Python and the packages in `requirements-baseline.lock.txt`:

```powershell
python training/train_image_baseline.py
```

Download `dataset_ISL.zip` from the official repository media endpoint into `datasets/raw/` first. The script verifies its SHA-256 before reading any image:

https://media.githubusercontent.com/media/ayesha-hannure/Indian-Sign-Language-dataset/16f420f620df9f52d72415745afcce688a9d1b17/dataset_ISL.zip

Source: ayesha-hannure/Indian-Sign-Language-dataset, commit 16f420f620df9f52d72415745afcce688a9d1b17. Apache 2.0 license is preserved in `DATASET_LICENSE.txt`. Retain source attribution and review publisher notices before redistributing data.

Outputs go to `models/experimental-image-v1/`: one joblib checkpoint per completed candidate, split membership, candidate validation scores, and a final report with test metrics and confusion matrix. Random seed is fixed. This script reruns from the verified archive; interrupted estimator fits restart rather than resuming inside a fit.

The model takes an EXIF-corrected grayscale image resized to 32x32, flattened and divided by 255. It does not take landmarks. Signer IDs are unavailable. Exact decoded duplicates are removed, and identical 8x8 average hashes are kept in one partition; transformed images from the same original may still cross partitions. Test results therefore describe this dataset split and cannot establish performance on new signers, a webcam, dynamic signs or unknown gestures.

Promotion is deliberately deferred: the existing browser uses a different landmark feature contract, and neither webcam robustness nor independent signer evaluation has passed. The original prototype ZIP and application models remain the rollback source.
