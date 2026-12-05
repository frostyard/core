import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

// ADR-0090: the online check script of the ADR, read from the ADR itself and
// run offline against stand-ins for `git ls-remote` and `gh api .../compare`.

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const adr = path.join(root, "docs/adr/0090-scope-action-pins-and-check-them-repository-wide.md");

function adrScript() {
  const blocks = [...readFileSync(adr, "utf8").matchAll(/^```bash\n([\s\S]*?)^```$/gm)].map((m) => m[1]);
  const scripts = blocks.filter((block) => block.startsWith("#!/usr/bin/env bash\n"));
  assert.equal(scripts.length, 1, "ADR-0090 has exactly 1 bash script block");
  return scripts[0];
}

// git: answers `ls-remote URL REF...` from $PIN_FIXTURE lines `tag URL REF SHA`,
// in argument order, as git does for a tag and its peeled ^{} entry.
const fakeGit = `#!/usr/bin/env bash
[[ $1 == ls-remote ]] || exit 2
url=$2; shift 2
for ref in "$@"; do
  awk -v u="$url" -v r="$ref" '$1 == "tag" && $2 == u && $3 == r { print $4 "\\t" $3 }' "$PIN_FIXTURE"
done
`;

// gh: answers `api repos/O/R/compare/B...S --jq .status` from $PIN_FIXTURE
// lines `compare O/R B S STATUS`; any other comparison fails, as a 404 does.
const fakeGh = `#!/usr/bin/env bash
[[ $1 == api && $3 == --jq && $4 == .status ]] || exit 2
spec=\${2#repos/}
repo=$(cut -d/ -f1-2 <<<"$spec")
range=\${spec#"$repo"/compare/}
base=\${range%%...*}
head=\${range#*...}
out=$(awk -v r="$repo" -v b="$base" -v h="$head" '$1 == "compare" && $2 == r && $3 == b && $4 == h { print $5 }' "$PIN_FIXTURE")
[[ -n $out ]] || { echo "gh: Not Found (HTTP 404)" >&2; exit 1; }
echo "$out"
`;

const A = "a".repeat(40);
const B = "b".repeat(40);
const C = "c".repeat(40);
const D = "d".repeat(40);

