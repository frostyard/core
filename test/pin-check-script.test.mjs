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

function run({ workflows = {}, actions = {}, fixture = [], env = {}, script = adrScript() }) {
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
    writeFileSync(path.join(dir, "check.sh"), script);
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

// The locale regression (issue 299). The case is real only where Bash, under
// en_US.UTF-8, matches a `[0-9]` range to the fixture's non-ASCII numerals. A
// probe checks that on this host with a calendar-shaped range written here, not
// read from the ADR; the mutation test below then shows that the ADR's own
// script reads these dates as calendar tags once it lacks its forced C locale.
// Where the locale is missing or Bash classifies the numerals otherwise, the
// tests skip with the probe's reason, so a pass never claims coverage it did
// not get. Any other probe result is an error.
const UTF8_LOCALE = "en_US.UTF-8";
const NON_ASCII_DATES = ["٢٠٢٦.١١.٣٠.١", "２０２６.１１.３０.１"];
const FORCED_C = "export LC_ALL=C";
const CALENDAR_RANGE = String.raw`^([0-9]{4})\.([0-9]{2})\.([0-9]{2})\.[0-9]+$`;

// Prints match or no for each sample; any other [[ =~ ]] status (2 for an
// invalid pattern) ends the probe with status 3.
const PROBE = `for s in "$@"; do
  [[ $s =~ $PATTERN ]]
  rc=$?
  case $rc in
    0) echo match ;;
    1) echo no ;;
    *) echo "probe: [[ =~ ]] returned $rc for $s" >&2; exit 3 ;;
  esac
done`;

function probeLocale({ locale = UTF8_LOCALE, bash = "bash", samples = NON_ASCII_DATES, pattern = CALENDAR_RANGE } = {}) {
  const result = spawnSync(bash, ["-c", PROBE, "probe", ...samples], {
    encoding: "utf8",
    env: { ...process.env, LC_ALL: locale, LANG: locale, PATTERN: pattern },
  });
  if (result.error) throw new Error(`locale probe could not run ${bash}: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`locale probe exited ${result.status}: ${result.stderr.trim()}`);
  // The only stderr accepted is Bash's 1 warning that it cannot set the
  // requested locale; Bash names itself by the command it was started as. Bash
  // adds the strerror text only when setlocale sets errno, so the warning ends
  // at the locale's parenthesis or goes on with ": No such file or directory".
  const warning = `${bash}: warning: setlocale: LC_ALL: cannot change locale (${locale})`;
  const fellBack = [`${warning}\n`, `${warning}: No such file or directory\n`].includes(result.stderr);
  if (result.stderr !== "" && !fellBack) throw new Error(`locale probe wrote to stderr: ${result.stderr.trim()}`);
  // Exactly 1 line per sample, each ending in 1 newline: no padding, no blank line.
  const lines = result.stdout.endsWith("\n") ? result.stdout.slice(0, -1).split("\n") : [];
  if (lines.length !== samples.length || lines.some((l) => l !== "match" && l !== "no")) {
    throw new Error(`locale probe printed ${JSON.stringify(result.stdout)}, not 1 match or no for each sample`);
  }
  if (fellBack) {
    return { supported: false, reason: `missing evidence: locale ${locale} is not available to Bash (${result.stderr.trim()})` };
  }
  const unmatched = samples.filter((_, i) => lines[i] !== "match");
  if (unmatched.length > 0) {
    return {
      supported: false,
      reason: `missing evidence: Bash under ${locale} does not match the calendar range [0-9] to ${unmatched.join(", ")}`,
    };
  }
  return { supported: true };
}

// The workflow of the regression: the 2 non-ASCII dates, then a pin whose tag
// is missing upstream, so a run that stops early also misses that bad pin.
const localeCase = {
  env: { LC_ALL: UTF8_LOCALE, LANG: UTF8_LOCALE },
  workflows: {
    "l.yml": steps(
      ...NON_ASCII_DATES.map((c) => `uses: Homebrew/actions/setup-homebrew@b4c226ae32acab42c7c2c0745ad224a1e9958022 # ${c}`),
      `uses: actions/checkout@${C} # v7.0.0`,
    ),
  },
};

function withoutForcedC() {
  const script = adrScript();
  const lines = script.split("\n");
  assert.equal(lines.filter((l) => l === FORCED_C).length, 1, `ADR-0090's script has 1 line ${FORCED_C}`);
  return lines.filter((l) => l !== FORCED_C).join("\n");
}

