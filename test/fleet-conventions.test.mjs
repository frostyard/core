import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { promisify } from "node:util";
import { fileURLToPath, pathToFileURL } from "node:url";

import { parse } from "yaml";

import { dependabotGaps } from "../scripts/lib/dependabot.mjs";
import {
  TRIAGE_CALLER_GRANT,
  TRIAGE_CALLER_REQUIRED,
  checkFleetConventions,
  claudeActionGaps,
  pullRequestTargetGaps,
  summaryLine,
  triageCallerGrantGaps,
} from "../scripts/lib/fleet-conventions.mjs";

const execFileAsync = promisify(execFile);
const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function makeRepositoriesRoot(declarations) {
  const root = await mkdtemp(path.join(os.tmpdir(), "core-fleet-"));
  for (const declaration of declarations) {
    const ownerDir = path.join(root, declaration.repository.owner);
    await mkdir(ownerDir, { recursive: true });
    await writeFile(
      path.join(ownerDir, `${declaration.repository.name}.json`),
      JSON.stringify(declaration),
    );
  }
  return root;
}

// Fake GitHub contents and tree APIs. A contents directory lists its files
// and each subdirectory once as type "dir". A tree lists all file paths.
function fakeFetch(files) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(url);
    const treeMatch = /\/repos\/([^/]+)\/([^/]+)\/git\/trees\/HEAD\?recursive=1$/.exec(url);
    if (treeMatch) {
      const [, owner, name] = treeMatch;
      const prefix = `${owner}/${name}/`;
      const override = files[`${prefix}:tree`];
      if (override !== undefined) {
        const { status, body } = override;
        return { status, ok: status >= 200 && status < 300, text: async () => body };
      }
      const tree = Object.keys(files)
        .filter((key) => key.startsWith(prefix))
        .map((key) => ({ path: key.slice(prefix.length), type: "blob" }));
      return { status: 200, ok: true, text: async () => JSON.stringify({ tree, truncated: false }) };
    }
    const match = /\/repos\/([^/]+)\/([^/]+)\/contents\/(.+)$/.exec(url);
    const [, owner, name, filePath] = match;
    const content = files[`${owner}/${name}/${filePath}`];
    if (content !== undefined) {
      return { status: 200, ok: true, text: async () => content };
    }
    const prefix = `${owner}/${name}/${filePath}/`;
    const children = new Map();
    for (const key of Object.keys(files).filter((k) => k.startsWith(prefix))) {
      const [child, ...rest] = key.slice(prefix.length).split("/");
      if (!children.has(child)) children.set(child, rest.length > 0 ? "dir" : "file");
    }
    const listing = [...children].map(([name, type]) => ({ type, name }));
    if (listing.length > 0) {
      return { status: 200, ok: true, text: async () => JSON.stringify(listing) };
    }
    return { status: 404, ok: false, text: async () => "" };
  };
  fetchImpl.calls = calls;
  return fetchImpl;
}

const MAKEFILE = "verify:\n\t@true\ncheck:\n\t@true\nci:\n\t@true\n";
const AGENTS = "# repo\n\nRun `make ci` before you push.\n";
const CI_YML = "on: [pull_request]\njobs:\n  ci:\n    steps:\n      - run: make ci\n";
const DEPENDABOT_PATH = ".github/dependabot.yml";
const DEPENDABOT_ENTRY = `  - package-ecosystem: github-actions
    directory: "/"
    schedule:
      interval: monthly
    groups:
      all:
        patterns: ["*"]
`;
const DEPENDABOT_YML = `version: 2\nupdates:\n${DEPENDABOT_ENTRY}`;
const TREE_URL = "https://api.github.com/repos/frostyard/repo/git/trees/HEAD?recursive=1";

// The files of a repository that passes every check, under owner/name.
function conformant(owner, name, extra = {}) {
  const base = {
    "mise.toml": '[tools]\ngo = "1.26"\n',
    "mise.lock": "lockfile_version = 1\n",
    Makefile: MAKEFILE,
    "AGENTS.md": AGENTS,
    ".github/workflows/ci.yml": CI_YML,
    [DEPENDABOT_PATH]: DEPENDABOT_YML,
    ...extra,
  };
  return Object.fromEntries(
    Object.entries(base)
      .filter(([, content]) => content !== null)
      .map(([file, content]) => [`${owner}/${name}/${file}`, content]),
  );
}

test("a conformant Go repository and a conformant Node repository pass", async () => {
  const root = await makeRepositoriesRoot([
    {
      repository: { owner: "frostyard", name: "gorepo" },
      fleet_state: "enabled",
    },
    {
      repository: { owner: "frostyard", name: "noderepo" },
      fleet_state: "enabled",
    },
  ]);
  const fetchImpl = fakeFetch({
    "frostyard/gorepo/mise.toml": '[tools]\ngo = "1.26"\n',
    "frostyard/gorepo/mise.lock": "lockfile_version = 1\n",
    "frostyard/gorepo/go.mod": "module example.com/gorepo\n",
    "frostyard/gorepo/Makefile":
      "verify:\n\t@true\ncheck:\n\t@true\nci:\n\t@true\n",
    "frostyard/gorepo/AGENTS.md": AGENTS,
    "frostyard/gorepo/.github/workflows/ci.yml": CI_YML,
    [`frostyard/gorepo/${DEPENDABOT_PATH}`]: DEPENDABOT_YML + DEPENDABOT_ENTRY.replace("github-actions", "gomod"),
    "frostyard/noderepo/mise.toml": '[tools]\nnode = "22"\n',
    "frostyard/noderepo/mise.lock": "lockfile_version = 1\n",
    "frostyard/noderepo/package.json": JSON.stringify({
      scripts: { verify: "npm test", check: "npm test" },
    }),
    "frostyard/noderepo/Makefile":
      "verify:\n\t@true\ncheck:\n\t@true\nci:\n\t@true\n",
    "frostyard/noderepo/AGENTS.md": AGENTS,
    "frostyard/noderepo/.github/workflows/ci.yml": CI_YML,
    [`frostyard/noderepo/${DEPENDABOT_PATH}`]: DEPENDABOT_YML + DEPENDABOT_ENTRY.replace("github-actions", "npm"),
  });

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results, [
    { label: "frostyard/gorepo", failures: [], workflows: 1 },
    { label: "frostyard/noderepo", failures: [], workflows: 1 },
  ]);
  assert.deepEqual(fetchImpl.calls.filter((url) => url.includes("/git/trees/")), [
    "https://api.github.com/repos/frostyard/gorepo/git/trees/HEAD?recursive=1",
    "https://api.github.com/repos/frostyard/noderepo/git/trees/HEAD?recursive=1",
  ]);
});

