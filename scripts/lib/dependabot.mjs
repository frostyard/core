import path from "node:path";
import { parse } from "yaml";

import { B13_MANIFEST_EXEMPTIONS } from "./b13-manifest-exemptions.mjs";

// stripComment is a YAML line without its comment: from an unquoted # at the
// start or after a blank.
function stripComment(line) {
  let quote = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (quote) {
      if (c === quote) quote = null;
    } else if (c === "'" || c === '"') {
      quote = c;
    } else if (c === "#" && (i === 0 || /\s/.test(line[i - 1]))) {
      return line.slice(0, i).trimEnd();
    }
  }
  return line.trimEnd();
}

// B13: the ecosystems Dependabot must name for a given file list.
export const MANIFESTS = new Map([
  ["go.mod", "gomod"],
  ["package.json", "npm"],
  ["Cargo.toml", "cargo"],
  ["Dockerfile", "docker"],
  ["Containerfile", "docker"],
]);
const REPOSITORY = /^[A-Za-z0-9][A-Za-z0-9_.-]*\/[A-Za-z0-9][A-Za-z0-9_.-]*$/;
const BLOB_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;

// An exempt path (ADR-0093) is exact: a normalized repository-relative POSIX
// path whose basename is a manifest. A loose form (a glob, a wildcard, a
// directory, a prefix, a traversal segment) is not a path the registry can
// exempt, so it is rejected and nothing is skipped for it.
function isExactManifestPath(file) {
  if (typeof file !== "string" || file.length === 0 || file !== file.trim()) return false;
  if (!MANIFESTS.has(path.posix.basename(file))) return false;
  if (/[\0\\*?\[\]{}!\s]/.test(file)) return false;
  if (file.startsWith("/") || file.endsWith("/") || file.includes("//")) return false;
  if (file.split("/").some((segment) => segment === "" || segment === "." || segment === "..")) return false;
  return path.posix.normalize(file) === file;
}

// The exact path-to-blob-SHA pairs that 1 repository's registry exempts. A
// call without a repository, an entry for no repository, a value that is not
// a list, a malformed path or SHA, and a duplicate path (also with differing
// SHAs) all exempt nothing (fail closed).
export function exemptManifestBlobs(repository, registry = B13_MANIFEST_EXEMPTIONS) {
  if (typeof repository !== "string" || !REPOSITORY.test(repository)) return new Map();
  if (registry === null || typeof registry !== "object" || !Object.hasOwn(registry, repository)) return new Map();
  const entries = registry[repository];
  if (!Array.isArray(entries)) return new Map();
  const counts = new Map();
  for (const entry of entries) {
    if (entry === null || typeof entry !== "object") continue;
    if (!isExactManifestPath(entry.path)) continue;
    const state = counts.get(entry.path) ?? { count: 0, sha: null };
    state.count += 1;
    if (state.count > 1) state.sha = null;
    else if (typeof entry.sha === "string" && BLOB_SHA.test(entry.sha)) state.sha = entry.sha;
    counts.set(entry.path, state);
  }
  const exempt = new Map();
  for (const [entryPath, state] of counts) {
    if (state.count === 1 && state.sha !== null) exempt.set(entryPath, state.sha);
  }
  return exempt;
}