function run({ workflows = {}, actions = {}, fixture = [], env = {} }) {
  const dir = mkdtempSync(path.join(tmpdir(), "pin-check-"));
  try {
    const bin = path.join(dir, "bin");
    const repo = path.join(dir, "repo");
    mkdirSync(bin);
    for (const [name, body] of [["git", fakeGit], ["gh", fakeGh]]) {
      writeFileSync(path.join(bin, name), body);
      chmodSync(path.join(bin, name), 0o755);
    }
    for (const [sub, files] of [[".github/workflows", workflows], [".github/actions", actions]]) {
      for (const [name, text] of Object.entries(files)) {
        mkdirSync(path.dirname(path.join(repo, sub, name)), { recursive: true });
        writeFileSync(path.join(repo, sub, name), text);
      }
    }
    mkdirSync(path.join(repo, ".github/workflows"), { recursive: true });
    writeFileSync(path.join(dir, "fixture"), fixture.join("\n") + "\n");
    writeFileSync(path.join(dir, "check.sh"), adrScript());
    const result = spawnSync("bash", [path.join(dir, "check.sh")], {
      cwd: repo,
      encoding: "utf8",
      env: { ...process.env, PATH: `${bin}:${process.env.PATH}`, PIN_FIXTURE: path.join(dir, "fixture"), ...env },
    });
    return { status: result.status, stdout: result.stdout, stderr: result.stderr };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const steps = (...lines) => `jobs:\n  j:\n    steps:\n${lines.map((l) => `      - ${l}\n`).join("")}`;
const url = (repo) => `https://github.com/${repo}`;

test("a # vX.Y.Z pin passes when its tag names the SHA, lightweight or annotated", () => {
  const out = run({
    workflows: { "a.yml": steps(`uses: actions/checkout@${A} # v7.0.1`, `uses: actions/setup-go/sub@${B} # v6.0.0`) },
    fixture: [
      `tag ${url("actions/checkout")} refs/tags/v7.0.1 ${A}`,
      `tag ${url("actions/setup-go")} refs/tags/v6.0.0 ${D}`,
      `tag ${url("actions/setup-go")} refs/tags/v6.0.0^{} ${B}`,
    ],
  });
  assert.equal(out.stderr, "");
  assert.equal(out.stdout, "checked 2 pins, skipped 0\n");
  assert.equal(out.status, 0);
});

test("a # vX.Y.Z pin falls back to the tag without the v only when vX.Y.Z is missing", () => {
  // bats-core/bats-action: upstream tags 4.1.0, snosi comments # v4.1.0.
  const bats = [`tag ${url("bats-core/bats-action")} refs/tags/4.1.0 ${D}`, `tag ${url("bats-core/bats-action")} refs/tags/4.1.0^{} ${A}`];
  const ok = run({ workflows: { "t.yml": steps(`uses: bats-core/bats-action@${A} # v4.1.0`) }, fixture: bats });
  assert.equal(ok.stderr, "");
  assert.equal(ok.status, 0);
  const plain = run({ workflows: { "t.yml": steps(`uses: bats-core/bats-action@${A} # 4.1.0`) }, fixture: bats });
  assert.equal(plain.status, 0);
  // A v4.1.0 tag that names another commit fails, even when 4.1.0 matches.
  const shadowed = run({
    workflows: { "t.yml": steps(`uses: bats-core/bats-action@${A} # v4.1.0`) },
    fixture: [...bats, `tag ${url("bats-core/bats-action")} refs/tags/v4.1.0 ${C}`],
  });
  assert.equal(shadowed.status, 1);
  assert.equal(shadowed.stderr, `bats-core/bats-action@${A}: tag v4.1.0 is ${C} upstream\n`);
});

test("a # vX.Y pin is checked like # vX.Y.Z, for upstreams whose releases have 2 parts", () => {
  // ryand56/r2-upload-action tags v1.5 (annotated); github/issue-labeler tags v3.5.
  const r2 = [`tag ${url("ryand56/r2-upload-action")} refs/tags/v1.5 ${D}`, `tag ${url("ryand56/r2-upload-action")} refs/tags/v1.5^{} ${A}`];
  const ok = run({ workflows: { "r.yml": steps(`uses: ryand56/r2-upload-action@${A} # v1.5`) }, fixture: r2 });
  assert.equal(ok.stderr, "");
  assert.equal(ok.stdout, "checked 1 pins, skipped 0\n");
  assert.equal(ok.status, 0);
  const plain = run({
    workflows: { "l.yml": steps(`uses: github/issue-labeler@${B} # v3.5`) },
    fixture: [`tag ${url("github/issue-labeler")} refs/tags/3.5 ${B}`],
  });
  assert.equal(plain.status, 0, "falls back to 3.5 when v3.5 is missing");
  const wrong = run({
    workflows: { "l.yml": steps(`uses: github/issue-labeler@${B} # v3.5`) },
    fixture: [`tag ${url("github/issue-labeler")} refs/tags/v3.5 ${C}`],
  });
  assert.equal(wrong.status, 1);
  assert.equal(wrong.stderr, `github/issue-labeler@${B}: tag v3.5 is ${C} upstream\n`);
  // A major-only or a 4-part comment is no version comment: printed, not checked.
  const other = run({ workflows: { "o.yml": steps(`uses: oras-project/setup-oras@${A} # v2`, `uses: actions/checkout@${B} # v7.0.1.2`) } });
  assert.equal(other.status, 0);
  assert.equal(other.stdout.trimEnd().split("\n").at(-1), "checked 0 pins, skipped 2");
});

test("a calendar tag pin (# YYYY.MM.DD.N) is checked against the exact tag, peeled like a vX.Y.Z pin", () => {
  // Homebrew/actions tags each release YYYY.MM.DD.N: 2026.11.30.1 is b4c226ae.
  const hb = "b4c226ae32acab42c7c2c0745ad224a1e9958022";
  const homebrew = url("Homebrew/actions");
  const pin = (comment, action = "Homebrew/actions/setup-homebrew") => steps(`uses: ${action}@${hb} # ${comment}`);
  const ok = run({ workflows: { "h.yml": pin("2026.11.30.1") }, fixture: [`tag ${homebrew} refs/tags/2026.11.30.1 ${hb}`] });
  assert.equal(ok.stderr, "");
  assert.equal(ok.stdout, "checked 1 pins, skipped 0\n");
  assert.equal(ok.status, 0);
  // An annotated tag: the peeled entry names the commit, as for a semver tag.
  const annotated = run({
    workflows: { "h.yml": pin("2026.11.30.1") },
    fixture: [`tag ${homebrew} refs/tags/2026.11.30.1 ${C}`, `tag ${homebrew} refs/tags/2026.11.30.1^{} ${hb}`],
  });
  assert.equal(annotated.stderr, "");
  assert.equal(annotated.stdout, "checked 1 pins, skipped 0\n");
  assert.equal(annotated.status, 0);
  // A leading v is allowed and falls back to the tag without it.
  const plain = run({ workflows: { "h.yml": pin("v2026.11.30.1") }, fixture: [`tag ${homebrew} refs/tags/2026.11.30.1 ${hb}`] });
  assert.equal(plain.stderr, "");
  assert.equal(plain.stdout, "checked 1 pins, skipped 0\n");
  assert.equal(plain.status, 0);
  // Missing and mismatched tags fail, and a failing pin does not stop the rest.
  const missing = run({ workflows: { "h.yml": pin("2026.11.30.1") } });
  assert.equal(missing.status, 1);
  assert.equal(missing.stderr, `Homebrew/actions/setup-homebrew@${hb}: tag 2026.11.30.1 is missing upstream\n`);
  const wrong = run({ workflows: { "h.yml": pin("2026.11.30.1") }, fixture: [`tag ${homebrew} refs/tags/2026.11.30.1 ${D}`] });
  assert.equal(wrong.status, 1);
  assert.equal(wrong.stderr, `Homebrew/actions/setup-homebrew@${hb}: tag 2026.11.30.1 is ${D} upstream\n`);
});

test("the calendar form needs a real Gregorian date: a leap day passes, an impossible day is skipped", () => {
  const hb = "b4c226ae32acab42c7c2c0745ad224a1e9958022";
  const homebrew = url("Homebrew/actions");
  const days = ["2026.01.01.1", "2026.12.31.2", "2028.02.29.1", "2024.02.29.3", "2000.02.29.1"];
  const ok = run({
    workflows: { "h.yml": steps(...days.map((d) => `uses: Homebrew/actions/setup-homebrew@${hb} # ${d}`)) },
    fixture: days.map((d) => `tag ${homebrew} refs/tags/${d} ${hb}`),
  });
  assert.equal(ok.stderr, "");
  assert.equal(ok.stdout, "checked 5 pins, skipped 0\n");
  assert.equal(ok.status, 0);
  // An impossible day is rejected locally, before any upstream lookup: the
  // matching fixture tag resolves to the pinned SHA and still does not verify.
  const why = "the comment names no vX.Y[.Z] or YYYY.MM.DD.N tag and no BRANCH YYYY-MM-DD";
  const impossible = ["2026.02.31.1", "2027.02.29.1", "2026.04.31.1", "1900.02.29.1", "2026.11.00.1"];
  const out = run({
    workflows: { "h.yml": steps(...impossible.map((d) => `uses: Homebrew/actions/setup-homebrew@${hb} # ${d}`)) },
    fixture: impossible.map((d) => `tag ${homebrew} refs/tags/${d} ${hb}`),
  });
  assert.equal(out.stderr, "");
  assert.equal(out.status, 0);
  assert.deepEqual(out.stdout.trimEnd().split("\n").slice(0, -1), impossible.map((d) => `skipped: Homebrew/actions/setup-homebrew@${hb} # ${d} (${why})`));
  assert.equal(out.stdout.trimEnd().split("\n").at(-1), "checked 0 pins, skipped 5");
});

test("a malformed calendar comment and an arbitrary four-part version are skipped, never verified", () => {
  const hb = "b4c226ae32acab42c7c2c0745ad224a1e9958022";
  const homebrew = url("Homebrew/actions");
  // Each comment is followed by a fixture tag of that exact text naming the
  // pinned commit: a shape the checker does not read as a version comment
  // stays skipped even when the tag resolves.
  const comments = ["2026.13.01.1", "2026.11.32.1", "2026.00.10.1", "0000.01.01.1", "2026.1.30.1", "26.11.30.1", "2026.11.30.1.2", "v7.0.1.2", "2026.11.30.1 (latest)"];
  const out = run({
    workflows: { "h.yml": steps(...comments.map((c) => `uses: Homebrew/actions/setup-homebrew@${hb} # ${c}`)) },
    fixture: comments.map((c) => `tag ${homebrew} refs/tags/${c} ${hb}`),
  });
  assert.equal(out.stderr, "");
  assert.equal(out.status, 0);
  const why = "the comment names no vX.Y[.Z] or YYYY.MM.DD.N tag and no BRANCH YYYY-MM-DD";
  const lines = out.stdout.trimEnd().split("\n");
  assert.deepEqual(lines.slice(0, -1), comments.map((c) => `skipped: Homebrew/actions/setup-homebrew@${hb} # ${c} (${why})`));
  assert.equal(lines.at(-1), `checked 0 pins, skipped ${comments.length}`);
});

// Probe the locale the case below pins, before running the fixture: spawn the
// same Bash with LC_ALL and LANG set to en_US.UTF-8 and ask whether the
// checker's calendar regex reads any of the same non-ASCII dates as `[0-9]`
// there: one matching date is enough to reproduce the abort.
// Returns {kind: "can-exercise" | "no-locale" | "cannot-exercise" | "error", why}.
function probeCalendarLocale(dates) {
  const script = [
    'charmap=$(locale charmap 2>/dev/null) || { echo "probe-error: locale charmap exited $?"; exit 0; }',
    '[[ $charmap == UTF-8 ]] || { echo no-locale; exit 0; }',
    'for d in "$@"; do [[ $d =~ ^v?([0-9]{4})\\.([0-9]{2})\\.([0-9]{2})\\.[0-9]+$ ]] && { echo can-exercise; exit 0; }; done',
    "echo cannot-exercise",
  ].join("\n");
  const probe = spawnSync("bash", ["-c", script, "locale-probe", ...dates], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: "en_US.UTF-8", LANG: "en_US.UTF-8" },
  });
  if (probe.error) {
    return { kind: "error", why: `bash could not start: ${probe.error.message}` };
  }
  const out = (probe.stdout ?? "").trim();
  if (probe.status !== 0) {
    return { kind: "error", why: `bash exited ${probe.status}: ${(probe.stderr ?? "").trim() || out}` };
  }
  if (["can-exercise", "no-locale", "cannot-exercise"].includes(out)) {
    return { kind: out };
  }
  return { kind: "error", why: `unexpected probe output: ${JSON.stringify(out)}` };
}