// Each body takes the test context and a probe result, so the skip path runs
// in the tests below without a host that lacks the locale.
function lateBadPinStillFails(t, probe) {
  if (!probe.supported) {
    t.skip(probe.reason);
    return;
  }
  // The script pins LC_ALL=C itself, so these dates are skipped and the walk goes on.
  const hb = "b4c226ae32acab42c7c2c0745ad224a1e9958022";
  const out = run(localeCase);
  const why = "the comment names no vX.Y[.Z] or YYYY.MM.DD.N tag and no BRANCH YYYY-MM-DD";
  const lines = out.stdout.trimEnd().split("\n");
  assert.equal(lines.at(-1), "checked 1 pins, skipped 2");
  assert.deepEqual(
    lines.slice(0, -1),
    NON_ASCII_DATES.map((c) => `skipped: Homebrew/actions/setup-homebrew@${hb} # ${c} (${why})`),
  );
  assert.equal(out.status, 1, "the later pin with a missing tag still fails the check");
  assert.equal(out.stderr, `actions/checkout@${C}: tag v7.0.0 is missing upstream\n`);
  assert.doesNotMatch(out.stderr, /arithmetic|invalid integer|syntax error/i);
}

function copyWithoutForcedCFails(t, probe) {
  if (!probe.supported) {
    t.skip(probe.reason);
    return;
  }
  // Without its own LC_ALL=C the script reads the first non-ASCII date as a
  // calendar comment, its numeric conversion aborts the walk, and the run
  // exits 0 without the later bad pin: the bug the forced locale fixes.
  const out = run({ ...localeCase, script: withoutForcedC() });
  assert.match(out.stderr, /10#: invalid integer constant/);
  assert.doesNotMatch(out.stderr, /tag v7\.0\.0 is missing upstream/);
  assert.equal(out.stdout, "checked 0 pins, skipped 0\n");
  assert.equal(out.status, 0, "the copy passes a workflow with a bad pin");
}

test("under an en_US UTF-8 locale a non-ASCII date is skipped, checking continues and the later pin still fails", (t) => {
  lateBadPinStillFails(t, probeLocale());
});

test("a copy of the script without its forced C locale stops at a non-ASCII date and misses the later bad pin", (t) => {
  copyWithoutForcedCFails(t, probeLocale());
});

test("the locale probe skips with a reason when the locale is missing or Bash does not match the numerals", () => {
  // A locale name that no host should have: Bash warns, with or without the
  // strerror text, and the probe gives the missing-locale reason. A C library
  // that accepts any name (musl) sets no warning; the probe must still not
  // throw, and then it reports the classification instead.
  const missing = probeLocale({ locale: "xx_XX.UTF-8" });
  assert.equal(missing.supported === true || missing.supported === false, true);
  if (/^missing evidence: locale /.test(missing.reason ?? "")) {
    assert.match(
      missing.reason,
      /^missing evidence: locale xx_XX\.UTF-8 is not available to Bash \(bash: warning: setlocale: LC_ALL: cannot change locale \(xx_XX\.UTF-8\)(: No such file or directory)?\)$/,
    );
  }
  // The C locale exists everywhere and keeps [0-9] ASCII: the classification is unsupported.
  const ascii = probeLocale({ locale: "C" });
  assert.deepEqual(ascii, {
    supported: false,
    reason: `missing evidence: Bash under C does not match the calendar range [0-9] to ${NON_ASCII_DATES.join(", ")}`,
  });
  // An ASCII date matches under C, so the probe tells the 2 results apart.
  assert.deepEqual(probeLocale({ locale: "C", samples: ["2026.11.30.1"] }), { supported: true });
  // A partial match is unsupported too, and the reason names only the date
  // that missed, in either order.
  for (const nonAscii of NON_ASCII_DATES) {
    for (const samples of [["2026.11.30.1", nonAscii], [nonAscii, "2026.11.30.1"]]) {
      const mixed = probeLocale({ locale: "C", samples });
      assert.deepEqual(mixed, {
        supported: false,
        reason: `missing evidence: Bash under C does not match the calendar range [0-9] to ${nonAscii}`,
      });
      assert.doesNotMatch(mixed.reason, /2026\.11\.30\.1/);
    }
  }
  // Both bodies skip on an unsupported probe and run nothing.
  for (const body of [lateBadPinStillFails, copyWithoutForcedCFails]) {
    const skips = [];
    body({ skip: (reason) => skips.push(reason) }, ascii);
    assert.deepEqual(skips, [ascii.reason], body.name);
  }
});

// The probe must end with status 3 and the error for [[ =~ ]] status 2 on the
// first sample. Before it, stderr may hold 1 diagnostic line in which Bash
// itself reports that the pattern did not compile: after Bash's own prefix
// (probe: or bash:, then line N: and warning: when present) and an optional
// [[: or =~: operator, the message starts with words that say the pattern
// did not compile: invalid regular expression, or cannot compile or could
// not compile followed by regex or regular expression. A bare regex or
// regcomp is not such evidence (regex: command not found), nor is a Bash
// error that only contains such a word later on (printf: regex: invalid
// number, printf: bad: invalid number); these and any other stderr fail.
const BASH_PATTERN_DIAGNOSTIC =
  /^(?:probe|bash): (?:line \d+: )?(?:warning: )?(?:(?:\[\[|=~): )?(?:invalid regular expression|(?:cannot|could not) compile (?:regular expression|regex))\b[^\n]*\n/i;
function assertInvalidPatternError(fn, firstSample) {
  let message;
  try {
    fn();
  } catch (error) {
    message = error.message;
  }
  assert.equal(typeof message, "string", "the probe threw");
  const prefix = "locale probe exited 3: ";
  assert.ok(message.startsWith(prefix), `exit 3 expected: ${message}`);
  let rest = message.slice(prefix.length);
  const diagnostic = rest.match(BASH_PATTERN_DIAGNOSTIC);
  if (diagnostic) rest = rest.slice(diagnostic[0].length);
  assert.equal(rest, `probe: [[ =~ ]] returned 2 for ${firstSample}`, `unexpected probe stderr: ${message}`);
}

test("an unexpected locale probe result fails instead of skipping", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "locale-probe-"));
  try {
    const fake = (name, body) => {
      writeFileSync(path.join(dir, name), `#!/usr/bin/env bash\n${body}\n`);
      chmodSync(path.join(dir, name), 0o755);
      return path.join(dir, name);
    };
    // Under C the real Bash that runs each fake meets no setlocale warning,
    // whatever this host has installed; a fake prints the warning itself.
    const probe = (bash, opts = {}) => probeLocale({ locale: "C", bash, ...opts });
    const warn = 'echo "$0: warning: setlocale: LC_ALL: cannot change locale (C): No such file or directory" >&2';
    const warnShort = 'echo "$0: warning: setlocale: LC_ALL: cannot change locale (C)" >&2';
    assert.throws(() => probe(path.join(dir, "no-such-bash")), /locale probe could not run/);
    assert.throws(() => probe(fake("exit2", "exit 2")), /locale probe exited 2/);
    assert.throws(() => probe(fake("noise", "echo match; echo match; echo oops >&2")), /locale probe wrote to stderr: oops/);
    assert.throws(() => probe(fake("short", "echo match")), /not 1 match or no for each sample/);
    assert.throws(() => probe(fake("other", "echo match; echo maybe")), /not 1 match or no for each sample/);
    // Output is exact: no blank line after the samples, no padded token, a final newline.
    assert.throws(() => probe(fake("blank", 'printf "no\\nno\\n\\n"')), /not 1 match or no for each sample/);
    assert.throws(() => probe(fake("padded", 'printf "match\\nmatch   \\n"')), /not 1 match or no for each sample/);
    assert.throws(() => probe(fake("crlf", 'printf "match\\r\\nmatch\\r\\n"')), /not 1 match or no for each sample/);
    assert.throws(() => probe(fake("no-newline", 'printf "match\\nmatch"')), /not 1 match or no for each sample/);
    // An invalid pattern makes [[ =~ ]] return 2, which is not a non-match.
    // Some Bash releases first print their own diagnostic of the pattern.
    assertInvalidPatternError(() => probe("bash", { pattern: "[" }), NON_ASCII_DATES[0]);
    assertInvalidPatternError(() => probe("bash", { pattern: "[", samples: ["2026.11.30.1"] }), "2026.11.30.1");
    // A fake is started as: FAKE -c PROBE probe SAMPLE..., so $4 is the 1st sample.
    let n = 0;
    const rc2 = (pre) => fake(`rc2-${n++}`, `${pre}echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3`);
    assertInvalidPatternError(() => probe(rc2("")), NON_ASCII_DATES[0]);
    assertInvalidPatternError(() => probe(rc2(`echo "probe: line 2: [[: invalid regular expression '[': Unmatched [, [^, [:, [., or [=" >&2; `)), NON_ASCII_DATES[0]);
    assertInvalidPatternError(() => probe(rc2('echo "bash: line 2: warning: [[: invalid regular expression" >&2; ')), NON_ASCII_DATES[0]);
    assertInvalidPatternError(() => probe(rc2('echo "probe: line 2: =~: cannot compile regex" >&2; ')), NON_ASCII_DATES[0]);
    assertInvalidPatternError(() => probe(rc2('echo "probe: could not compile regular expression" >&2; ')), NON_ASCII_DATES[0]);
    // Anything else around the expected error still fails the check.
    const rejects = (body) => assert.throws(() => assertInvalidPatternError(() => probe(fake(`bad-${n++}`, body)), NON_ASCII_DATES[0]), assert.AssertionError, body);
    rejects('echo oops >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    // A Bash error that has nothing to do with the pattern is not excused,
    // even though it says invalid. A real printf in a fake names the fake;
    // the echoed line is what the real probe (started as probe) prints when
    // printf "%d" bad runs just before [[ =~ ]].
    rejects('printf "%d" bad >/dev/null; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: line 2: printf: bad: invalid number" >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    // A word such as regex in an argument of another error is not the
    // pattern's diagnostic either.
    rejects('printf "%d" regex >/dev/null; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: line 2: printf: regex: invalid number" >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: line 2: [[: printf: regcomp: invalid number" >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    // A bare regex or regcomp is no evidence that the pattern did not
    // compile: an undefined command named regex just before [[ =~ ]] makes
    // the real probe print probe: line 2: regex: command not found.
    rejects('regex 2>/dev/null; echo "probe: line 2: regex: command not found" >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: line 2: [[: regex: command not found" >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: line 2: regcomp failed" >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: line 2: invalid regex" >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: line 2: syntax error: invalid arithmetic operator" >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: line 2: invalid regular expression" >&2; echo oops >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: line 2: invalid regular expression" >&2; echo "probe: line 2: invalid regular expression" >&2; echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 3');
    rejects('echo "probe: [[ =~ ]] returned 2 for $4" >&2; echo oops >&2; exit 3');
    rejects('echo "probe: [[ =~ ]] returned 4 for $4" >&2; exit 3');
    rejects('echo "probe: [[ =~ ]] returned 2 for $4" >&2; exit 1');
    rejects("echo match; echo match");
    // The fallback warning alone, with 1 valid line per sample, is the missing locale.
    const bare = fake("fallback", `${warn}; echo no; echo no`);
    assert.deepEqual(probe(bare), {
      supported: false,
      reason: `missing evidence: locale C is not available to Bash (${bare}: warning: setlocale: LC_ALL: cannot change locale (C): No such file or directory)`,
    });
    // Bash omits the strerror text when setlocale leaves errno unset.
    const bareShort = fake("fallback-short", `${warnShort}; echo no; echo no`);
    assert.deepEqual(probe(bareShort), {
      supported: false,
      reason: `missing evidence: locale C is not available to Bash (${bareShort}: warning: setlocale: LC_ALL: cannot change locale (C))`,
    });
    // Either form excuses nothing else.
    assert.throws(() => probe(fake("mixed-short", `${warnShort}; echo oops >&2; echo no; echo no`)), /locale probe wrote to stderr: .*\noops/);
    assert.throws(() => probe(fake("before-short", `echo oops >&2; ${warnShort}; echo no; echo no`)), /locale probe wrote to stderr: oops\n/);
    assert.throws(() => probe(fake("short-then-long", `${warnShort}; ${warn}; echo no; echo no`)), /locale probe wrote to stderr/);
    assert.throws(() => probe(fake("short-trailing", `echo "$0: warning: setlocale: LC_ALL: cannot change locale (C): Invalid argument" >&2; echo no; echo no`)), /locale probe wrote to stderr/);
    assert.throws(() => probe(fake("short-garbled", `${warnShort}; echo no; echo maybe`)), /not 1 match or no for each sample/);
    // The fallback warning does not excuse anything else.
    assert.throws(() => probe(fake("mixed", `${warn}; echo oops >&2; echo no; echo no`)), /locale probe wrote to stderr: .*\noops/);
    assert.throws(() => probe(fake("before", `echo oops >&2; ${warn}; echo no; echo no`)), /locale probe wrote to stderr: oops\n/);
    assert.throws(() => probe(fake("twice", `${warn}; ${warn}; echo no; echo no`)), /locale probe wrote to stderr/);
    assert.throws(
      () => probe(fake("elsewhere", 'echo "$0: warning: setlocale: LC_ALL: cannot change locale (xx_XX.UTF-8): No such file or directory" >&2; echo no; echo no')),
      /locale probe wrote to stderr/,
    );
    assert.throws(() => probe(fake("garbled", `${warn}; echo no; echo maybe`)), /not 1 match or no for each sample/);
    assert.throws(() => probe(fake("silent", warn)), /not 1 match or no for each sample/);
    assert.throws(() => probe(fake("exit1", `${warn}; echo no; echo no; exit 1`)), /locale probe exited 1/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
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