test("a repository with package.json but no Makefile fails naming Makefile", async () => {
  const root = await makeRepositoriesRoot([
    {
      repository: { owner: "frostyard", name: "noderepo" },
      fleet_state: "enabled",
    },
  ]);
  const fetchImpl = fakeFetch({
    "frostyard/noderepo/mise.toml": '[tools]\nnode = "22"\n',
    "frostyard/noderepo/mise.lock": "lockfile_version = 1\n",
    "frostyard/noderepo/package.json": JSON.stringify({
      scripts: { verify: "npm test", check: "npm test" },
    }),
    [`frostyard/noderepo/${DEPENDABOT_PATH}`]: DEPENDABOT_YML + DEPENDABOT_ENTRY.replace("github-actions", "npm"),
  });

  const [result] = await checkFleetConventions(fetchImpl, root);

  assert.equal(result.label, "frostyard/noderepo");
  assert.ok(
    result.failures.some((failure) => failure.includes("Makefile")),
    `expected a Makefile failure, got: ${result.failures.join("; ")}`,
  );
});

test("a repository missing mise.lock fails naming mise.lock", async () => {
  const root = await makeRepositoriesRoot([
    {
      repository: { owner: "frostyard", name: "gorepo" },
      fleet_state: "enabled",
    },
  ]);
  const fetchImpl = fakeFetch({
    "frostyard/gorepo/mise.toml": '[tools]\ngo = "1.26"\n',
    "frostyard/gorepo/go.mod": "module example.com/gorepo\n",
    "frostyard/gorepo/Makefile":
      "verify:\n\t@true\ncheck:\n\t@true\nci:\n\t@true\n",
    [`frostyard/gorepo/${DEPENDABOT_PATH}`]: DEPENDABOT_YML + DEPENDABOT_ENTRY.replace("github-actions", "gomod"),
  });

  const [result] = await checkFleetConventions(fetchImpl, root);

  assert.equal(result.label, "frostyard/gorepo");
  assert.ok(
    result.failures.some((failure) => failure.includes("mise.lock")),
    `expected a mise.lock failure, got: ${result.failures.join("; ")}`,
  );
});

test("a Makefile lacking a verify: target fails naming the target", async () => {
  const root = await makeRepositoriesRoot([
    {
      repository: { owner: "frostyard", name: "gorepo" },
      fleet_state: "enabled",
    },
  ]);
  const fetchImpl = fakeFetch({
    "frostyard/gorepo/mise.toml": '[tools]\ngo = "1.26"\n',
    "frostyard/gorepo/mise.lock": "lockfile_version = 1\n",
    "frostyard/gorepo/go.mod": "module example.com/gorepo\n",
    "frostyard/gorepo/Makefile": "check:\n\t@true\nci:\n\t@true\n",
    [`frostyard/gorepo/${DEPENDABOT_PATH}`]: DEPENDABOT_YML + DEPENDABOT_ENTRY.replace("github-actions", "gomod"),
  });

  const [result] = await checkFleetConventions(fetchImpl, root);

  assert.equal(result.label, "frostyard/gorepo");
  assert.ok(
    result.failures.some((failure) => failure.includes("verify:")),
    `expected a verify: target failure, got: ${result.failures.join("; ")}`,
  );
});

test("a disabled declaration is not fetched", async () => {
  const root = await makeRepositoriesRoot([
    {
      repository: { owner: "frostyard", name: "disabled" },
      fleet_state: "disabled",
    },
  ]);
  const fetchImpl = fakeFetch({});

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results, []);
  assert.deepEqual(fetchImpl.calls, []);
});

test("given repositories replace the enabled declarations", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "declared" }, fleet_state: "enabled" },
  ]);
  const fetchImpl = fakeFetch(conformant("bketelsen", "fleet"));

  const results = await checkFleetConventions(fetchImpl, root, [{ owner: "bketelsen", name: "fleet" }]);

  assert.deepEqual(results, [{ label: "bketelsen/fleet", failures: [], workflows: 1 }]);
  assert.ok(fetchImpl.calls.every((url) => url.includes("/repos/bketelsen/fleet/")));
});

async function checkOne(extra) {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "repo" }, fleet_state: "enabled" },
  ]);
  const [result] = await checkFleetConventions(fakeFetch(conformant("frostyard", "repo", extra)), root);
  return result.failures;
}

async function checkB13(fetchImpl) {
  const [result] = await checkFleetConventions(fetchImpl, "", [{ owner: "frostyard", name: "repo" }]);
  return result.failures;
}

for (const [name, text, expected, files] of [
  ["a weekly entry", DEPENDABOT_YML.replace("monthly", "weekly"), ["B13: github-actions /: schedule"]],
  ["a second group", `${DEPENDABOT_YML}      also:\n        patterns: ["example*"]\n`,
    ['B13: github-actions /: not exactly 1 ["*"] group']],
  ["two entries for one ecosystem", DEPENDABOT_YML + DEPENDABOT_ENTRY, ["B13: github-actions: 2 entries"]],
  ["a group-by", `${DEPENDABOT_YML}        group-by: dependency-name\n`, ["B13: github-actions /: group-by"]],
  ["go.mod without a gomod entry", DEPENDABOT_YML, ["B13: no entry for gomod"], { "go.mod": "module example.com/repo\n" }],
  ["a gomod entry without a github-actions entry", DEPENDABOT_YML.replace("github-actions", "gomod"),
    ["B13: no entry for github-actions"], { "go.mod": "module example.com/repo\n" }],
  ["an empty file", "", ["B13: no entry for github-actions", "B13: (unparsed) updates"]],
  ["invalid YAML", `${DEPENDABOT_YML}broken: [\n`, ["B13: (unparsed) updates"]],
]) {
  test(`B13 rejects ${name}`, async () => {
    const fetchImpl = fakeFetch(conformant("frostyard", "repo", { ...files, [DEPENDABOT_PATH]: text }));
    assert.deepEqual(await checkB13(fetchImpl), expected);
  });
}