test("under an en_US UTF-8 locale a non-ASCII date is skipped, checking continues and the later pin still fails", (t) => {
  // A caller's UTF-8 locale makes a Bash `[0-9]` range match non-ASCII
  // numerals, and converting such a date aborted the loop and exited 0. The
  // script pins LC_ALL=C itself, so these dates are skipped and the walk goes on.
  const hb = "b4c226ae32acab42c7c2c0745ad224a1e9958022";
  const nonAscii = ["٢٠٢٦.١١.٣٠.١", "２０２６.１１.３０.１"];
  const probe = probeCalendarLocale(nonAscii);
  if (probe.kind === "no-locale") {
    return t.skip("host has no en_US.UTF-8 locale, so the [0-9] regression cannot be exercised here");
  }
  if (probe.kind === "cannot-exercise") {
    return t.skip("en_US.UTF-8 is active but this Bash reads no non-ASCII date as a calendar comment, so the regression cannot be exercised here");
  }
  if (probe.kind === "error") {
    assert.fail(`locale probe failed: ${probe.why}`);
  }
  const out = run({
    env: { LC_ALL: "en_US.UTF-8", LANG: "en_US.UTF-8" },
    workflows: {
      "l.yml": steps(
        ...nonAscii.map((c) => `uses: Homebrew/actions/setup-homebrew@${hb} # ${c}`),
        `uses: actions/checkout@${C} # v7.0.0`,
      ),
    },
  });
  const why = "the comment names no vX.Y[.Z] or YYYY.MM.DD.N tag and no BRANCH YYYY-MM-DD";
  const lines = out.stdout.trimEnd().split("\n");
  assert.equal(lines.at(-1), "checked 1 pins, skipped 2");
  assert.deepEqual(
    lines.slice(0, -1),
    nonAscii.map((c) => `skipped: Homebrew/actions/setup-homebrew@${hb} # ${c} (${why})`),
  );
  assert.equal(out.status, 1, "the later pin with a missing tag still fails the check");
  assert.equal(out.stderr, `actions/checkout@${C}: tag v7.0.0 is missing upstream\n`);
  assert.doesNotMatch(out.stderr, /arithmetic|invalid integer|syntax error/i);
});

