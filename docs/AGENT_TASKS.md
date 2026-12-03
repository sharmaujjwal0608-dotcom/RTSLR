# Agent ownership

The four available concurrent execution slots were used for the orchestrator and three independent specialist agents. The requested eleven specialties are grouped into these workstreams.

| Workstream | Responsibilities | Ownership | Verification |
| --- | --- | --- | --- |
| Orchestrator | Architecture, UI settings, integration, backend QA, documentation | StudioClient settings, release documents | Typecheck, build, API tests |
| Studio specialist | Tracking, recognition, reliability, regression tests | Recognition and tracking features | Deterministic unit tests |
| Research specialist | ML, research, datasets, evaluation | Machine-learning tools and research report | Reproducible tests and source evidence |
| Deployment specialist | Public production inspection, deployment, assets | Deployment report and public asset recovery | HTTP evidence and asset checks |

Shared contracts remain in types/recognition, docs/API_CONTRACTS.md and docs/MODEL_CONTRACTS.md. Agents report inspected and changed files, test evidence and blockers. Source archives remain available as rollback copies. Production rollout requires a reviewed release, verified environment and health checks.
