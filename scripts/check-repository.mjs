// Repository contract check for dsh-skills.
//
// Validates the package manifest, native bundle wiring, skill frontmatter and
// membership, catalogs, relative links, retained governance files, and removed
// or stale upstream artifacts. Run through `npm test` or directly with
// `node scripts/check-repository.mjs [repository-root]`.
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseDocument } from "yaml";
import { findDshInstall, TARGET_DSH_VERSION } from "../tests/helpers/dsh.mjs";

const root = resolve(process.argv[2] ?? fileURLToPath(new URL("..", import.meta.url)));
const failures = [];

function fail(message) {
  failures.push(message);
}

function check(condition, message) {
  if (!condition) fail(message);
  return Boolean(condition);
}

// Canonical shipped set: bucket membership defines what the bundle ships.
const PROMOTED_BUCKETS = {
  engineering: [
    "ask-matt",
    "code-review",
    "codebase-design",
    "diagnosing-bugs",
    "domain-modeling",
    "grill-with-docs",
    "implement",
    "implement-spec",
    "improve-codebase-architecture",
    "pr",
    "prototype",
    "research",
    "retro",
    "setup-matt-pocock-skills",
    "tdd",
    "to-spec",
    "to-tickets",
    "triage",
    "wayfinder",
    "wizard",
  ],
  productivity: [
    "grill-me",
    "grilling",
    "handoff",
    "teach",
    "to-questionnaire",
    "wait-what",
    "writing-for-agents",
  ],
};

const MODEL_INVOCABLE_NAMES = [
  "code-review",
  "codebase-design",
  "diagnosing-bugs",
  "domain-modeling",
  "grilling",
  "pr",
  "prototype",
  "research",
  "tdd",
  "wizard",
  "writing-for-agents",
].sort();

const NON_PROMOTED_BUCKETS = {
  "in-progress": [
    "ea",
    "handoff-to-subagent",
    "loop-me",
    "perfect-docs",
    "setup-ts-deep-modules",
    "software-factory",
    "writing-beats",
    "writing-fragments",
    "writing-shape",
  ],
  misc: ["migrate-to-shoehorn", "scaffold-exercises"],
  deprecated: [],
};

const PACKAGE_FILES = [
  "LICENSE",
  "README.md",
  "cordis.patch.yml",
  "skills/engineering",
  "skills/productivity",
];

const RUNTIME_FIELDS = [
  "main",
  "exports",
  "bin",
  "dependencies",
  "optionalDependencies",
  "peerDependencies",
  "bundleDependencies",
  "bundledDependencies",
  "imports",
];

const SKILL_BUCKETS = ["engineering", "productivity", "in-progress", "misc", "deprecated"];
const SKILL_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ALLOWED_FRONTMATTER_KEYS = new Set([
  "name",
  "description",
  "whenToUse",
  "metadata",
  "disable-model-invocation",
  "user-invocable",
]);
const LEGACY_INVOCATION_KEYS = {
  disableModelInvocation: "disable-model-invocation",
  modelInvocable: "disable-model-invocation",
  userInvocable: "user-invocable",
};

function sameSet(actual, expected) {
  const left = [...new Set(actual)].sort();
  const right = [...new Set(expected)].sort();
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

function readPackage() {
  const path = join(root, "package.json");
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    fail(`package.json: cannot read or parse: ${error.message}`);
    return undefined;
  }
}