const PROBLEM_INTAKE_FIXTURES = [
  {
    path: "test/fixtures/triage/repos/frostyard__chairlift/v0.14.0/go.mod",
    sha: "eb0c7f4135d834ca87c85aa1addd1e892a227910",
  },
  {
    path: "test/fixtures/triage/repos/frostyard__chairlift/v0.15.0/go.mod",
    sha: "eb0c7f4135d834ca87c85aa1addd1e892a227910",
  },
  {
    path: "test/fixtures/triage/repos/frostyard__chairlift/v2.0.0/go.mod",
    sha: "d9a267609665c0f9418d0881204cd8d1d4b00a2f",
  },
  {
    path: "test/fixtures/triage/repos/frostyard__nsl/v0.9.2/app/src-tauri/Cargo.toml",
    sha: "ec924b2de5056546dad424fb42ff3afdeea7d86b",
  },
  {
    path: "test/fixtures/triage/repos/frostyard__nsl/v0.9.3/app/src-tauri/Cargo.toml",
    sha: "ec924b2de5056546dad424fb42ff3afdeea7d86b",
  },
];

async function checkB13Record(owner, name, files) {
  const tree = JSON.stringify({
    truncated: false,
    tree: [
      { path: DEPENDABOT_PATH, type: "blob", sha: "a".repeat(40) },
      ...files.map((file) => ({ type: "blob", ...file })),
    ],
  });
  const fetchImpl = fakeFetch(conformant(owner, name, {
    [DEPENDABOT_PATH]: DEPENDABOT_YML + DEPENDABOT_ENTRY.replace("github-actions", "npm"),
    ":tree": { status: 200, body: tree },
  }));
  const [result] = await checkFleetConventions(fetchImpl, "", [{ owner, name }]);
  return { label: result.label, failures: result.failures, calls: fetchImpl.calls };
}

async function checkB13For(owner, name, files) {
  return (await checkB13Record(owner, name, files)).failures;
}

test("B13 exempts the exact reviewed problem-intake blobs through the gate", async () => {
  assert.deepEqual(
    await checkB13For("frostyard", "problem-intake", [...PROBLEM_INTAKE_FIXTURES, { path: "package.json" }]),
    [],
  );
});

test("B13 gives another repository with the same paths and blobs no exemption", async () => {
  assert.deepEqual(
    await checkB13For("frostyard", "another-repo", [...PROBLEM_INTAKE_FIXTURES, { path: "package.json" }]),
    ["B13: no entry for cargo", "B13: no entry for gomod"],
  );
});

// The targeted route passes its OWNER/REPO argument through unchanged, and a
// mixed-case spelling reaches GitHub as the same repository, but the B13
// registry key is an exact string (ADR-0093): only the exact casing exempts
// the reviewed blobs. The label and the API path keep the case the argument
// had, so the identity the gate reads is the identity it was given.
test("B13 keys the exemption on the exact owner and repository casing", async () => {
  const files = [...PROBLEM_INTAKE_FIXTURES, { path: "package.json" }];
  const gaps = ["B13: no entry for cargo", "B13: no entry for gomod"];
  for (const [owner, name, expected] of [
    ["frostyard", "problem-intake", []],
    ["Frostyard", "problem-intake", gaps],
    ["frostyard", "Problem-Intake", gaps],
    ["Frostyard", "Problem-Intake", gaps],
  ]) {
    const { label, failures, calls } = await checkB13Record(owner, name, files);
    assert.equal(label, `${owner}/${name}`);
    assert.deepEqual(failures, expected, `${owner}/${name}`);
    assert.ok(
      calls.includes(`https://api.github.com/repos/${owner}/${name}/contents/${DEPENDABOT_PATH}`),
      `${owner}/${name}: Dependabot file read at the given case`,
    );
    assert.ok(
      calls.includes(`https://api.github.com/repos/${owner}/${name}/git/trees/HEAD?recursive=1`),
      `${owner}/${name}: tree read at the given case`,
    );
  }
});

// The real CLI, with an offline fetch stub in place of the GitHub API: GitHub
// answers a mixed-case spelling as the same repository, so only the registry
// key's exact case can decide the B13 result. A CLI that lowercases its
// OWNER/REPO captures would print the lowercase spelling and grant the
// exemption for Frostyard/Problem-Intake, so both runs assert the exit status,
// the printed spelling and the exact B13 gaps.
test("B13: the CLI reads the exemption at the OWNER/REPO case it was given", async () => {
  const contents = {
    "mise.toml": '[tools]\ngo = "1.26"\n',
    "mise.lock": "lockfile_version = 1\n",
    Makefile: MAKEFILE,
    "AGENTS.md": AGENTS,
    ".github/workflows": JSON.stringify([{ type: "file", name: "ci.yml" }]),
    ".github/workflows/ci.yml": CI_YML,
    [DEPENDABOT_PATH]: DEPENDABOT_YML + DEPENDABOT_ENTRY.replace("github-actions", "npm"),
  };
  const tree = {
    truncated: false,
    tree: [
      { path: DEPENDABOT_PATH, type: "blob", sha: "a".repeat(40) },
      ...PROBLEM_INTAKE_FIXTURES.map((file) => ({ type: "blob", ...file })),
    ],
  };
  const stub = [
    "// Offline GitHub stub for the B13 CLI identity test: no network, and a",
    "// request outside the reviewed problem-intake shape fails the run.",
    'const API = "https://api.github.com/repos/";',
    `const CONTENTS = ${JSON.stringify(contents)};`,
    `const TREE = ${JSON.stringify(tree)};`,
    "const response = (status, body) => ({",
    "  status,",
    "  ok: status >= 200 && status < 300,",
    "  text: async () => body,",
    "});",
    "globalThis.fetch = async (url) => {",
    '  if (!url.startsWith(API)) throw new Error("offline stub: unexpected request " + url);',
    '  const [owner, name, ...rest] = url.slice(API.length).split("/");',
    '  const target = rest.join("/");',
    '  if (owner.toLowerCase() !== "frostyard" || name.toLowerCase() !== "problem-intake") {',
    '    throw new Error("offline stub: unexpected repository " + owner + "/" + name);',
    "  }",
    '  if (target === "git/trees/HEAD?recursive=1") return response(200, JSON.stringify(TREE));',
    '  if (!target.startsWith("contents/")) {',
    '    throw new Error("offline stub: unexpected request " + url);',
    "  }",
    '  const filePath = target.slice("contents/".length);',
    '  return Object.hasOwn(CONTENTS, filePath) ? response(200, CONTENTS[filePath]) : response(404, "");',
    "};",
    "",
  ].join("\n");
  const root = await mkdtemp(path.join(os.tmpdir(), "core-cli-b13-"));
  const stubPath = path.join(root, "offline-fetch.mjs");
  await writeFile(stubPath, stub);
  const cliPath = path.join(repoRoot, "scripts/check-fleet-conventions.mjs");
  const summary = "1 repositories checked, 1 workflow files read";
  for (const [argument, status, line] of [
    ["frostyard/problem-intake", 0, "ok frostyard/problem-intake"],
    [
      "Frostyard/Problem-Intake",
      1,
      "FAIL Frostyard/Problem-Intake: B13: no entry for cargo; B13: no entry for gomod",
    ],
  ]) {
    let run;
    try {
      const { stdout, stderr } = await execFileAsync(process.execPath, [
        "--import",
        pathToFileURL(stubPath).href,
        cliPath,
        argument,
      ], { cwd: repoRoot });
      run = { status: 0, stdout, stderr };
    } catch (error) {
      run = { status: error.code, stdout: error.stdout ?? "", stderr: error.stderr ?? "" };
    }
    assert.equal(run.status, status, `${argument}: ${run.stderr}`);
    assert.deepEqual(run.stdout.trim().split("\n"), [line, summary], argument);
  }
});

