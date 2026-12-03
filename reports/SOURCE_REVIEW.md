# ISL source review

Reviewed 2026-11-28 using publisher pages and public metadata APIs. No dataset downloads or agreements were performed by this research workstream. Publisher-reported counts below are not verified local sample counts.

| Source | Verified findings | Training decision |
|---|---|---|
| [Ayesha Hannure alphabet](https://github.com/ayesha-hannure/Indian-Sign-Language-dataset) | Apache 2.0 repository, about 12,700 processed/augmented alphabet images claimed; 26 classes. No signer IDs documented. | Eligible lightweight alphabet candidate. Group duplicates and augmentation relatives before splits. Cannot claim signer-independent results. |
| [RealSign](https://github.com/RealSign62/RealSign-Indian-Sign-Language-Dataset) | CC0 1.0; four signers, 26 letters, supplied 700/200/100 images per class in train/test/validation claimed. | Eligible alphabet candidate, but supplied split independence needs inspection. |
| [Hemg](https://huggingface.co/datasets/Hemg/Indian_sign_language_dataset) | Public ungated API; 42,745 rows, 35 classes, 292 MB; no license in card/API. | Exclude until rights and provenance are documented. |
| [Kaggle prathumarikeri](https://www.kaggle.com/datasets/prathumarikeri/indian-sign-language-isl) | Public metadata API reports version 1, 299,044,944 bytes, CC BY-SA 4.0. Description says it combines self-made images with other GitHub/Kaggle datasets. | Possible future candidate; mixed-source rights, duplicates and sign variants need inspection. Do not silently merge with another alphabet. |
| [Kaggle Hindi](https://www.kaggle.com/datasets/krishbhagat/indian-sign-language-hindi/) | API reports version 1, 213,300,744 bytes, CC0 Public Domain. Description retains placeholder class/image counts. | Future Hindi candidate; class inventory and actual counts need verification. Not required for first English alphabet model. |
| [Common phrases](https://data.mendeley.com/datasets/y8vg69brn2/1) | Version 1, DOI 10.17632/y8vg69brn2.1; CC BY 4.0. Publisher describes 30 images each of 40 static phrase signs, 1280x720, stored in NumPy arrays. | Future phrase experiment; keep labels separate from alphabet. Signer metadata not established. |
| [INCLUDE code](https://github.com/AI4Bharat/INCLUDE) and [official data](https://zenodo.org/records/4010759) | Code MIT; Zenodo API data license CC BY 4.0. API describes 4,292 videos (3,475 train, 817 test), 263 word signs; 46 files totaling 56,751,823,082 bytes. | Eligible future dynamic word experiment. Too large and mismatched for first static alphabet baseline. Signer-independent split not established. |
| [ISLTranslate](https://github.com/Exploration-Lab/ISLTranslate) | Continuous sentence/phrase translation; README points downloads to iSign. README displays CC BY-NC 4.0 badge, but its license text incorrectly refers to CISLR; destination iSign declares CC BY-NC-SA 4.0 and requires accepting conditions. | Defer; conflicting naming/terms need clarification, and human access agreement may be required. Not alphabet data. |
| [Continuous fingerspelling](https://kirandevraj.github.io/ISL-Fingerspelling/) / [official data](https://huggingface.co/datasets/kirandevraj/ISL-Fingerspelling) | Public ungated HF API, CC BY-NC 4.0, revision f62471b421bd2244664c6814ad4a80a6e314d537. Website describes 1,308 manually annotated segments and 3 signers; current API exposes signer_split metadata. | Useful future dynamic research candidate; non-commercial terms and source provenance must be retained. Not a static frame replacement. |
| [Dataset hub](https://rudrasarker.is-a.dev/SignLanguage-Dataset-Hub/DATASETS.html) | Reachable discovery catalog; counts and licenses are secondary summaries. | Discovery aid only; confirm each dataset with its publisher before use. |

## Exact eligible download metadata

Ayesha archive pinned to commit `16f420f620df9f52d72415745afcce688a9d1b17`:

- URL: https://media.githubusercontent.com/media/ayesha-hannure/Indian-Sign-Language-dataset/16f420f620df9f52d72415745afcce688a9d1b17/dataset_ISL.zip
- Expected size: 120701659 bytes.
- Git LFS SHA-256: b6e253c70ee65d6cbd3805e6ed2a0656673bbf3e0684c6e9ea2011f3caa6fb78.
- Main branch media endpoint returned HTTP 200, application/zip.

RealSign archive pinned to commit `17c51dcc158b7b6359b7c6667edc51c7f148f3f4`:

- URL: https://media.githubusercontent.com/media/RealSign62/RealSign-Indian-Sign-Language-Dataset/17c51dcc158b7b6359b7c6667edc51c7f148f3f4/Dataset.zip
- Expected size: 656689688 bytes.
- Git LFS SHA-256: 008cae248e346b8c31fbbea057fcc3f69c6909d29a88e6bb1fb0369f528de2b5.

License evidence grants copyright permissions; do not invent signer IDs, label review, consent documents or field-test performance absent supporting evidence.

## Additional sources for the A–Z run

| Source | Decision |
|---|---|
| [Multimodal ISL v2](https://data.mendeley.com/datasets/2tj6c7pzfk/2) | CC BY 4.0; four participants and separate English, Marathi and numeric folders. Publisher documents repeated frames. Not used in this run. |
| [ISLAN](https://data.mendeley.com/datasets/rc349j45m5/1) | CC BY 4.0; reports motion clips for J and Z. Alphabet archive was incomplete and the consent details required by the existing manifest workflow were not verified. No clips used. |
| [ISL Hand Gesture](https://data.mendeley.com/datasets/n34wm8sb3x/1) | CC BY 4.0; 26 signs reported. Exact class inventory and signer groups were not verified. |
| [Static gestures](https://data.mendeley.com/datasets/7tsw22y96w/1) | CC BY 4.0 badge and research-only narrative conflict. Excluded. |
| [Mendeley w7fgy7jvs8 v3](https://data.mendeley.com/datasets/w7fgy7jvs8/3) | Publisher page did not expose a verifiable dataset record. Excluded. |
| [FDMSE-ISL](https://cs.rkmvu.ac.in/~isl/dataset.html) | Word vocabulary, institutional access procedure. Excluded from A–Z. |
| [INCLUDE mirror](https://huggingface.co/datasets/manojkumarcs/INCLUDE_Dataset) | Word vocabulary; official source preferred. Excluded from A–Z. |
| [CISLR](https://github.com/Exploration-Lab/CISLR) and [video deposit](https://huggingface.co/datasets/Exploration-Lab/CISLR/tree/main/CISLR_v1.5-a_videos) | Isolated word/gloss dataset. Excluded from A–Z. |
| [Amrita SLR](https://data.mendeley.com/datasets/dtg9s785v8/1) | CC BY 4.0; 50 common signs. No A–Z inventory established. |
| [Word dictionary mirror](https://huggingface.co/datasets/suneetpaul/sign-dictionary-isl-words-video) and [isolated 40 words](https://huggingface.co/datasets/Angirekula/isl-isolated-40words) | Word labels do not supply letter annotations. Excluded from A–Z. |
| [ISLRTC](https://islrtc.nic.in/), [official catalog](https://www.data.gov.in/catalog/indian-sign-language-dictionary), [YouTube channel](https://www.youtube.com/channel/UC3AcGIlqVI4nJWCwHgHFXtg) and [reencoded mirror](https://huggingface.co/datasets/silentone0725/Indian_Sign_Language_Data.gov_Rencoded) | Reference material. A verified training subset with signer grouping and letter labels was not established. No platform recordings scraped. |

RealSign was subsequently downloaded and checked against its Git LFS digest. The A–Z evaluation uses the publisher's Testing directory with up to 12 byte-distinct images per letter. RealSign adaptation uses only the publisher's Training directory plus the original alphabet dataset's training landmarks. Signer assignments across partitions are unknown.