export function missingEcosystems(files, dependabotText, repository) {
  const required = new Set(["github-actions"]);
  const exempt = exemptManifestBlobs(repository);
  for (const file of files) {
    const filePath = typeof file === "string" ? file : file?.path;
    if (typeof filePath !== "string") continue;
    if (filePath.startsWith(".agents/skills/") || filePath.includes("node_modules/")) continue;
    // Both the exact path and the reviewed blob SHA must match. A path-only
    // caller has no blob data and keeps counting every manifest.
    if (typeof file !== "string" && exempt.has(filePath) && exempt.get(filePath) === file.sha) continue;
    const ecosystem = MANIFESTS.get(path.basename(filePath));
    if (ecosystem) required.add(ecosystem);
  }
  // A line's comment is not part of its value, as ungroupedEntries reads it.
  // Comments go first, then the whole text keeps the base matcher's reading of
  // a scalar that wraps onto the next line, since \s matches the newline.
  const uncommented = dependabotText.split("\n").map(stripComment).join("\n");
  const named = new Set(
    [...uncommented.matchAll(/^\s*-?\s*package-ecosystem:\s*["']?([a-z-]+)["']?\s*$/gm)]
      .map((match) => match[1]),
  );
  return [...required].filter((name) => !named.has(name)).sort();
}

// B13 (ADR-0075): the `updates` entries that are not grouped. Each entry needs
// exactly 1 group: its `patterns` is exactly ["*"] (flow or block list), and it
// has no `applies-to: security-updates`. A second group (for example a
// specific group beside the catch-all) makes a second version-update PR.
// Returns "<ecosystem> <directory>" for each entry that fails. Line-based,
// like missingEcosystems: it reads the block shape that Dependabot files use,
// with no YAML library. It fails closed: a file whose entries it cannot read
// (no `updates:` entry, or a `package-ecosystem:` line outside a parsed
// entry) returns "(unparsed) updates".
export function ungroupedEntries(dependabotText) {
  const indentOf = (line) => line.length - line.trimStart().length;
  const isDash = (line) => /^\s*-(\s|$)/.test(line);
  const unquote = (value) => value.trim().replace(/^(["'])(.*)\1$/, "$2");
  // The lines under the key at lines[i]: deeper lines, and list items at the
  // same indent (an indentless block sequence).
  const block = (lines, i) => {
    const k = indentOf(lines[i]);
    const out = [];
    for (let j = i + 1; j < lines.length; j++) {
      const ind = indentOf(lines[j]);
      if (ind > k || (ind === k && isDash(lines[j]))) out.push(lines[j]);
      else break;
    }
    return out;
  };
  // The keys of a mapping block: [name, value, index] at the block's indent.
  const keys = (lines) => {
    if (lines.length === 0) return [];
    const ind = indentOf(lines[0]);
    const out = [];
    lines.forEach((line, i) => {
      const m = indentOf(line) === ind && !isDash(line) && line.match(/^\s*([^\s:][^:]*):(?:\s+(.*))?$/);
      if (m) out.push([unquote(m[1]), m[2] ?? "", i]);
    });
    return out;
  };
  const isStarOnly = (values) => values.length === 1 && values[0] === "*";

  const lines = dependabotText.split("\n").map(stripComment).filter((line) => line.trim() !== "");
  const unparsed = ["(unparsed) updates"];
  const start = lines.findIndex((line) => /^updates:$/.test(line));
  if (start < 0) return unparsed;
  // Each list item of `updates`, with its "- " turned into blanks so the item
  // reads as a mapping block. A standalone "-" starts an item whose keys are
  // on the next, deeper lines.
  const items = [];
  let itemIndent = -1;
  for (const line of block(lines, start)) {
    const m = line.match(/^(\s*)-(?:(\s+)(.*))?$/);
    if (m && (itemIndent < 0 || m[1].length === itemIndent)) {
      itemIndent = m[1].length;
      items.push(m[3] ? [" ".repeat(m[1].length + 1 + m[2].length) + m[3]] : []);
    } else if (items.length > 0) {
      items.at(-1).push(line);
    }
  }
  // Every `package-ecosystem` key in the file, also one in a shape this
  // function does not read (a flow mapping): each must be a parsed entry.
  const ecosystemLines = lines.filter((line) => /package-ecosystem["']?\s*:/.test(line)).length;

  const failing = [];
  let parsed = 0;
  for (const item of items) {
    const fields = new Map(keys(item).map(([name, value, i]) => [name, { value, i }]));
    const ecosystem = unquote(fields.get("package-ecosystem")?.value ?? "");
    if (!ecosystem) continue;
    parsed += 1;
    const directory = fields.has("directory")
      ? unquote(fields.get("directory").value)
      : fields.has("directories")
        ? "(directories)"
        : "(no directory)";
    let groupCount = 0;
    let starGroup = false;
    let securityGroup = false;
    if (fields.has("groups")) {
      const groups = block(item, fields.get("groups").i);
      for (const [, , i] of keys(groups)) {
        groupCount += 1;
        const body = block(groups, i);
        for (const [name, value, j] of keys(body)) {
          if (name === "patterns") {
            const flow = value.match(/^\[(.*)\]$/);
            const values = flow
              ? flow[1].split(",").map(unquote).filter((v) => v !== "")
              : value === ""
                ? block(body, j).map((line) => unquote(line.replace(/^\s*-\s*/, "")))
                : [unquote(value)];
            if (isStarOnly(values)) starGroup = true;
          } else if (name === "applies-to" && unquote(value) === "security-updates") {
            securityGroup = true;
          }
        }
      }
    }
    if (groupCount !== 1 || !starGroup || securityGroup) failing.push(`${ecosystem} ${directory}`);
  }
  if (parsed === 0 || parsed !== ecosystemLines) return [...unparsed, ...failing];
  return failing;
}

// B13 (ADR-0089): the schedule, the entry count and `group-by`. Each entry's
// `schedule` is exactly { interval: monthly } (GitHub runs it on the 1st of
// the month and, with no `time`, picks the time of each file); each
// `package-ecosystem` value is in exactly 1 entry (manifests in several
// directories go in its `directories` list); no group has `group-by`, which
// opens 1 PR for each dependency. Reads the file with the `yaml` parser.
// Returns "<ecosystem> <directory>: schedule", "<ecosystem> <directory>:
// group-by" and "<ecosystem>: <n> entries"; a file that is not valid YAML or
// has no `updates` list of mappings returns "(unparsed) updates" (fails
// closed).
export function entryGaps(dependabotText) {
  const isMapping = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  let doc;
  try {
    doc = parse(dependabotText);
  } catch {
    return ["(unparsed) updates"];
  }
  const updates = isMapping(doc) ? doc.updates : undefined;
  if (!Array.isArray(updates) || updates.length === 0 || !updates.every(isMapping)) {
    return ["(unparsed) updates"];
  }
  const failing = [];
  const counts = new Map();
  for (const entry of updates) {
    const ecosystem = String(entry["package-ecosystem"] ?? "(no ecosystem)");
    const directory =
      typeof entry.directory === "string" ? entry.directory : "directories" in entry ? "(directories)" : "(no directory)";
    counts.set(ecosystem, (counts.get(ecosystem) ?? 0) + 1);
    const schedule = entry.schedule;
    const monthly = isMapping(schedule) && Object.keys(schedule).length === 1 && schedule.interval === "monthly";
    if (!monthly) failing.push(`${ecosystem} ${directory}: schedule`);
    const groups = isMapping(entry.groups) ? Object.values(entry.groups) : [];
    if (groups.some((group) => isMapping(group) && "group-by" in group)) failing.push(`${ecosystem} ${directory}: group-by`);
  }
  for (const [ecosystem, count] of counts) {
    if (count > 1) failing.push(`${ecosystem}: ${count} entries`);
  }
  return failing;
}

// Row B13 (ADR-0075, ADR-0089): report each Dependabot gap once. The optional
// repository ("OWNER/REPO") enables the exact path and reviewed blob SHA
// exemptions of ADR-0093; without it every manifest counts, as before.
export function dependabotGaps(files, dependabotText, repository) {
  return [...new Set([
    ...missingEcosystems(files, dependabotText, repository).map((e) => `no entry for ${e}`),
    ...ungroupedEntries(dependabotText).map((u) => (u === "(unparsed) updates"
      ? u : `${u}: not exactly 1 ["*"] group`)),
    ...entryGaps(dependabotText),
  ])];
}