test("B13 reports a real manifest beside an exempt fixture path", async () => {
  assert.deepEqual(
    await checkB13For("frostyard", "problem-intake", [
      ...PROBLEM_INTAKE_FIXTURES,
      { path: "package.json" },
      { path: "test/fixtures/triage/repos/go.mod" },
    ]),
    ["B13: no entry for gomod"],
  );
});

test("B13 rejects an exempt path with changed or missing contents", async () => {
  const goMod = PROBLEM_INTAKE_FIXTURES[0];
  for (const file of [
    { path: goMod.path, sha: "0".repeat(40) },
    { path: goMod.path, sha: "not-a-sha" },
    { path: goMod.path },
  ]) {
    assert.deepEqual(
      await checkB13For("frostyard", "problem-intake", [file, { path: "package.json" }]),
      ["B13: no entry for gomod"],
      JSON.stringify(file),
    );
  }
});

test("B13 reports a missing Dependabot file without fetching the tree", async () => {
  const fetchImpl = fakeFetch(conformant("frostyard", "repo", { [DEPENDABOT_PATH]: null }));
  assert.deepEqual(await checkB13(fetchImpl), ["B13: .github/dependabot.yml missing"]);
  assert.ok(!fetchImpl.calls.some((url) => url.includes("/git/trees/")));
});

for (const [name, status, body, reason] of [
  ["a truncated tree", 200, '{"tree":[],"truncated":true}', "git tree listing is truncated"],
  ["tree status 500", 500, "", "git tree request failed with status 500"],
  ["tree status 404", 404, "", "git tree request failed with status 404"],
  ["a tree body that is not JSON", 200, "<html>", "git tree listing is not readable"],
  ["a tree body without an array", 200, '{"tree":{}}', "git tree listing is not readable"],
]) {
  test(`B13 fails closed on ${name}`, async () => {
    const fetchImpl = fakeFetch(conformant("frostyard", "repo", { ":tree": { status, body } }));
    assert.deepEqual(await checkB13(fetchImpl), [`frostyard/repo: ${reason}`]);
  });
}

test("B13 fails closed on a tree listing without the Dependabot blob", async () => {
  // The contents API just returned the file, so a listing without it is not
  // this repository's tree: an empty listing and a non-blob path both fail.
  for (const listing of [{ tree: [], truncated: false },
    { tree: [{ path: DEPENDABOT_PATH, type: "tree" }], truncated: false }]) {
    const fetchImpl = fakeFetch(conformant("frostyard", "repo", {
      ":tree": { status: 200, body: JSON.stringify(listing) },
    }));
    assert.deepEqual(await checkB13(fetchImpl), ["frostyard/repo: git tree listing is not readable"]);
  }
});

test("B13 fails closed when fetching the tree throws", async () => {
  const files = fakeFetch(conformant("frostyard", "repo"));
  const fetchImpl = async (url) => {
    if (url === TREE_URL) throw new Error("network failure");
    return files(url);
  };
  assert.deepEqual(await checkB13(fetchImpl), ["frostyard/repo: git tree request failed: network failure"]);
});

test("B13 checks only blobs and requests raw contents and a JSON tree", async (t) => {
  const previousToken = process.env.GITHUB_TOKEN;
  t.after(() => {
    if (previousToken === undefined) delete process.env.GITHUB_TOKEN;
    else process.env.GITHUB_TOKEN = previousToken;
  });
  // Only the blob entries are read; the tree and commit entries are ignored,
  // and the Dependabot blob is the one the gate requires to trust the listing.
  const body = JSON.stringify({
    truncated: false,
    tree: [{ path: DEPENDABOT_PATH, type: "blob" },
      { path: "go.mod", type: "tree" }, { path: "package.json", type: "commit" }],
  });
  const files = fakeFetch(conformant("frostyard", "repo", { ":tree": { status: 200, body } }));
  const calls = new Map();
  const fetchImpl = (url, { headers }) => {
    calls.set(url, headers);
    return files(url);
  };
  for (const token of ["", "test-token"]) {
    process.env.GITHUB_TOKEN = token;
    calls.clear();
    assert.deepEqual(await checkB13(fetchImpl), []);
    const auth = token ? { Authorization: `Bearer ${token}` } : {};
    assert.deepEqual(calls.get(`https://api.github.com/repos/frostyard/repo/contents/${DEPENDABOT_PATH}`), {
      Accept: "application/vnd.github.raw+json", ...auth,
    });
    assert.deepEqual(calls.get(TREE_URL), { Accept: "application/vnd.github+json", ...auth });
  }
});

test("dependabotGaps accepts a passing Dependabot file", () => {
  assert.deepEqual(dependabotGaps([], DEPENDABOT_YML), []);
});

test("dependabotGaps reports unparsed updates once and after missing ecosystems", () => {
  assert.deepEqual(dependabotGaps([], ""), ["no entry for github-actions", "(unparsed) updates"]);
});

