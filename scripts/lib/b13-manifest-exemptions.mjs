// B13 exact manifest exemptions (ADR-0093).
//
// Core owns this registry. A key is an exact "OWNER/REPO"; each value is a
// list of exact repository-relative manifest paths reviewed as synthetic
// input data. There is no directory, basename, prefix, glob or wildcard
// match, and no repository-local exemption file. scripts/lib/dependabot.mjs
// validates every entry and exempts nothing for a malformed, loose or
// duplicate entry (fail closed). Every other build, runtime, test or
// shipping dependency stays in scope.

export const B13_MANIFEST_EXEMPTIONS = Object.freeze({
  "frostyard/problem-intake": Object.freeze([
    "test/fixtures/triage/repos/frostyard__chairlift/v0.14.0/go.mod",
    "test/fixtures/triage/repos/frostyard__chairlift/v0.15.0/go.mod",
    "test/fixtures/triage/repos/frostyard__chairlift/v2.0.0/go.mod",
    "test/fixtures/triage/repos/frostyard__nsl/v0.9.2/app/src-tauri/Cargo.toml",
    "test/fixtures/triage/repos/frostyard__nsl/v0.9.3/app/src-tauri/Cargo.toml",
  ]),
});
