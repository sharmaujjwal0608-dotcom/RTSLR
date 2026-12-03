# RTSLR project audit

Audit date 22 November 2026.

## Source discovery
The supplied desktop directory contains two standalone HTML prototypes, three PNG design references with extensionless names, and the research slide deck. The previously referenced RTSLR.zip was located in an older Codex output and inspected without overwriting its contents. That historical archive implements a Python service and experimental ISL image model.

The matching Next.js source family was found in Downloads/RTSLR-main.zip. Its archive comment identifies commit 535ec27c8d271374af63a0e009d97f76e8fe989f. This release copy preserves that source as the implementation baseline. The production commit has not been authenticated against the archive.

## Current implementation
Next.js 16, React 19, TypeScript, MediaPipe hand tracking, browser classifiers and temporal stabilization. FastAPI and SQLAlchemy provide optional content and feedback services. The browser has transcript editing, undo, speech, history, simulator, learning modules, research pages and English/Hindi interface support.

## Evidence
Initial frontend run produced 574 passing and six failing tests. The failures involve outdated model-language and default-model expectations. Backend API tests produced 104 passes with one dependency deprecation warning. Final verification is recorded in RELEASE_REPORT.md.

## Priority findings
Stored Studio settings were spread directly into runtime settings, allowing invalid persisted numbers and boolean types. Settings now validate their types and clamp supported ranges. Model language metadata must remain consistent throughout registry, research records and tests. Missing public assets in the source archive require recovery or explicit reporting. Real camera and signer-independent recognition measurements require suitable recordings and test participants.