test("dependabotGaps ignores manifests under .agents/skills", () => {
  assert.deepEqual(dependabotGaps([".agents/skills/x/go.mod"], DEPENDABOT_YML), []);
});

test("B19: an AGENTS.md that does not name make ci fails", async () => {
  assert.deepEqual(await checkOne({ "AGENTS.md": "Run `make check` and `make ci-local`.\n" }), [
    "B19: AGENTS.md does not name make ci",
  ]);
  assert.deepEqual(await checkOne({ "AGENTS.md": null }), ["B19: AGENTS.md missing"]);
});

test("B12: a missing ci.yml, or a ci.yml that skips part of make ci, fails", async () => {
  assert.deepEqual(await checkOne({ ".github/workflows/ci.yml": null }), [
    "B12: .github/workflows/ci.yml missing",
  ]);
  const makefile = "verify:\n\t@true\ncheck:\n\t@true\nci: verify\n\tgo test -race ./...\n";
  assert.deepEqual(
    await checkOne({ ".github/workflows/ci.yml": "on:\n  push:\n    branches: [main]\njobs:\n  a:\n    steps:\n      - run: make ci\n" }),
    ["B12: ci.yml does not run on pull_request"],
  );
  const workflow = "on: [pull_request]\njobs:\n  a:\n    steps:\n      - run: make verify\n";
  assert.deepEqual(await checkOne({ Makefile: makefile, ".github/workflows/ci.yml": workflow }), [
    "B12: ci.yml does not run go test -race ./...",
  ]);
});

test("B19: a lint job outside make ci fails; the same tool inside make ci passes", async () => {
  const lint =
    "on:\n  pull_request:\njobs:\n  lint:\n    steps:\n      - uses: golangci/golangci-lint-action@0123456789012345678901234567890123456789 # v9\n      - run: shellcheck scripts/*.sh\n";
  assert.deepEqual(await checkOne({ ".github/workflows/lint.yml": lint }), [
    "B19: lint or format outside make ci: shellcheck in lint.yml",
    "B19: lint or format outside make ci: golangci/golangci-lint-action (golangci-lint) in lint.yml",
  ]);
  const makefile = "verify: lint\n\t@true\ncheck:\n\t@true\nci: verify\n\nlint:\n\tgolangci-lint run\n\t./scripts/shell-lint.sh\n";
  assert.deepEqual(
    await checkOne({
      Makefile: makefile,
      ".github/workflows/lint.yml": lint,
      "scripts/shell-lint.sh": "#!/bin/sh\nexec shellcheck scripts/*.sh\n",
    }),
    [],
  );
});

test("B19: a lint check in a workflow that does not run on pull requests is not read", async () => {
  const release = "on:\n  push:\n    tags: ['v*']\njobs:\n  lint:\n    if: github.event_name != 'pull_request'\n    steps:\n      - run: golangci-lint run\n";
  assert.deepEqual(await checkOne({ ".github/workflows/release.yml": release }), []);
});

test("pullRequestTargetGaps allows exactly the 2 PR triage caller names", () => {
  assert.deepEqual(pullRequestTargetGaps({
    "risk-paths.yml": "on: pull_request_target\n",
    "risk-paths-caller.yml": "on: pull_request_target\n",
  }), []);
  assert.deepEqual(pullRequestTargetGaps({
    "risk-paths.yaml": "on: pull_request_target\n",
    "x-risk-paths.yml": "on: pull_request_target\n",
  }), ["risk-paths.yaml", "x-risk-paths.yml"]);
});

test("pullRequestTargetGaps detects block and flow triggers", () => {
  assert.deepEqual(pullRequestTargetGaps({
    "deploy.yml": "on:\n  pull_request_target:\n    types: [labeled]\n",
  }), ["deploy.yml"]);
  assert.deepEqual(pullRequestTargetGaps({
    "deploy.yml": "on: [push, pull_request_target]\n",
  }), ["deploy.yml"]);
});

test("pullRequestTargetGaps ignores comments, jobs and other events", () => {
  assert.deepEqual(pullRequestTargetGaps({
    "comment.yml": "# on: pull_request_target\non: push # pull_request_target\n",
    "jobs.yml": "on: push\njobs:\n  pull_request_target:\n    runs-on: ubuntu-latest\n",
    "pr.yml": "on: pull_request\n",
  }), []);
});

test("pullRequestTargetGaps handles no workflows and sorts gaps", () => {
  assert.deepEqual(pullRequestTargetGaps({}), []);
  assert.deepEqual(pullRequestTargetGaps({
    "z.yml": "on: pull_request_target\n",
    "a.yml": "on: pull_request_target\n",
  }), ["a.yml", "z.yml"]);
});

test("a non-caller pull_request_target workflow fails with its file name", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "repo" }, fleet_state: "enabled" },
  ]);
  const fetchImpl = fakeFetch(conformant("frostyard", "repo", {
    ".github/workflows/publish.yml": "on: pull_request_target\n",
  }));

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results, [{
    label: "frostyard/repo",
    failures: ["pull_request_target: publish.yml runs on pull_request_target; only the PR triage caller (risk-paths.yml, risk-paths-caller.yml) may"],
    workflows: 2,
  }]);
});

test("a .yaml pull_request_target workflow fails with its file name and counts workflows", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "repo" }, fleet_state: "enabled" },
  ]);
  const fetchImpl = fakeFetch(conformant("frostyard", "repo", {
    ".github/workflows/x.yaml": "on: pull_request_target\n",
  }));

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results, [{
    label: "frostyard/repo",
    failures: ["pull_request_target: x.yaml runs on pull_request_target; only the PR triage caller (risk-paths.yml, risk-paths-caller.yml) may"],
    workflows: 2,
  }]);
});

test("summaryLine counts repositories and workflow files, including zero and missing counts", () => {
  assert.equal(summaryLine([]), "0 repositories checked, 0 workflow files read");
  assert.equal(summaryLine([{ workflows: 2 }]), "1 repositories checked, 2 workflow files read");
  assert.equal(summaryLine([{ workflows: 3 }, { workflows: 0 }]), "2 repositories checked, 3 workflow files read");
  assert.equal(summaryLine([{}]), "1 repositories checked, 0 workflow files read");
});

test("a PR triage caller on pull_request_target passes and counts workflows", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "repo" }, fleet_state: "enabled" },
  ]);
  const fetchImpl = fakeFetch(conformant("frostyard", "repo", {
    ".github/workflows/risk-paths.yml": "on: pull_request_target\n",
  }));

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results, [{ label: "frostyard/repo", failures: [], workflows: 2 }]);
});