function checkPackageManifest(pkg) {
  check(pkg.name === "dsh-skills", `package.json: name must be "dsh-skills", got ${JSON.stringify(pkg.name)}`);
  check(pkg.private === true, "package.json: must stay private so it is never published to npm");
  check(pkg.license === "MIT", `package.json: license must be "MIT", got ${JSON.stringify(pkg.license)}`);
  check(
    typeof pkg.repository?.url === "string" && pkg.repository.url.includes("github.com/herm1t0/dsh-skills"),
    "package.json: repository must point at github.com/herm1t0/dsh-skills",
  );
  check(
    typeof pkg.engines?.dsh === "string" && pkg.engines.dsh.includes("0.3.0-rc.4"),
    "package.json: engines.dsh must declare compatibility with DSH 0.3.0-rc.4",
  );
  check(
    pkg.dsh?.bundle?.patch === "./cordis.patch.yml",
    'package.json: dsh.bundle.patch must point at "./cordis.patch.yml"',
  );

  for (const field of RUNTIME_FIELDS) {
    check(
      pkg[field] === undefined,
      `package.json: configuration-only bundle must not declare "${field}" (private runtime code or runtime dependencies)`,
    );
  }

  if (check(Array.isArray(pkg.files), "package.json: files must list the shipped contents")) {
    check(
      sameSet(pkg.files, PACKAGE_FILES),
      `package.json: files must be exactly ${PACKAGE_FILES.join(", ")} so only the promoted roots and bundle metadata ship; got ${pkg.files.join(", ")}`,
    );
    const skillEntries = pkg.files.filter((entry) => String(entry).replace(/^\.\//, "").startsWith("skills"));
    check(
      sameSet(skillEntries.map((entry) => String(entry).replace(/^\.\//, "")), ["skills/engineering", "skills/productivity"]),
      "package.json: files must ship only the two promoted skill roots, skills/engineering and skills/productivity",
    );
    for (const entry of PACKAGE_FILES) {
      check(existsSync(join(root, entry)), `package.json: shipped entry ${entry} does not exist`);
    }
  }

  const scripts = pkg.scripts ?? {};
  for (const script of ["changeset", "version", "check-plugin-version"]) {
    check(scripts[script] === undefined, `package.json: release-only script "${script}" must be removed`);
  }
  for (const dependency of ["@changesets/changelog-github", "@changesets/cli"]) {
    check(
      pkg.devDependencies?.[dependency] === undefined,
      `package.json: release-only dependency "${dependency}" must be removed`,
    );
  }
  check(
    typeof scripts["check-repository"] === "string" && scripts["check-repository"].includes("scripts/check-repository.mjs"),
    'package.json: scripts["check-repository"] must run scripts/check-repository.mjs',
  );
  check(
    typeof scripts.test === "string" && scripts.test.includes("check-repository") && scripts.test.includes("node --test"),
    "package.json: scripts.test must run the repository check and the node --test acceptance probes",
  );
}

async function checkBundle(pkg) {
  let dsh;
  try {
    dsh = findDshInstall();
  } catch (error) {
    fail(`DSH ${TARGET_DSH_VERSION} is required for the repository contract check: ${error.message}`);
    return;
  }

  let appBoot;
  try {
    appBoot = await dsh.importPackage("@deepseek-ai/dsh-app-boot");
  } catch (error) {
    fail(`DSH app-boot could not be imported from ${dsh.dir}: ${error.message}`);
    return;
  }

  try {
    const current = appBoot.evaluatePluginCompatibility(pkg, {}, dsh.version);
    check(
      current === undefined,
      `package.json: engines.dsh ${JSON.stringify(pkg.engines?.dsh)} is incompatible with installed DSH ${dsh.version}: ${JSON.stringify(current?.requirements)}`,
    );
    const future = appBoot.evaluatePluginCompatibility(pkg, {}, "0.4.0");
    check(
      future !== undefined,
      'package.json: engines.dsh must reject DSH 0.4.0 so the bundle cannot silently run on an unsupported harness',
    );
  } catch (error) {
    fail(`package.json: DSH compatibility check failed: ${error.message}`);
  }

  let patchPaths;
  try {
    patchPaths = appBoot.bundlePatchPaths(root, pkg.dsh?.bundle);
  } catch (error) {
    fail(`package.json: dsh.bundle.patch could not be resolved from ${root}: ${error.message}`);
    return;
  }
  if (!check(Array.isArray(patchPaths) && patchPaths.length === 1, `cordis.patch.yml: the bundle must expose exactly one patch, got ${patchPaths?.length ?? "none"}`)) {
    return;
  }
  const patchPath = patchPaths[0];
  check(existsSync(patchPath), `cordis.patch.yml: patch file does not exist at ${patchPath}`);
  const relativePatch = relative(root, patchPath);
  check(
    relativePatch.length > 0 && !relativePatch.startsWith("..") && !/^[A-Za-z]:/.test(relativePatch) && !relativePatch.startsWith(sep),
    `cordis.patch.yml: patch file must live inside the package, got ${patchPath}`,
  );
  if (!existsSync(patchPath)) return;

  let patches;
  try {
    patches = appBoot.loadOverlayPatches("dsh-skills-repository-check", patchPath);
  } catch (error) {
    fail(`cordis.patch.yml: DSH could not parse the overlay patch: ${error.message}`);
    return;
  }

  if (!check(Array.isArray(patches) && patches.length === 1, `cordis.patch.yml: must contain exactly one patch entry that only inserts new provider rows; got ${patches?.length ?? "none"} entries (overrides or disables are forbidden)`)) {
    return;
  }
  const [patch] = patches;
  const patchKeys = Object.keys(patch ?? {}).sort();
  check(
    patchKeys.length === 1 && patchKeys[0] === "insert",
    `cordis.patch.yml: must only insert new provider rows, never override or disable existing rows; got keys ${patchKeys.join(", ") || "none"}`,
  );
  if (patchKeys[0] !== "insert" || !Array.isArray(patch.insert)) return;
  if (!check(patch.insert.length === 1, `cordis.patch.yml: must insert exactly one provider row, got ${patch.insert.length}`)) {
    return;
  }
  const [row] = patch.insert;
  check(row?.id === "dsh-skills", `cordis.patch.yml: inserted provider row id must be "dsh-skills", got ${JSON.stringify(row?.id)}`);
  check(
    row?.name === "@deepseek-ai/dsh-skill-filesystem",
    `cordis.patch.yml: inserted row must use the built-in @deepseek-ai/dsh-skill-filesystem provider, got ${JSON.stringify(row?.name)}`,
  );
  check(row?.disabled === undefined, "cordis.patch.yml: the added provider row must be enabled");
  const config = row?.config;
  if (!check(config !== null && typeof config === "object" && !Array.isArray(config), "cordis.patch.yml: inserted row needs a config object")) {
    return;
  }
  check(
    config.providerName === "dsh-skills",
    `cordis.patch.yml: providerName must be the unique name "dsh-skills", got ${JSON.stringify(config.providerName)}`,
  );
  check(
    config.providerName !== "filesystem" && config.providerName !== "skill-filesystem",
    "cordis.patch.yml: the added provider must not reuse the base provider name",
  );
  check(
    config.includeDefaultRoots === false,
    `cordis.patch.yml: includeDefaultRoots must be false for the added provider, got ${JSON.stringify(config.includeDefaultRoots)}`,
  );
  const roots = config.customSkillDirs;
  if (!check(Array.isArray(roots) && roots.length === 2, `cordis.patch.yml: customSkillDirs must contain exactly two package-anchored roots, got ${Array.isArray(roots) ? roots.length : typeof roots}`)) {
    return;
  }

  const expectedBuckets = ["engineering", "productivity"];
  const temporary = mkdtempSync(join(tmpdir(), "dsh-skills-contract-roots-"));
  try {
    mkdirSync(join(temporary, "node_modules"), { recursive: true });
    symlinkSync(root, join(temporary, "node_modules", "dsh-skills"), process.platform === "win32" ? "junction" : "dir");
    const baseUrl = `${pathToFileURL(temporary).href}/`;
    for (const [index, value] of roots.entries()) {
      const bucket = expectedBuckets[index];
      const expected = join(root, "skills", bucket);
      if (!check(value !== null && typeof value === "object" && typeof value.__jsExpr === "string", `cordis.patch.yml: customSkillDirs[${index}] must be a !!js expression resolving the package-anchored ${bucket} root`)) {
        continue;
      }
      let evaluated;
      try {
        evaluated = Function("baseUrl", `"use strict"; return (${value.__jsExpr});`)(baseUrl);
      } catch (error) {
        fail(`cordis.patch.yml: customSkillDirs[${index}] expression failed: ${error.message}`);
        continue;
      }
      if (!check(typeof evaluated === "string", `cordis.patch.yml: customSkillDirs[${index}] must evaluate to a path string, got ${typeof evaluated}`)) {
        continue;
      }
      let actualReal;
      let expectedReal;
      try {
        actualReal = realpathSync(evaluated);
        expectedReal = realpathSync(expected);
      } catch (error) {
        fail(`cordis.patch.yml: customSkillDirs[${index}] must resolve to ${expected}: ${error.message}`);
        continue;
      }
      check(
        actualReal === expectedReal,
        `cordis.patch.yml: customSkillDirs[${index}] must resolve package-anchored to ${expected}, got ${evaluated}`,
      );
    }
  } catch (error) {
    fail(`cordis.patch.yml: could not evaluate package-anchored customSkillDirs: ${error.message}`);
  } finally {
    rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
}

function readSkillFile(bucket, directory) {
  const path = join(root, "skills", bucket, directory, "SKILL.md");
  const where = `skills/${bucket}/${directory}/SKILL.md`;
  let content;
  try {
    content = readFileSync(path, "utf8");
  } catch (error) {
    fail(`${where}: cannot read SKILL.md: ${error.message}`);
    return undefined;
  }
  const lines = content.split(/\r?\n/);
  if (lines[0] !== "---") {
    fail(`${where}: missing frontmatter block (the first line must be ---)`);
    return undefined;
  }
  const closing = lines.indexOf("---", 1);
  if (closing === -1) {
    fail(`${where}: missing closing --- frontmatter delimiter`);
    return undefined;
  }
  const doc = parseDocument(lines.slice(1, closing).join("\n"), { strict: true, uniqueKeys: true });
  if (doc.errors.length > 0) {
    fail(`${where}: invalid YAML frontmatter: ${doc.errors[0].message.split("\n")[0]}`);
    return undefined;
  }
  let data;
  try {
    data = doc.toJS();
  } catch (error) {
    fail(`${where}: invalid YAML frontmatter: ${error.message}`);
    return undefined;
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    fail(`${where}: frontmatter must be a YAML mapping`);
    return undefined;
  }

  for (const key of Object.keys(data)) {
    if (Object.hasOwn(LEGACY_INVOCATION_KEYS, key)) {
      fail(
        `${where}: legacy invocation key "${key}" is unsupported; use "${LEGACY_INVOCATION_KEYS[key]}"`,
      );
    } else if (key === "argument-hint") {
      fail(
        `${where}: unsupported frontmatter field "argument-hint"; put argument guidance in the skill body`,
      );
    } else if (!ALLOWED_FRONTMATTER_KEYS.has(key)) {
      fail(
        `${where}: unsupported frontmatter field "${key}"; DSH recognizes name, description, whenToUse, metadata, disable-model-invocation, and user-invocable`,
      );
    }
  }

  if (!check(typeof data.name === "string" && data.name.trim() !== "", `${where}: missing required string "name"`)) {
    return undefined;
  }
  if (!SKILL_NAME.test(data.name)) {
    fail(`${where}: name "${data.name}" must be lowercase kebab-case (${SKILL_NAME.source})`);
  }
  if (data.name !== directory) {
    fail(`${where}: frontmatter name "${data.name}" must match its directory name "${directory}"`);
  }
  if (!check(typeof data.description === "string" && data.description.trim() !== "", `${where}: missing required string "description"`)) {
    return undefined;
  }
  const normalizedDescription = data.description.replace(/\s+/g, " ").trim();
  if (normalizedDescription.length > 500) {
    fail(
      `${where}: description is ${normalizedDescription.length} characters after DSH whitespace normalization, exceeding DSH's 500-character model-catalog limit`,
    );
  }
  if (Object.hasOwn(data, "whenToUse") && (typeof data.whenToUse !== "string" || data.whenToUse.trim() === "")) {
    fail(`${where}: "whenToUse" must be a non-empty string when present`);
  }
  if (
    Object.hasOwn(data, "metadata") &&
    (data.metadata === null || typeof data.metadata !== "object" || Array.isArray(data.metadata))
  ) {
    fail(`${where}: "metadata" must be a YAML mapping when present`);
  }
  for (const key of ["disable-model-invocation", "user-invocable"]) {
    if (Object.hasOwn(data, key) && typeof data[key] !== "boolean") {
      fail(`${where}: "${key}" must be a YAML boolean true or false`);
    }
  }

  return {
    bucket,
    directory,
    path,
    where,
    data,
    hasDisableModelInvocation: Object.hasOwn(data, "disable-model-invocation"),
    hasUserInvocable: Object.hasOwn(data, "user-invocable"),
    modelInvocable: data["disable-model-invocation"] !== true,
    userInvocable: data["user-invocable"] !== false,
  };
}

function nestedSkillFiles(directory) {
  const found = [];
  const walk = (current, isTop) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const path = join(current, entry.name);
      if (entry.isDirectory()) {
        walk(path, false);
      } else if (entry.name === "SKILL.md" && !isTop) {
        found.push(path);
      }
    }
  };
  walk(directory, true);
  return found;
}

function checkSkills() {
  const skillsRoot = join(root, "skills");
  if (!check(existsSync(skillsRoot), "skills/: bucket directory is missing")) return [];

  const actualBuckets = readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  for (const bucket of actualBuckets) {
    if (!SKILL_BUCKETS.includes(bucket)) {
      fail(`skills/${bucket}: unexpected bucket; expected ${SKILL_BUCKETS.join(", ")}`);
    }
  }

  const skills = [];
  const seenNames = new Map();
  for (const bucket of SKILL_BUCKETS) {
    const bucketRoot = join(root, "skills", bucket);
    if (!check(existsSync(bucketRoot), `skills/${bucket}: bucket directory is missing`)) continue;

    const entries = readdirSync(bucketRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() && entry.name !== "README.md") {
        fail(
          `skills/${bucket}/${entry.name}: unexpected file in a skill bucket; skills live at skills/${bucket}/<name>/SKILL.md`,
        );
      }
    }
    const directories = entries
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    const expected = bucket in PROMOTED_BUCKETS
      ? PROMOTED_BUCKETS[bucket]
      : NON_PROMOTED_BUCKETS[bucket];
    const kind = bucket in PROMOTED_BUCKETS ? "promoted" : "source-only";

    for (const name of expected) {
      if (!directories.includes(name)) {
        fail(`skills/${bucket}: missing ${kind} skill "${name}"`);
      }
    }
    for (const name of directories) {
      if (!expected.includes(name)) {
        fail(
          `skills/${bucket}: unexpected skill "${name}" (the ${kind} membership is canonical; update the contract and catalogs intentionally)`,
        );
      }
      if (seenNames.has(name)) {
        fail(`skills/${bucket}/${name}: skill name "${name}" is duplicated (also in skills/${seenNames.get(name)})`);
      } else {
        seenNames.set(name, bucket);
      }
      const skillDirectory = join(bucketRoot, name);
      if (!existsSync(join(skillDirectory, "SKILL.md"))) {
        fail(`skills/${bucket}/${name}: missing SKILL.md`);
        continue;
      }
      for (const nested of nestedSkillFiles(skillDirectory)) {
        fail(
          `skills/${bucket}/${name}: nested ${relative(root, nested).split(sep).join("/")} is invisible to DSH, which scans only one directory level`,
        );
      }
      const skill = readSkillFile(bucket, name);
      if (skill !== undefined) {
        skills.push(skill);
      }
    }
  }

  const promoted = skills.filter((skill) => skill.bucket in PROMOTED_BUCKETS);
  const sourceOnly = skills.filter((skill) => !(skill.bucket in PROMOTED_BUCKETS));
  if (promoted.length !== 27) {
    fail(`skills/: expected exactly 27 promoted skills in the shipped set, found ${promoted.length}`);
  }
  if (sourceOnly.length !== 11) {
    fail(`skills/: expected exactly 11 source-only skills, found ${sourceOnly.length}`);
  }

  const modelVisible = [];
  const userOnly = [];
  for (const skill of promoted) {
    if (!skill.userInvocable) {
      fail(
        `${skill.where}: every promoted skill must remain user-invocable; remove "user-invocable: false"`,
      );
    }
    const expectedModelInvocable = MODEL_INVOCABLE_NAMES.includes(skill.directory);
    if (skill.modelInvocable) {
      modelVisible.push(skill.directory);
    } else {
      userOnly.push(skill.directory);
    }
    if (expectedModelInvocable && !skill.modelInvocable) {
      fail(
        `${skill.where}: must be model-invoked: omit both "disable-model-invocation" and "user-invocable"`,
      );
    } else if (expectedModelInvocable && (skill.hasDisableModelInvocation || skill.hasUserInvocable)) {
      fail(
        `${skill.where}: must be model-invoked: omit both "disable-model-invocation" and "user-invocable"`,
      );
    } else if (!expectedModelInvocable && skill.modelInvocable) {
      fail(
        `${skill.where}: must be user-invoked: set "disable-model-invocation: true" so DSH hides it from the model catalog`,
      );
    }
  }
  if (modelVisible.length !== 11) {
    fail(`skills/: expected exactly 11 model-invocable promoted skills, found ${modelVisible.length}`);
  }
  if (userOnly.length !== 16) {
    fail(`skills/: expected exactly 16 user-invoked promoted skills, found ${userOnly.length}`);
  }
  for (const skill of sourceOnly) {
    if (!skill.userInvocable) {
      fail(`${skill.where}: source-only skills must remain user-invocable; remove "user-invocable: false"`);
    }
  }

  return skills;
}

function walkFiles(directory, skipped = new Set(["node_modules", ".git"])) {
  const files = [];
  const visit = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (skipped.has(entry.name)) continue;
        visit(join(current, entry.name));
      } else if (entry.isFile()) {
        files.push(join(current, entry.name));
      }
    }
  };
  if (existsSync(directory)) visit(directory);
  return files;
}

