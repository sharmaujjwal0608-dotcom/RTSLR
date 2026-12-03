# Studio changes and verification

- Persisted settings validate boolean types and finite numeric ranges.
- Temporal stabilization prevents uncertain, missing-hand or changed-sign frames from confirming a previous candidate.
- Regression tests cover stale confirmation and model metadata/default selection.
- Legacy ASL and custom ASL metadata now agree across classifier, research records and seed content. Existing persisted identifiers are retained.
- J/Z motion requirements and classifier patch version are reflected in the registry records.

Final run passed 581 tests across 32 files. Production build and generated TypeScript passed. Browser checks verified 14 route/viewport combinations and mobile transcript editing. Repository-wide lint remains failing. The focused Studio lint still reports 13 React ref-analysis errors and needs follow-up. Camera hardware behavior and recognition quality require separate measurement.