test("the workflows directory listing is fetched once per repository", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "one" }, fleet_state: "enabled" },
    { repository: { owner: "frostyard", name: "two" }, fleet_state: "enabled" },
  ]);
  const fetchImpl = fakeFetch({
    ...conformant("frostyard", "one"),
    ...conformant("frostyard", "two", {
      ".github/workflows/risk-paths.yml": "on: pull_request_target\n",
    }),
  });

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results.map(({ workflows }) => workflows), [1, 2]);
  const listingCalls = fetchImpl.calls.filter((url) => url.endsWith("/contents/.github/workflows"));
  assert.deepEqual(listingCalls, [
    "https://api.github.com/repos/frostyard/one/contents/.github/workflows",
    "https://api.github.com/repos/frostyard/two/contents/.github/workflows",
  ]);
});

const TRIAGE_USE = `frostyard/core/.github/workflows/pr-triage.yml@${"a".repeat(40)}`;
const REQUIRED_GRANT = "    permissions:\n      contents: read\n      pull-requests: write\n";
const callerWorkflow = (grant = "", uses = TRIAGE_USE, top = "") =>
  `${top}on: pull_request_target\njobs:\n  pr-triage:\n    uses: ${uses}\n${grant}`;
const grantGaps = (text) => triageCallerGrantGaps({ "risk-paths.yml": text });
const gapPrefix = "risk-paths.yml: job pr-triage: ";

test("triage caller grant constants pin and freeze the allowed and required permissions", () => {
  assert.deepEqual(TRIAGE_CALLER_GRANT, {
    contents: ["read"], "pull-requests": ["write"], checks: ["read", "none"], statuses: ["read", "none"],
  });
  assert.deepEqual(TRIAGE_CALLER_REQUIRED, { contents: "read", "pull-requests": "write" });
  assert.ok(Object.isFrozen(TRIAGE_CALLER_GRANT));
  assert.ok(Object.isFrozen(TRIAGE_CALLER_REQUIRED));
  for (const values of Object.values(TRIAGE_CALLER_GRANT)) assert.ok(Object.isFrozen(values));
});

test("triageCallerGrantGaps accepts core's caller and every core workflow on disk", async () => {
  const dir = fileURLToPath(new URL("../.github/workflows/", import.meta.url));
  const caller = await readFile(path.join(dir, "risk-paths-caller.yml"), "utf8");
  assert.deepEqual(triageCallerGrantGaps({ "risk-paths-caller.yml": caller }), []);
  const workflows = {};
  for (const name of await readdir(dir)) {
    if (/\.ya?ml$/.test(name)) workflows[name] = await readFile(path.join(dir, name), "utf8");
  }
  assert.ok(Object.keys(workflows).length > 0);
  assert.deepEqual(triageCallerGrantGaps(workflows), []);
});

test("triageCallerGrantGaps accepts required permissions, all 4 scopes and explicit none", () => {
  for (const grant of [
    REQUIRED_GRANT,
    `${REQUIRED_GRANT}      checks: read\n      statuses: read\n`,
    `${REQUIRED_GRANT}      checks: none\n`,
    `${REQUIRED_GRANT}      checks: none\n      statuses: none\n`,
  ]) assert.deepEqual(grantGaps(callerWorkflow(grant)), []);
});

for (const top of ["", "permissions: write-all\n", "permissions:\n  contents: read\n  pull-requests: write\n"]) {
  test(`triageCallerGrantGaps requires own job permissions despite top-level ${JSON.stringify(top)}`, () => {
    assert.deepEqual(grantGaps(callerWorkflow("", TRIAGE_USE, top)), [
      `${gapPrefix}no job permissions; the job would get the default token`,
    ]);
  });
}

for (const [yamlValue, value] of [["write-all", "write-all"], ["read-all", "read-all"], ["~", null], ["[]", []], ["7", 7]]) {
  test(`triageCallerGrantGaps refuses non-mapping permissions ${yamlValue}`, () => {
    assert.deepEqual(grantGaps(callerWorkflow(`    permissions: ${yamlValue}\n`)), [
      `${gapPrefix}permissions must be a mapping, not ${JSON.stringify(value)}`,
    ]);
  });
}

test("triageCallerGrantGaps names both required permissions in an empty mapping", () => {
  assert.deepEqual(grantGaps(callerWorkflow("    permissions: {}\n")), [
    `${gapPrefix}needs contents: read`, `${gapPrefix}needs pull-requests: write`,
  ]);
});

for (const [grant, reason] of [
  [REQUIRED_GRANT.replace("contents: read", "contents: write"), 'permission contents: "write" is not allowed'],
  [REQUIRED_GRANT.replace("pull-requests: write", "pull-requests: read"), 'permission pull-requests: "read" is not allowed'],
  [`${REQUIRED_GRANT}      issues: write\n`, "permission issues is not allowed"],
  [`${REQUIRED_GRANT}      actions: read\n`, "permission actions is not allowed"],
  [`${REQUIRED_GRANT}      checks: write\n`, 'permission checks: "write" is not allowed'],
  [`${REQUIRED_GRANT}      statuses: write\n`, 'permission statuses: "write" is not allowed'],
  [`${REQUIRED_GRANT}      constructor: read\n`, "permission constructor is not allowed"],
]) {
  test(`triageCallerGrantGaps reports ${reason}`, () => {
    assert.deepEqual(grantGaps(callerWorkflow(grant)), [`${gapPrefix}${reason}`]);
  });
}

test("triageCallerGrantGaps accepts flow mappings, quoted keys and values, comments and blank lines", () => {
  assert.deepEqual(grantGaps(callerWorkflow("    permissions: { contents: read, pull-requests: write }\n")), []);
  assert.deepEqual(grantGaps(callerWorkflow(
    "    permissions:\n      # contents grant\n      \"contents\": 'read'\n\n      # PR grant\n      'pull-requests': \"write\"\n",
  )), []);
});

test("triageCallerGrantGaps checks flow-mapping jobs with and without permissions", () => {
  assert.deepEqual(grantGaps(`jobs:\n  pr-triage: { uses: "${TRIAGE_USE}", permissions: { contents: read, pull-requests: write } }\n`), []);
  assert.deepEqual(grantGaps(`jobs:\n  pr-triage: { uses: "${TRIAGE_USE}" }\n`), [
    `${gapPrefix}no job permissions; the job would get the default token`,
  ]);
});