function stripCode(text) {
  const kept = [];
  let fence = null;
  for (const line of text.split(/\r?\n/)) {
    const marker = line.match(/^\s*(```+|~~~+)/);
    if (marker !== null) {
      const kind = marker[1][0];
      if (fence === null) {
        fence = kind;
        kept.push("");
        continue;
      }
      if (kind === fence) {
        fence = null;
        kept.push("");
        continue;
      }
    }
    kept.push(fence === null ? line.replace(/`[^`\n]*`/g, "") : "");
  }
  return kept.join("\n");
}

function extractLinks(text) {
  const links = [];
  const pattern = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;
  while ((match = pattern.exec(stripCode(text))) !== null) {
    links.push(match[1]);
  }
  return links;
}

function parseCatalog(text) {
  const entries = [];
  let section = null;
  let fence = null;
  for (const line of text.split(/\r?\n/)) {
    const marker = line.match(/^\s*(```+|~~~+)/);
    if (marker !== null) {
      const kind = marker[1][0];
      if (fence === null) fence = kind;
      else if (kind === fence) fence = null;
      continue;
    }
    if (fence !== null) continue;
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading !== null) {
      section = heading[1];
      continue;
    }
    const entry = line.match(/^- \*\*\[([^\]]+)\]\(([^)]+)\)\*\*:\s*(.+?)\s*$/);
    if (entry !== null) {
      entries.push({
        section,
        name: entry[1],
        target: entry[2],
        description: entry[3],
      });
    }
  }
  return entries;
}

function bucketOf(name) {
  for (const [bucket, names] of Object.entries(PROMOTED_BUCKETS)) {
    if (names.includes(name)) return bucket;
  }
  for (const [bucket, names] of Object.entries(NON_PROMOTED_BUCKETS)) {
    if (names.includes(name)) return bucket;
  }
  return undefined;
}

function checkCatalogs(skills) {
  const byDirectory = new Map(skills.map((skill) => [skill.directory, skill]));
  const canonicalPromoted = Object.values(PROMOTED_BUCKETS).flat();

  const topPath = join(root, "README.md");
  if (!existsSync(topPath)) {
    fail("README.md: top-level catalog is missing");
  } else {
    const text = readFileSync(topPath, "utf8");
    const entries = parseCatalog(text);
    for (const heading of ["User-invoked", "Model-invoked"]) {
      if (!new RegExp(`^## ${heading}\\s*$`, "m").test(text)) {
        fail(`README.md: missing "## ${heading}" catalog section`);
      }
    }
    const seen = new Set();
    for (const entry of entries) {
      if (seen.has(entry.name)) fail(`README.md: duplicate catalog entry for "${entry.name}"`);
      seen.add(entry.name);
      const bucket = bucketOf(entry.name);
      if (bucket === undefined) {
        fail(`README.md: unexpected catalog entry "${entry.name}"; only the 27 promoted skills belong in the top-level catalog`);
        continue;
      }
      if (!(bucket in PROMOTED_BUCKETS)) {
        fail(`README.md: source-only skill "${entry.name}" must not appear in the top-level catalog`);
        continue;
      }
      const skill = byDirectory.get(entry.name);
      const expectedSection = skill?.modelInvocable ? "Model-invoked" : "User-invoked";
      if (entry.section !== expectedSection) {
        fail(`README.md: "${entry.name}" must be listed under ## ${expectedSection} to match its frontmatter, got ## ${entry.section ?? "(no section)"}`);
      }
      const expectedPath = join(root, "skills", bucket, entry.name, "SKILL.md");
      const resolved = resolve(dirname(topPath), entry.target);
      if (resolved !== expectedPath) {
        fail(`README.md: catalog entry "${entry.name}" must link to ./skills/${bucket}/${entry.name}/SKILL.md, got ${entry.target}`);
      }
      if (!existsSync(resolved)) {
        fail(`README.md: catalog entry "${entry.name}" links to a missing file (${entry.target})`);
      }
    }
    for (const name of canonicalPromoted) {
      if (!seen.has(name)) fail(`README.md: missing catalog entry for promoted skill "${name}"`);
    }
    for (const target of extractLinks(text)) {
      const pathPart = target.split("#")[0].split("?")[0];
      if (/^(?:\.\/)?skills\/(?:in-progress|misc|deprecated)\//.test(pathPart)) {
        fail(`README.md: top-level catalog must not link to source-only skills (${target})`);
      }
    }
    for (const name of Object.values(NON_PROMOTED_BUCKETS).flat()) {
      if (new RegExp(`(?<![a-z0-9-])${name}(?![a-z0-9-])`).test(text)) {
        fail(`README.md: source-only skill "${name}" must not appear in the top-level catalog`);
      }
    }
  }

  for (const bucket of SKILL_BUCKETS) {
    const catalogPath = join(root, "skills", bucket, "README.md");
    const where = `skills/${bucket}/README.md`;
    if (!existsSync(catalogPath)) {
      fail(`${where}: missing bucket catalog`);
      continue;
    }
    const text = readFileSync(catalogPath, "utf8");
    const entries = parseCatalog(text);
    const promoted = bucket in PROMOTED_BUCKETS;
    const expectedNames = promoted ? PROMOTED_BUCKETS[bucket] : NON_PROMOTED_BUCKETS[bucket];
    if (promoted) {
      for (const heading of ["User-invoked", "Model-invoked"]) {
        if (!new RegExp(`^## ${heading}\\s*$`, "m").test(text)) {
          fail(`${where}: missing "## ${heading}" catalog section`);
        }
      }
    } else if (/^#{2,6}\s+(?:User-invoked|Model-invoked)\s*$/m.test(text)) {
      fail(`${where}: source-only bucket catalogs use a flat list, without User-invoked or Model-invoked headings`);
    }

    const seen = new Set();
    for (const entry of entries) {
      if (seen.has(entry.name)) fail(`${where}: duplicate catalog entry for "${entry.name}"`);
      seen.add(entry.name);
      if (!expectedNames.includes(entry.name)) {
        fail(`${where}: unexpected catalog entry "${entry.name}"; it is not in skills/${bucket}`);
        continue;
      }
      const skill = byDirectory.get(entry.name);
      if (skill === undefined) continue;
      if (promoted) {
        const expectedSection = skill.modelInvocable ? "Model-invoked" : "User-invoked";
        if (entry.section !== expectedSection) {
          fail(`${where}: "${entry.name}" must be listed under ## ${expectedSection} to match its frontmatter, got ## ${entry.section ?? "(no section)"}`);
        }
      } else {
        const label = skill.modelInvocable ? "Model-invoked." : "User-invoked.";
        if (!entry.description.endsWith(label)) {
          fail(`${where}: "${entry.name}" catalog entry must end with "${label}" to match its frontmatter`);
        }
      }
      const expectedPath = join(root, "skills", bucket, entry.name, "SKILL.md");
      const resolved = resolve(dirname(catalogPath), entry.target);
      if (resolved !== expectedPath) {
        fail(`${where}: catalog entry "${entry.name}" must link to ./${entry.name}/SKILL.md, got ${entry.target}`);
      }
      if (!existsSync(resolved)) {
        fail(`${where}: catalog entry "${entry.name}" links to a missing file (${entry.target})`);
      }
    }
    for (const name of expectedNames) {
      if (!seen.has(name)) fail(`${where}: missing catalog entry for "${name}"`);
    }
  }
}

function checkLinks() {
  for (const file of walkFiles(root)) {
    if (!file.endsWith(".md")) continue;
    const rel = relative(root, file).split(sep).join("/");
    const text = readFileSync(file, "utf8");
    for (const target of extractLinks(text)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) continue;
      const pathPart = target.split("#")[0].split("?")[0];
      if (pathPart === "") continue;
      let decoded = pathPart;
      try {
        decoded = decodeURIComponent(pathPart);
      } catch {
        // Keep the encoded spelling so the failure names what the author wrote.
      }
      const resolved = resolve(dirname(file), decoded);
      const fromRoot = relative(root, resolved);
      if (fromRoot.startsWith("..") || /^[A-Za-z]:/.test(fromRoot) || fromRoot.startsWith(sep)) {
        fail(`${rel}: relative link "${target}" escapes the repository`);
        continue;
      }
      if (!existsSync(resolved)) {
        fail(`${rel}: relative link "${target}" does not resolve to an existing path`);
      }
    }
  }
}

