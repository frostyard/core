# 0095 — Recognize static matrix splits in CI

- **Status:** Accepted
- **Date:** 2026-12-09
- **Amends in part:** [ADR-0073](0073-let-ci-run-the-make-ci-targets-as-separate-jobs.md)

## Context

B12 compares `.github/workflows/ci.yml` with the local `make ci` gate.
Under ADR-0073's split form, each prerequisite of `ci` is run as a
`make <target>` step. Frostnotes' `race` target has no recipe: it depends
on `race-rest`, `race-sim` and `race-sim-checkptr`. Its CI runs those same
three targets as matrix legs and uses a separate required aggregate check.
The literal-call check reports that CI does not run `make race`
([frostnotes#314](https://github.com/frostyard/frostnotes/issues/314)).

## Decision

- **Amended requirement.** ADR-0073's first decision bullet requires each
  prerequisite in the split form to run as `make <target>`. That direct
  invocation is no longer the only way to cover a prerequisite. If the
  prerequisite has no recipe and declares its component targets statically,
  one matrix step may cover it by running all of its components instead.
  A prerequisite added to `ci` still needs step coverage in the same pull
  request; the matrix step need not call the prerequisite itself.
- **Evidence for a split.** Declare one literal axis under `strategy.matrix`
  and bind a job-level environment variable to that axis with
  `${{ matrix.k }}`. A `run:` step in the same job passes a single target
  containing that shell variable to `make`. Each expansion must name or
  reach exactly one component, and every declared component must be covered
  once. Missing, extra, duplicate or unresolved entries are not proof of
  coverage. The [B12 spec](../specs/repository-baseline.md#b12-split-matrix-steps)
  gives the supported forms.
- **The rest of ADR-0073 stands.** The workflow still runs either one
  `make ci` call or the whole gate in separate jobs; the matrix extends
  only the second form. Literal prerequisite calls, extra Make variables,
  matching commands for the `ci` recipe, the local `make ci` entry point,
  the `ci.yml` file name and preservation of required job names are unchanged.

## Consequences

- CI can run independent components in parallel without rerunning the
  aggregate Make target. This does not change which job names are required.
- The matrix values and Makefile component list can drift independently.
  B12 reports a gap when they no longer cover the same components exactly.
  Dynamic matrix or Makefile values are not proof of coverage.

## Alternatives considered

- **Require a literal call to the prerequisite.** This would require
  a separate run of the aggregate target or a different layout for the
  parallel jobs, even when all components already run.
- **Treat any matrix reference as coverage.** A reference alone does not
  show which targets run and cannot detect missing or duplicate components.

## References

- Shapes: [repository baseline (B12)](../specs/repository-baseline.md#b12-split-matrix-steps)
- Amends: [ADR-0073](0073-let-ci-run-the-make-ci-targets-as-separate-jobs.md)
- Builds on: [ADR-0083](0083-run-the-ci-gate-locally-as-make-ci.md)