test("a # vX.Y.Z pin fails when the tag names another commit or is missing", () => {
  const wrong = run({
    workflows: { "a.yml": steps(`uses: actions/checkout@${A} # v7.0.0`) },
    fixture: [`tag ${url("actions/checkout")} refs/tags/v7.0.0 ${B}`],
  });
  assert.equal(wrong.status, 1);
  assert.equal(wrong.stderr, `actions/checkout@${A}: tag v7.0.0 is ${B} upstream\n`);
  const missing = run({ workflows: { "a.yml": steps(`uses: actions/checkout@${A} # v9.9.9`) } });
  assert.equal(missing.status, 1);
  assert.equal(missing.stderr, `actions/checkout@${A}: tag v9.9.9 is missing upstream\n`);
  assert.equal(missing.stdout, "checked 1 pins, skipped 0\n");
});

test("a branch pin passes only when compare says identical or behind", () => {
  const pin = `uses: systemd/mkosi@${A} # main 2026-11-09`;
  for (const status of ["identical", "behind"]) {
    const out = run({ workflows: { "b.yml": steps(pin) }, fixture: [`compare systemd/mkosi main ${A} ${status}`] });
    assert.equal(out.status, 0, status);
    assert.equal(out.stdout, "checked 1 pins, skipped 0\n", status);
  }
  for (const status of ["ahead", "diverged"]) {
    const out = run({ workflows: { "b.yml": steps(pin) }, fixture: [`compare systemd/mkosi main ${A} ${status}`] });
    assert.equal(out.status, 1, status);
    assert.equal(out.stderr, `systemd/mkosi@${A}: not on main upstream (${status})\n`, status);
  }
  const unknown = run({ workflows: { "b.yml": steps(pin) } });
  assert.equal(unknown.status, 1);
  assert.equal(unknown.stderr, `systemd/mkosi@${A}: not on main upstream (no comparison)\n`);
  const other = run({
    workflows: { "b.yml": steps(`uses: ublue-os/container-storage-action@${A} # stable 2026-02-11`) },
    fixture: [`compare ublue-os/container-storage-action stable ${A} behind`],
  });
  assert.equal(other.status, 0);
});