function readRetained(rel) {
  const path = join(root, rel);
  if (!existsSync(path)) {
    fail(`${rel}: retained governance artifact is missing`);
    return undefined;
  }
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    fail(`${rel}: retained governance artifact cannot be read: ${error.message}`);
    return undefined;
  }
}

function checkGovernance(skills) {
  const license = readRetained("LICENSE");
  if (license !== undefined) {
    if (
      !license.includes("MIT License") ||
      !license.includes("Copyright (c) 2026 Matt Pocock") ||
      !license.includes("Permission is hereby granted")
    ) {
      fail("LICENSE: must retain the MIT license text and upstream copyright attribution");
    }
  }

  const readme = readRetained("README.md");
  if (readme !== undefined) {
    if (
      !/mattpocock\/skills/.test(readme) ||
      !/fork/i.test(readme) ||
      !/\bMIT\b/.test(readme)
    ) {
      fail("README.md: must retain upstream provenance (the mattpocock/skills fork and MIT license attribution)");
    }
    if (!/dsh plugin --profile/.test(readme) || !/github:herm1t0\/dsh-skills/.test(readme)) {
      fail("README.md: must document local and Git installation through dsh plugin --profile <profile> add");
    }
    if (!/no npm package/i.test(readme)) {
      fail("README.md: must state that there is no npm package or other distribution channel");
    }
  }

  const credits = readRetained("skills/engineering/pr/CREDITS.md");
  if (credits !== undefined) {
    if (!credits.includes("Dex Horthy") || !credits.includes("show-me") || !credits.includes("humanlayer")) {
      fail("skills/engineering/pr/CREDITS.md: must retain the show-me attribution for Dex Horthy");
    }
  }
  const pr = skills.find((skill) => skill.directory === "pr");
  if (pr !== undefined) {
    const metadata = pr.data.metadata;
    const creditsMetadata =
      metadata !== null && typeof metadata === "object" && !Array.isArray(metadata)
        ? metadata.credits
        : undefined;
    if (
      creditsMetadata === null ||
      typeof creditsMetadata !== "object" ||
      Array.isArray(creditsMetadata) ||
      creditsMetadata.skill !== "show-me" ||
      typeof creditsMetadata.url !== "string" ||
      !creditsMetadata.url.includes("show-me")
    ) {
      fail("skills/engineering/pr/SKILL.md: must retain the attribution metadata under metadata.credits");
    }
  }

  for (const triagePath of [
    "docs/agents/triage-labels.md",
    "skills/engineering/setup-matt-pocock-skills/triage-labels.md",
  ]) {
    const triage = readRetained(triagePath);
    if (triage === undefined) continue;
    for (const role of ["needs-triage", "needs-info", "ready-for-agent", "ready-for-human", "wontfix"]) {
      const row = triage.match(new RegExp(`^\\|\\s*\`${role}\`\\s*\\|\\s*\`([^\`]+)\`\\s*\\|`, "m"));
      if (row === null) {
        fail(`${triagePath}: missing mapping row for triage role "${role}"`);
      } else if (row[1] !== role) {
        fail(`${triagePath}: triage role "${role}" must keep the canonical label "${role}", got "${row[1]}"`);
      }
    }
  }

  const glossary = readRetained("GLOSSARY.md");
  if (glossary !== undefined) {
    const required = [
      [/DSH-only/i, "DSH-only repository"],
      [/configuration-only/i, "configuration-only native bundle"],
      [/DeepSeek Harness 0\.3\.0-rc\.4/, "DeepSeek Harness 0.3.0-rc.4 target"],
      [/27 promoted/i, "27 promoted skills"],
      [/\*\*User-invoked skill\*\*/, "User-invoked skill term"],
      [/\*\*Model-invoked skill\*\*/, "Model-invoked skill term"],
      [/\*\*Provider\*\*/, "Provider term"],
    ];
    for (const [pattern, label] of required) {
      if (!pattern.test(glossary)) fail(`GLOSSARY.md: must retain the ${label} definition`);
    }
  }

  const adr = readRetained(".agents/adr/0002-ship-as-a-dsh-native-bundle.md");
  if (adr !== undefined) {
    const required = [
      [/DSH-only/i, "the DSH-only fork"],
      [/configuration-only/i, "the configuration-only native bundle"],
      [/host-level/i, "the host-level provider choice"],
      [/manual cop/i, "the rejected manual-copy installation"],
      [/symlink/i, "the rejected symlink installation"],
      [/custom runtime|private (?:skill )?provider/i, "the rejected custom runtime or private provider"],
      [/other harness/i, "the rejected other-harness support"],
    ];
    for (const [pattern, label] of required) {
      if (!pattern.test(adr)) fail(`.agents/adr/0002-ship-as-a-dsh-native-bundle.md: must record ${label}`);
    }
  }

  const dependencyAdr = readRetained(".agents/adr/0001-explicit-setup-pointer-only-for-hard-dependencies.md");
  if (dependencyAdr !== undefined && (!/hard-dependency/i.test(dependencyAdr) || !/soft-dependency/i.test(dependencyAdr))) {
    fail(".agents/adr/0001-explicit-setup-pointer-only-for-hard-dependencies.md: must retain the hard and soft dependency policy");
  }

  const invocation = readRetained(".agents/invocation.md");
  if (invocation !== undefined) {
    for (const token of ["disable-model-invocation", "user-invocable", "`skill`", "`subagent`", "subagent_fork"]) {
      if (!invocation.includes(token)) {
        fail(`.agents/invocation.md: must retain DSH invocation guidance mentioning ${token}`);
      }
    }
  }

  const agents = readRetained("AGENTS.md");
  if (agents !== undefined) {
    const required = [
      [/DSH-only native bundle/i, "DSH-only native bundle guidance"],
      [/DeepSeek Harness 0\.3\.0-rc\.4/, "DeepSeek Harness 0.3.0-rc.4 target"],
      [/27/, "27 promoted skills"],
      [/16 user-invoked/, "16 user-invoked skills"],
      [/11 model-invoked/, "11 model-invoked skills"],
      [/npm test/, "the npm test check"],
      [/cordis\.patch\.yml/, "the cordis.patch.yml bundle wiring"],
    ];
    for (const [pattern, label] of required) {
      if (!pattern.test(agents)) fail(`AGENTS.md: must retain ${label}`);
    }
  }
}

