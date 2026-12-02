import path from "node:path";
import { parse } from "yaml";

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
export function missingEcosystems(files, dependabotText) {
  const required = new Set(["github-actions"]);
  for (const file of files) {
    if (file.startsWith(".agents/skills/") || file.includes("node_modules/")) continue;
    const ecosystem = MANIFESTS.get(path.basename(file));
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

// Row B13 (ADR-0075, ADR-0089): report each Dependabot gap once.
export function dependabotGaps(files, dependabotText) {
  return [...new Set([
    ...missingEcosystems(files, dependabotText).map((e) => `no entry for ${e}`),
    ...ungroupedEntries(dependabotText).map((u) => (u === "(unparsed) updates"
      ? u : `${u}: not exactly 1 ["*"] group`)),
    ...entryGaps(dependabotText),
  ])];
}