test("triageCallerGrantGaps checks quoted uses and permissions keys", () => {
  assert.deepEqual(grantGaps(`jobs:\n  pr-triage:\n    "uses": "${TRIAGE_USE}"\n    'permissions': {}\n`), [
    `${gapPrefix}needs contents: read`, `${gapPrefix}needs pull-requests: write`,
  ]);
});

test("triageCallerGrantGaps fails closed on YAML 1.2 merge keys", () => {
  assert.deepEqual(grantGaps(`x: &grant { permissions: { contents: read, pull-requests: write } }
jobs:
  pr-triage:
    <<: *grant
    uses: ${TRIAGE_USE}
`), [
    `${gapPrefix}no job permissions; the job would get the default token`,
  ]);
});

test("triageCallerGrantGaps checks both jobs with an anchored permissions mapping", () => {
  const text = `on: pull_request_target
jobs:
  first:
    uses: ${TRIAGE_USE}
    permissions: &grant
      contents: read
      pull-requests: write
  second:
    uses: ${TRIAGE_USE}
    permissions: *grant
`;
  assert.deepEqual(grantGaps(text), []);
  assert.deepEqual(grantGaps(text.replace("contents: read", "contents: write")), [
    'risk-paths.yml: job first: permission contents: "write" is not allowed',
    'risk-paths.yml: job second: permission contents: "write" is not allowed',
  ]);
});

test("triageCallerGrantGaps rejects an alias to write-all for each job", () => {
  assert.deepEqual(grantGaps(`on: pull_request_target
jobs:
  first:
    uses: ${TRIAGE_USE}
    permissions: &grant write-all
  second:
    uses: ${TRIAGE_USE}
    permissions: *grant
`), [
    'risk-paths.yml: job first: permissions must be a mapping, not "write-all"',
    'risk-paths.yml: job second: permissions must be a mapping, not "write-all"',
  ]);
});

for (const uses of [
  TRIAGE_USE,
  TRIAGE_USE.replace("frostyard/core", "Frostyard/Core"),
  TRIAGE_USE.replace("pr-triage.yml", "PR-TRIAGE.YAML"),
  "./.github/workflows/pr-triage.yml",
]) {
  test(`triageCallerGrantGaps checks caller uses ${uses}`, () => {
    assert.deepEqual(grantGaps(callerWorkflow("", uses)), [
      `${gapPrefix}no job permissions; the job would get the default token`,
    ]);
  });
}

for (const uses of [
  TRIAGE_USE.replace("pr-triage.yml", "risk-paths.yml"),
  TRIAGE_USE.replace("pr-triage.yml", "my-pr-triage.yml"),
  TRIAGE_USE.replace("pr-triage.yml", "pr-triage.yml.bak"),
]) {
  test(`triageCallerGrantGaps ignores other workflow uses ${uses}`, () => {
    assert.deepEqual(grantGaps(callerWorkflow("", uses)), []);
  });
}

test("triageCallerGrantGaps ignores step-level uses", () => {
  assert.deepEqual(grantGaps(`on: pull_request_target
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: ${TRIAGE_USE}
`), []);
});

test("triageCallerGrantGaps reports only the bad caller job and sorts jobs and files", () => {
  const text = `${callerWorkflow(REQUIRED_GRANT)}  z-bad:\n    uses: ${TRIAGE_USE}\n`;
  assert.deepEqual(grantGaps(text), [
    "risk-paths.yml: job z-bad: no job permissions; the job would get the default token",
  ]);
  const bad = `${text}  a-bad:\n    uses: ${TRIAGE_USE}\n`;
  assert.deepEqual(triageCallerGrantGaps({ "z.yml": bad, "a.yml": bad }), [
    "a.yml: job a-bad: no job permissions; the job would get the default token",
    "a.yml: job z-bad: no job permissions; the job would get the default token",
    "z.yml: job a-bad: no job permissions; the job would get the default token",
    "z.yml: job z-bad: no job permissions; the job would get the default token",
  ]);
});

test("triageCallerGrantGaps reports invalid YAML only when it names a triage workflow", () => {
  const duplicate = `${callerWorkflow(REQUIRED_GRANT)}    permissions: {}\n`;
  assert.deepEqual(grantGaps(duplicate), ["risk-paths.yml: not valid YAML"]);
  assert.deepEqual(grantGaps(`uses: ${TRIAGE_USE}\njobs: [\n`), ["risk-paths.yml: not valid YAML"]);
  assert.deepEqual(grantGaps("jobs: [\n"), []);
  assert.deepEqual(grantGaps("name: first\nname: second\n"), []);
});

for (const name of ["PR-Triage.yaml", "PR-Triage.yml"]) {
  test(`triageCallerGrantGaps reports invalid YAML containing ${name}`, () => {
    assert.deepEqual(grantGaps(`uses: ${TRIAGE_USE.replace("pr-triage.yml", name)}\njobs: [\n`), [
      "risk-paths.yml: not valid YAML",
    ]);
  });
}

test("triageCallerGrantGaps accepts BOM, CRLF and no final newline and handles empty documents", () => {
  const text = `name: PR triage caller\n${callerWorkflow(REQUIRED_GRANT)}`;
  for (const source of ["", "# only a comment\n", text, `\uFEFF${text}`, text.replaceAll("\n", "\r\n"), text.trimEnd()]) {
    assert.deepEqual(grantGaps(source), []);
  }
  const bad = callerWorkflow();
  for (const source of [`\uFEFFname: PR triage caller\n${bad}`, bad.replaceAll("\n", "\r\n"), bad.trimEnd()]) {
    assert.deepEqual(grantGaps(source), [`${gapPrefix}no job permissions; the job would get the default token`]);
  }
});

test("triageCallerGrantGaps ignores documents, jobs and job values that are not plain objects", () => {
  for (const source of ["[]", "plain text", "7", "null", "jobs: []", "jobs: text", "jobs: null", "jobs: { empty: null, list: [], string: text }"]) {
    assert.deepEqual(grantGaps(source), []);
  }
});