test("a core reusable workflow pin is checked against core's main, whatever its comment says", () => {
  const caller = (comment) => `jobs:\n  t:\n    uses: frostyard/core/.github/workflows/pr-triage.yml@${A}${comment}\n`;
  for (const comment of [" # core#246 (frostyard/core main, 2026-11-14; core has no release tags)", " # frostyard/core main, 2026-11-14 (core#246)"]) {
    const ok = run({ workflows: { "r.yml": caller(comment) }, fixture: [`compare frostyard/core main ${A} behind`] });
    assert.equal(ok.status, 0, comment);
    const fork = run({ workflows: { "r.yml": caller(comment) }, fixture: [`compare frostyard/core main ${A} ahead`] });
    assert.equal(fork.status, 1, comment);
    assert.equal(fork.stderr, `frostyard/core/.github/workflows/pr-triage.yml@${A}: not on main upstream (ahead)\n`);
  }
});

test("the script prints each pin it does not check and counts them", () => {
  const out = run({
    workflows: {
      "s.yml": steps(
        `uses: oras-project/setup-oras@${A} # v2`,
        `uses: ryand56/r2-upload-action@${B} # v1.5`,
        `uses: actions/setup-node@${C}`,
        "uses: actions/checkout@v7",
        `uses: docker://alpine@sha256:${"e".repeat(64)}`,
        "uses: ./.github/actions/local",
        `uses: "actions/checkout@${D}" # v7.0.1`,
      ),
    },
    actions: { "x/action.yml": `runs:\n  using: composite\n  steps:\n    - uses: actions/cache@${A} # v5.0.0\n` },
    fixture: [
      `tag ${url("actions/checkout")} refs/tags/v7.0.1 ${D}`,
      `tag ${url("actions/cache")} refs/tags/v5.0.0 ${A}`,
      `tag ${url("ryand56/r2-upload-action")} refs/tags/v1.5 ${B}`,
    ],
  });
  assert.equal(out.stderr, "");
  assert.equal(out.status, 0);
  const lines = out.stdout.trimEnd().split("\n");
  assert.deepEqual(lines.slice(0, -1).sort(), [
    "skipped: actions/checkout@v7 #  (not OWNER/REPO[/PATH]@SHA)",
    `skipped: actions/setup-node@${C} #  (the comment names no vX.Y[.Z] or YYYY.MM.DD.N tag and no BRANCH YYYY-MM-DD)`,
    `skipped: docker://alpine@sha256:${"e".repeat(64)} #  (not OWNER/REPO[/PATH]@SHA)`,
    `skipped: oras-project/setup-oras@${A} # v2 (the comment names no vX.Y[.Z] or YYYY.MM.DD.N tag and no BRANCH YYYY-MM-DD)`,
  ]);
  // The # v1.5 pin, the quoted checkout pin and the action metadata pin are
  // checked; the local action is not a pin.
  assert.equal(lines.at(-1), "checked 3 pins, skipped 4");
});

