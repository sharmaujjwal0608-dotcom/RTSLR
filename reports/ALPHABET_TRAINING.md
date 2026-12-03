# RTSLR A–Z training report

Studio defaults to ISL model 1.3.0 with 21 two-hand letter poses and five one-hand letter poses. The original 19-letter weights and the initial A–Z candidate are available in the previous run artifacts.

- Training inspected 2,210 RealSign candidate images. The one-hand model retained 344 labeled examples. The two-hand model retained 951 RealSign examples and supplemented these with the original image dataset's training landmarks.
- RealSign validation accuracy improved from 28.5% to 55.1%. The validation split determined candidate selection.
- RealSign test accuracy including abstentions improved from 27.2% to 57.1% on 312 photos.
- Model returned 244 letters. It got 178 right, or 73.0% of returned predictions.
- Test macro F1 was 0.635. The JSON report contains precision, recall, per-letter statistics and a confusion matrix.
- Median CPU image time including landmark detection was 112.5 ms. This was a local Python measurement under concurrent workload. Webcam FPS was not measured.
- RealSign's publisher partitions were used. Train and test signer separation and near-duplicate isolation are unverified. Exact duplicate file contents within each sampled partition were skipped. I had no two-hand training detections in the sampled RealSign partition and used original training landmarks for that class.
- The model learned static poses from images. No alphabet motion clips were admitted to training. Most supplied video sources contain word or sentence clips, and the ISLAN alphabet motion subset did not clear the project's existing documentation check. The source review records individual decisions.
- The Studio endpoint returned HTTP 200 and all 195 recognition tests and TypeScript checking passed. Live camera, signer-disjoint accuracy, Hindi and English text output, and the 95% target remain unverified.

See realsign-a-z-adapted.json and SOURCE_REVIEW.md in this directory.