test("checkFleetConventions reports a triage caller without its own job permissions", async () => {
  const fetchImpl = fakeFetch(conformant("frostyard", "repo", {
    ".github/workflows/risk-paths.yml": callerWorkflow(),
  }));
  const results = await checkFleetConventions(fetchImpl, "", [{ owner: "frostyard", name: "repo" }]);
  assert.deepEqual(results, [{
    label: "frostyard/repo",
    failures: ["triage caller grant: risk-paths.yml: job pr-triage: no job permissions; the job would get the default token"],
    workflows: 2,
  }]);
});

test("a repository request error reports zero workflow files read", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "repo" }, fleet_state: "enabled" },
  ]);
  const fetchImpl = async () => ({ status: 503, ok: false });

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results, [{
    label: "frostyard/repo",
    failures: ["frostyard/repo: mise.toml request failed with status 503"],
    workflows: 0,
  }]);
});

// ADR-0091, row B20: the gate reads every workflow and every YAML file under
// .github/actions, at any depth.
const CLAUDE_STEP = "on: pull_request\njobs:\n  review:\n    steps:\n      - uses: \"Anthropics/Claude-Code-Action@v1\"\n";

test("B20: a workflow or a nested action that uses claude-code-action fails; a doc that names it passes", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "bad" }, fleet_state: "enabled" },
    { repository: { owner: "frostyard", name: "good" }, fleet_state: "enabled" },
  ]);
  const fetchImpl = fakeFetch({
    ...conformant("frostyard", "bad", {
      ".github/workflows/claude-code-review.yml": CLAUDE_STEP,
      ".github/actions/review/action.yml": "runs:\n  using: composite\n  steps:\n    - uses: anthropics/claude-code-base-action@v0\n",
      ".github/actions/deep/er/action.yaml": "runs:\n  using: composite\n  steps:\n    - uses: anthropics/claude-code-action@v1\n",
    }),
    ...conformant("frostyard", "good", {
      ".github/actions/review/README.md": "This action replaced anthropics/claude-code-action.\n",
      ".github/actions/review/action.yml": "# Not anthropics/claude-code-action.\nruns:\n  using: composite\n  steps:\n    - run: echo anthropics/claude-code-action\n      shell: bash\n",
      "docs/review.md": "uses: anthropics/claude-code-action@v1\n",
    }),
  });

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results, [
    {
      label: "frostyard/bad",
      failures: [
        "claude-code-action: .github/actions/deep/er/action.yaml: uses anthropics/claude-code-action@v1 (ADR-0091)",
        "claude-code-action: .github/actions/review/action.yml: uses anthropics/claude-code-base-action@v0 (ADR-0091)",
        "claude-code-action: .github/workflows/claude-code-review.yml: uses Anthropics/Claude-Code-Action@v1 (ADR-0091)",
      ],
      workflows: 2,
    },
    { label: "frostyard/good", failures: [], workflows: 1 },
  ]);
  assert.ok(!fetchImpl.calls.some((url) => url.endsWith("README.md")), "a doc under .github/actions is not read");
});

test("B20: a failed .github/actions request fails the repository rather than passing it unread", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "repo" }, fleet_state: "enabled" },
  ]);
  const files = fakeFetch(conformant("frostyard", "repo"));
  const fetchImpl = async (url) => (url.endsWith("/contents/.github/actions")
    ? { status: 502, ok: false, text: async () => "" }
    : files(url));

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results, [{
    label: "frostyard/repo",
    failures: ["frostyard/repo: .github/actions request failed with status 502"],
    workflows: 0,
  }]);
});

test("B20: a .github/actions listing that is not JSON fails the repository", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "repo" }, fleet_state: "enabled" },
  ]);
  const files = fakeFetch(conformant("frostyard", "repo"));
  const fetchImpl = async (url) => (url.endsWith("/contents/.github/actions")
    ? { status: 200, ok: true, text: async () => "<html>" }
    : files(url));

  const results = await checkFleetConventions(fetchImpl, root);

  assert.deepEqual(results[0].failures, ["frostyard/repo: .github/actions listing is not JSON"]);
});

test("B20: a symlinked action file is read; a symlink the check cannot follow fails the repository", async () => {
  const root = await makeRepositoriesRoot([
    { repository: { owner: "frostyard", name: "repo" }, fleet_state: "enabled" },
  ]);
  const files = fakeFetch(conformant("frostyard", "repo", {
    ".github/actions/review/action.yml": "runs:\n  using: composite\n  steps:\n    - uses: anthropics/claude-code-action@v1\n",
  }));
  const listing = (entries) => ({ status: 200, ok: true, text: async () => JSON.stringify(entries) });
  const linkedFile = async (url) => (url.endsWith("/contents/.github/actions/review")
    ? listing([{ type: "symlink", name: "action.yml" }])
    : files(url));
  assert.deepEqual((await checkFleetConventions(linkedFile, root))[0].failures, [
    "claude-code-action: .github/actions/review/action.yml: uses anthropics/claude-code-action@v1 (ADR-0091)",
  ]);
  const linkedDir = async (url) => (url.endsWith("/contents/.github/actions")
    ? listing([{ type: "symlink", name: "review" }])
    : files(url));
  assert.deepEqual((await checkFleetConventions(linkedDir, root))[0].failures, [
    "frostyard/repo: .github/actions/review is a symlink the check cannot follow",
  ]);
});

test("B20: claudeActionGaps passes every core workflow on disk", async () => {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".github", "workflows");
  const names = (await readdir(dir)).filter((name) => /\.ya?ml$/.test(name));
  const files = {};
  for (const name of names) files[`.github/workflows/${name}`] = await readFile(path.join(dir, name), "utf8");
  assert.ok(names.length > 0);
  assert.deepEqual(claudeActionGaps(files), []);
});

// fleet-conventions.mjs imports the npm package yaml, so the CI job that runs
// check:fleet must install the dependencies first (core#278: the job ran without
// npm ci and failed with ERR_MODULE_NOT_FOUND).
test("the fleet-conventions CI job runs npm ci before npm run check:fleet", async () => {
  const ciPath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", ".github", "workflows", "ci.yml");
  const ci = parse(await readFile(ciPath, "utf8"));
  const runs = ci.jobs["fleet-conventions"].steps.map((step) => step.run).filter((run) => typeof run === "string");
  const install = runs.indexOf("npm ci");
  const check = runs.indexOf("npm run check:fleet");
  assert.notEqual(check, -1, "the job runs npm run check:fleet");
  assert.notEqual(install, -1, "the job runs npm ci");
  assert.ok(install < check, "npm ci runs before npm run check:fleet");
});
