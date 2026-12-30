# 0105 — Retire automated public issues from problem reports

- **Status:** Accepted
- **Date:** 2026-12-28

## Context

[ADR-0074](0074-publish-verified-fault-records-as-public-issues.md) made an
exception to aggregate-only publication for verified public fault issues.
The host that ran the issue-filing job was retired, and
[problem-intake ADR-0009](https://github.com/frostyard/problem-intake/blob/a9dcdd764e6b0ad8c6112de53f79afcee73167fb/docs/adr/0009-retire-automated-problem-triage.md)
records the job's removal. The intake Worker forwards reports to GlitchTip
independently of that job.

## Decision

Retire automated issue filing without moving it to another host. This
supersedes ADR-0074 in full. [ADR-0069](0069-report-problems-local-first-opt-in-with-one-sender-per-host.md)
stands in full: "Aggregates only are public" and "Raw reports are never
published" apply without the public fault issue exception.

## Consequences

Maintainers read reports in private GlitchTip. Sending a report does not
automatically open or update a GitHub issue. Report contents, opt-in sending,
intake, storage, retention, deletion, health checks and weekly aggregates
are unchanged.

## Alternatives considered

- **Move issue filing to another host:** the host retirement requires a
  separate decision before the job gets a new home.

## References

- Shapes: [design: problem reports](../design/problem-reports.md),
  [spec: problem report](../specs/problem-report.md)
- Supersedes: [ADR-0074](0074-publish-verified-fault-records-as-public-issues.md)
- Restores in full: [ADR-0069](0069-report-problems-local-first-opt-in-with-one-sender-per-host.md)
