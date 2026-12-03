# Release verification

22 November 2026. Candidate based on the recovered RTSLR-main archive, commit comment 535ec27c8d271374af63a0e009d97f76e8fe989f.

## Implemented

Studio settings validate persisted types and supported ranges. Recognition stabilization rejects stale held candidates when current frames are uncertain, absent or changed. Model language metadata and research records are reconciled with the implemented ASL training workflow. Dynamic J/Z evidence and ML export language identity are reviewed in the specialist report. Existing site navigation and product functionality are preserved.

## Executed checks

- Full backend suite passed 162 tests with one Starlette/httpx deprecation warning.
- Production Next.js rebuild passed, including TypeScript validation and generation of 120 pages.
- Standalone typecheck passed after Next.js generated route types. A clean checkout should run next typegen first.
- Seven main routes at desktop and mobile widths returned 200, without browser page errors or horizontal overflow.
- Mobile transcript typing, spacing, deletion, clear and undo passed.
- Initial frontend suite had six failing metadata/default tests. Final frontend run passed all 581 tests across 32 files.
- Final ML suite passed 81 tests with one conditional skip. Final results and synthetic benchmark interpretation appear in RESEARCH_REPORT.md.
- Whole-repository ESLint surfaced existing errors and warnings. Refer to specialist results for the changed Studio code. The release does not claim a clean repository-wide lint result.

## Limitations and release status

This is a locally verified candidate. Production public routes were inspected, while production configuration and deployments require Render workspace linkage and rollout review. Live camera accuracy, physical mobile camera behavior, signer-independent evaluation, consented recordings and fluent-signer review remain pending. Learning media requires verified demonstrations. Synthetic model benchmarks measure the evaluation machinery and cannot establish recognition accuracy.

See DEPLOYMENT.md, ACCESSIBILITY_REPORT.md, PERFORMANCE_REPORT.md, PROJECT_AUDIT.md, KNOWN_ISSUES.md and the specialist research report for evidence and constraints.
