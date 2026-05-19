# Final Production UAT Report — 2026-05-20

## Scope

This report records the Phase 10 release-readiness UAT pass for ScholarTeX production MVP.

Covered release areas:

1. Runtime settings for local compiler, Ollama endpoint, model, agent backend, bridge command, and timeout.
2. Local-first project creation from base and CORE venue templates.
3. Offline template cache status, provenance, and freshness metadata.
4. Editor save, stale-save conflict recovery, and recovery snapshots.
5. Compile orchestration, PDF preview contract, and compile-after-edit validation.
6. AI chat supervisor review, deterministic agent skills, approval-only edits, and audit trace.
7. Full-paper submission readiness review, venue profile checks, and report export.
8. Project knowledge indexing for manuscript, notes, CSV/JSON evidence, logs, PDFs, and code artifacts.
9. Git workflow for init/status/diff/commit/branch/remote/pull/push/history/restore surfaces.
10. Privacy manifest export and generated-cache/recovery cleanup boundaries.
11. Local crash/error report writing and pruning.
12. Packaging, release assets, release audit, and signing-readiness reporting.

## Result

Status: production MVP ready for local unsigned distribution.

Public signed macOS distribution is not complete until Apple signing and notarization credentials are supplied. The signed distribution path is credential-gated and intentionally fails readiness when credentials are absent.

## Evidence

Latest Phase 10 verification commands:

```bash
pnpm exec vitest run app/main/services/crashReportService.test.ts app/main/services/runtimeSettingsService.test.ts app/main/services/syncService.test.ts tests/release-config.test.ts tests/release-readiness.test.ts tests/smoke/app-smoke.test.ts
pnpm typecheck
pnpm lint
pnpm verify
pnpm smoke
pnpm release:assets
pnpm package:dir
```

Expected production gates:

1. TypeScript typecheck passes.
2. ESLint passes with zero warnings.
3. Full Vitest suite passes with only intentional opt-in UAT/real-TeX skips.
4. Electron production build completes.
5. Desktop smoke test passes.
6. Release assets are generated.
7. Local unpacked Electron package builds under `release/`.
8. Release audit passes.
9. Release readiness writes `release/release-readiness.json`.

## Residual Release Notes

1. Signed and notarized public macOS installers still require external Apple credentials.
2. Real TeX template smoke remains opt-in with `SCHOLARTEX_REAL_TEX_SMOKE=1`.
3. The long-running live student UAT remains opt-in with `SCHOLARTEX_UAT=1`.
4. Local crash reports are stored on device only and must be shared manually by testers if needed.

## Decision

Phase 10 is accepted for the production MVP once the verification commands above pass on the target workstation.