test("a failing pin does not stop the check of the others", () => {
  const out = run({
    workflows: { "a.yml": steps(`uses: actions/checkout@${A} # v7.0.0`, `uses: systemd/mkosi@${B} # main 2026-11-09`) },
    fixture: [`compare systemd/mkosi main ${B} identical`],
  });
  assert.equal(out.status, 1);
  assert.equal(out.stderr, `actions/checkout@${A}: tag v7.0.0 is missing upstream\n`);
  assert.equal(out.stdout, "checked 2 pins, skipped 0\n");
});

// Input shapes (AGENTS.md, hand-written readers): the script reads lines, so
// each shape is either read as a pin or reported with its file and line.
test("the script reads quoted keys and values, CRLF, a BOM and a missing final newline", () => {
  const tags = (...pairs) => pairs.map(([repo, tag, sha]) => `tag ${url(repo)} refs/tags/${tag} ${sha}`);
  const fixture = tags(["actions/checkout", "v7.0.1", A], ["actions/setup-go", "v6.0.0", B], ["actions/cache", "v5.0.0", C], ["actions/upload-artifact", "v6.1.0", D]);
  const out = run({
    workflows: {
      "keys.yml": steps(`"uses": actions/checkout@${A} # v7.0.1`, `'uses' : 'actions/setup-go@${B}'   # v6.0.0  `),
      "crlf.yml": steps(`uses: actions/cache@${C} # v5.0.0`).replaceAll("\n", "\r\n"),
      // A BOM right before the key: a top-level step list, as in an action's steps file.
      "bom.yml": `\uFEFF- uses: actions/checkout@${A} # v7.0.1\n`,
      "eof.yml": `jobs:\n  j:\n    steps:\n      - uses: actions/upload-artifact@${D} # v6.1.0`,
      "empty.yml": "",
    },
    fixture,
  });
  assert.equal(out.stderr, "");
  assert.equal(out.stdout, "checked 4 pins, skipped 0\n");
  assert.equal(out.status, 0);
  // The same shapes with a wrong tag fail: they were checked, not passed over.
  const wrong = run({ workflows: { "crlf.yml": steps(`"uses": actions/cache@${C} # v5.0.0`).replaceAll("\n", "\r\n") } });
  assert.equal(wrong.status, 1);
  assert.equal(wrong.stderr, `actions/cache@${C}: tag v5.0.0 is missing upstream\n`);
  // A CRLF line with a quoted value and no comment is read as that pin.
  const bare = run({ workflows: { "crlf.yml": steps(`uses: "actions/cache@${C}"`).replaceAll("\n", "\r\n") } });
  assert.equal(bare.stdout, `skipped: actions/cache@${C} #  (the comment names no vX.Y[.Z] or YYYY.MM.DD.N tag and no BRANCH YYYY-MM-DD)\nchecked 0 pins, skipped 1\n`);
});

test("the script reports each uses: key it cannot read, with its file and line", () => {
  const out = run({
    workflows: {
      "shapes.yml": [
        "jobs:",
        "  j:",
        "    steps:",
        `      - {uses: actions/checkout@${A}, with: {fetch-depth: 1}} # v7.0.1`,
        "      - uses: >-",
        `          actions/checkout@${A}`,
        "      - run: |",
        `          echo "uses: actions/checkout@${A}"`,
        `      # - uses: actions/checkout@${B} # v1.0.0`,
        `      - uses:actions/checkout@${A}`,
        "",
      ].join("\n"),
    },
  });
  assert.equal(out.stderr, "");
  assert.equal(out.status, 0);
  const why = "a uses: key this script cannot read (flow mapping, block scalar, text)";
  assert.deepEqual(out.stdout.trimEnd().split("\n"), [
    `skipped: .github/workflows/shapes.yml:4: ${why}`,
    `skipped: .github/workflows/shapes.yml:5: ${why}`,
    `skipped: .github/workflows/shapes.yml:8: ${why}`,
    `skipped: .github/workflows/shapes.yml:10: ${why}`,
    "checked 0 pins, skipped 4",
  ]);
});