const RETIRED_PATHS = [
  ".agents/adr/0002-ship-as-a-claude-code-plugin.md",
  ".agents/install-block.md",
  ".agents/writing-docs.md",
  ".changeset",
  ".claude-plugin",
  ".github",
  ".out-of-scope",
  "CHANGELOG.md",
  "CLAUDE.md",
  "CONTRIBUTING.md",
  "SCOPE.md",
  "docs/engineering",
  "docs/productivity",
  "scripts/check-frontmatter.mjs",
  "scripts/link-skills.sh",
  "scripts/sync-plugin-version.mjs",
  "skills/in-progress/claude-handoff",
  "skills/misc/git-guardrails-claude-code",
];

const STALE_REFERENCES = [
  { pattern: /\/clear\b/, label: "the removed /clear command" },
  {
    pattern: /\/compact\s+[^\s`"'|]/,
    label: "arguments passed to /compact (it takes no arguments)",
  },
  { pattern: /\bSkill tool\b/, label: "the old capitalized Skill tool wording" },
  { pattern: /\bargument-hint\b/i, label: "ignored argument-hint metadata" },
  {
    pattern: /\b(?:claude|codex|copilot) plugin\b|\bgemini skills install\b|\bnpx skills\b|skills\.sh/i,
    label: "a stale non-DSH install command",
  },
  {
    pattern: /\.(?:claude|codex|gemini|cursor)\/skills|\.claude-plugin|\.changeset\b/,
    label: "a stale harness path or removed artifact",
  },
  {
    pattern: /\b(?:claude-handoff|git-guardrails-claude-code)\b/,
    label: "a removed or renamed skill name",
  },
  {
    pattern: /\bclaude --bg\b|\bclaude agents\b/,
    label: "a stale non-DSH background command",
  },
  {
    pattern: /\.agents\/install-block\.md|\.agents\/writing-docs\.md|docs\/engineering\/|docs\/productivity\//,
    label: "a retired documentation path",
  },
  {
    pattern: /(?<!OUT-OF-)SCOPE\.md\b|\blink-skills\.sh\b|\bsync-plugin-version\b/,
    label: "a retired upstream script or policy",
  },
  { pattern: /\bnewsletter\b|shields\.io/i, label: "removed upstream marketing" },
];

function checkRetiredAndStale() {
  for (const retired of RETIRED_PATHS) {
    if (existsSync(join(root, retired))) {
      fail(`${retired}: retired upstream artifact must be removed`);
    }
  }

  for (const file of walkFiles(join(root, "skills"))) {
    const rel = relative(root, file).split(sep).join("/");
    if (/(^|\/)agents\/openai\.yaml$/.test(rel)) {
      fail(`${rel}: Codex UI metadata must be removed`);
    }
  }

  const activeFiles = [];
  const addIfPresent = (rel) => {
    const path = join(root, rel);
    if (existsSync(path)) activeFiles.push(path);
  };
  for (const rel of ["README.md", "AGENTS.md", "GLOSSARY.md", "package.json", "cordis.patch.yml"]) {
    addIfPresent(rel);
  }
  for (const dir of [".agents", "docs", "skills"]) {
    const path = join(root, dir);
    if (existsSync(path)) activeFiles.push(...walkFiles(path));
  }

  for (const file of activeFiles) {
    const rel = relative(root, file).split(sep).join("/");
    const promotedMarkdown =
      (rel.startsWith("skills/engineering/") || rel.startsWith("skills/productivity/")) &&
      file.endsWith(".md");
    const text = readFileSync(file, "utf8");
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      for (const { pattern, label } of STALE_REFERENCES) {
        const match = line.match(pattern);
        if (match !== null) {
          fail(`${rel}:${index + 1}: contains ${label} (${JSON.stringify(match[0])})`);
        }
      }
      if (promotedMarkdown) {
        if (/\bsubagent_fork\b/.test(line)) {
          fail(`${rel}:${index + 1}: promoted skills must use the fresh-context subagent tool, not subagent_fork`);
        }
        if (/\bforeground\b/i.test(line)) {
          fail(`${rel}:${index + 1}: promoted skills must describe asynchronous subagent delegation, not foreground execution`);
        }
      }
    }
  }

  for (const file of walkFiles(root)) {
    const rel = relative(root, file).split(sep).join("/");
    if (rel === "package-lock.json") continue;
    const text = readFileSync(file, "utf8");
    if (text.includes("\u2014")) {
      fail(`${rel}: contains an em-dash (U+2014); repository prose forbids em-dashes`);
    }
  }
}

async function main() {
  const pkg = readPackage();
  if (pkg !== undefined) {
    checkPackageManifest(pkg);
    await checkBundle(pkg);
  }
  const skills = checkSkills();
  checkCatalogs(skills);
  checkLinks();
  checkGovernance(skills);
  checkRetiredAndStale();

  if (failures.length > 0) {
    console.error(`Repository contract check failed with ${failures.length} problem(s):`);
    for (const failure of failures) console.error(`  - ${failure}`);
    process.exit(1);
  }

  const promoted = skills.filter((skill) => skill.bucket in PROMOTED_BUCKETS);
  const userInvoked = promoted.filter((skill) => !skill.modelInvocable).length;
  const modelInvoked = promoted.filter((skill) => skill.modelInvocable).length;
  console.log(
    `Repository contract holds: ${promoted.length} promoted skills (${userInvoked} user-invoked, ${modelInvoked} model-invoked).`,
  );
}

await main();
