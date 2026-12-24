import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { parseDocument } from "yaml";
import {
  MODEL_INVOCABLE_NAMES,
  NON_PROMOTED_BUCKETS,
  PROMOTED_BUCKETS,
} from "../../tests/helpers/catalog.mjs";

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
  disableModelInvocation: 'use "disable-model-invocation"',
  modelInvocable:
    'omit both invocation controls for a model-invoked skill, or set "disable-model-invocation: true" for a user-invoked skill',
  userInvocable: 'use "user-invocable"',
};

function readSkillFile(ctx, bucket, directory) {
  const path = join(ctx.root, "skills", bucket, directory, "SKILL.md");
  const where = `skills/${bucket}/${directory}/SKILL.md`;
  let content;
  try {
    content = readFileSync(path, "utf8");
  } catch (error) {
    ctx.fail(`${where}: cannot read SKILL.md: ${error.message}`);
    return undefined;
  }
  const lines = content.split(/\r?\n/);
  if (lines[0] !== "---") {
    ctx.fail(`${where}: missing frontmatter block (the first line must be ---)`);
    return undefined;
  }
  const closing = lines.indexOf("---", 1);
  if (closing === -1) {
    ctx.fail(`${where}: missing closing --- frontmatter delimiter`);
    return undefined;
  }
  const doc = parseDocument(lines.slice(1, closing).join("\n"), { strict: true, uniqueKeys: true });
  if (doc.errors.length > 0) {
    ctx.fail(`${where}: invalid YAML frontmatter: ${doc.errors[0].message.split("\n")[0]}`);
    return undefined;
  }
  let data;
  try {
    data = doc.toJS();
  } catch (error) {
    ctx.fail(`${where}: invalid YAML frontmatter: ${error.message}`);
    return undefined;
  }
  if (data === null || typeof data !== "object" || Array.isArray(data)) {
    ctx.fail(`${where}: frontmatter must be a YAML mapping`);
    return undefined;
  }

  for (const key of Object.keys(data)) {
    if (Object.hasOwn(LEGACY_INVOCATION_KEYS, key)) {
      ctx.fail(
        `${where}: legacy invocation key "${key}" is unsupported; ${LEGACY_INVOCATION_KEYS[key]}`,
      );
    } else if (key === "argument-hint") {
      ctx.fail(
        `${where}: unsupported frontmatter field "argument-hint"; put argument guidance in the skill body`,
      );
    } else if (!ALLOWED_FRONTMATTER_KEYS.has(key)) {
      ctx.fail(
        `${where}: unsupported frontmatter field "${key}"; DSH recognizes name, description, whenToUse, metadata, disable-model-invocation, and user-invocable`,
      );
    }
  }

  if (!ctx.check(typeof data.name === "string" && data.name.trim() !== "", `${where}: missing required string "name"`)) {
    return undefined;
  }
  if (!SKILL_NAME.test(data.name)) {
    ctx.fail(`${where}: name "${data.name}" must be lowercase kebab-case (${SKILL_NAME.source})`);
  }
  if (data.name !== directory) {
    ctx.fail(`${where}: frontmatter name "${data.name}" must match its directory name "${directory}"`);
  }
  if (!ctx.check(typeof data.description === "string" && data.description.trim() !== "", `${where}: missing required string "description"`)) {
    return undefined;
  }
  if (Object.hasOwn(data, "whenToUse") && (typeof data.whenToUse !== "string" || data.whenToUse.trim() === "")) {
    ctx.fail(`${where}: "whenToUse" must be a non-empty string when present`);
  }
  if (
    Object.hasOwn(data, "metadata") &&
    (data.metadata === null || typeof data.metadata !== "object" || Array.isArray(data.metadata))
  ) {
    ctx.fail(`${where}: "metadata" must be a YAML mapping when present`);
  }
  for (const key of ["disable-model-invocation", "user-invocable"]) {
    if (Object.hasOwn(data, key) && typeof data[key] !== "boolean") {
      ctx.fail(`${where}: "${key}" must be a YAML boolean true or false`);
    }
  }
  const modelInvocable = data["disable-model-invocation"] !== true;
  if (modelInvocable) {
    const normalizedDescription = data.description.replace(/\s+/g, " ").trim();
    if (normalizedDescription.length > 500) {
      ctx.fail(
        `${where}: description is ${normalizedDescription.length} characters after DSH whitespace normalization, exceeding DSH's 500-character model-catalog limit`,
      );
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
    modelInvocable,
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

export function checkSkills(ctx) {
  const skillsRoot = join(ctx.root, "skills");
  if (!ctx.check(existsSync(skillsRoot), "skills/: bucket directory is missing")) return [];

  const actualBuckets = readdirSync(skillsRoot, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  for (const bucket of actualBuckets) {
    if (!SKILL_BUCKETS.includes(bucket)) {
      ctx.fail(`skills/${bucket}: unexpected bucket; expected ${SKILL_BUCKETS.join(", ")}`);
    }
  }

  const skills = [];
  const seenNames = new Map();
  for (const bucket of SKILL_BUCKETS) {
    const bucketRoot = join(ctx.root, "skills", bucket);
    if (!ctx.check(existsSync(bucketRoot), `skills/${bucket}: bucket directory is missing`)) continue;

    const entries = readdirSync(bucketRoot, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isDirectory() && entry.name !== "README.md") {
        ctx.fail(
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
        ctx.fail(`skills/${bucket}: missing ${kind} skill "${name}"`);
      }
    }
    for (const name of directories) {
      if (!expected.includes(name)) {
        ctx.fail(
          `skills/${bucket}: unexpected skill "${name}" (the ${kind} membership is canonical; update the contract and catalogs intentionally)`,
        );
      }
      if (seenNames.has(name)) {
        ctx.fail(`skills/${bucket}/${name}: skill name "${name}" is duplicated (also in skills/${seenNames.get(name)})`);
      } else {
        seenNames.set(name, bucket);
      }
      const skillDirectory = join(bucketRoot, name);
      if (!existsSync(join(skillDirectory, "SKILL.md"))) {
        ctx.fail(`skills/${bucket}/${name}: missing SKILL.md`);
        continue;
      }
      for (const nested of nestedSkillFiles(skillDirectory)) {
        ctx.fail(
          `skills/${bucket}/${name}: nested ${relative(ctx.root, nested).split(sep).join("/")} is invisible to DSH, which scans only one directory level`,
        );
      }
      const skill = readSkillFile(ctx, bucket, name);
      if (skill !== undefined) {
        skills.push(skill);
      }
    }
  }

  const promoted = skills.filter((skill) => skill.bucket in PROMOTED_BUCKETS);
  const sourceOnly = skills.filter((skill) => !(skill.bucket in PROMOTED_BUCKETS));
  if (promoted.length !== 31) {
    ctx.fail(`skills/: expected exactly 31 promoted skills in the shipped set, found ${promoted.length}`);
  }
  if (sourceOnly.length !== 11) {
    ctx.fail(`skills/: expected exactly 11 source-only skills, found ${sourceOnly.length}`);
  }

  const modelVisible = [];
  const userOnly = [];
  for (const skill of promoted) {
    if (!skill.userInvocable) {
      ctx.fail(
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
      ctx.fail(
        `${skill.where}: must be model-invoked: omit both "disable-model-invocation" and "user-invocable"`,
      );
    } else if (expectedModelInvocable && (skill.hasDisableModelInvocation || skill.hasUserInvocable)) {
      ctx.fail(
        `${skill.where}: must be model-invoked: omit both "disable-model-invocation" and "user-invocable"`,
      );
    } else if (!expectedModelInvocable && skill.modelInvocable) {
      ctx.fail(
        `${skill.where}: must be user-invoked: set "disable-model-invocation: true" so DSH hides it from the model catalog`,
      );
    }
  }
  if (modelVisible.length !== 12) {
    ctx.fail(`skills/: expected exactly 12 model-invocable promoted skills, found ${modelVisible.length}`);
  }
  if (userOnly.length !== 19) {
    ctx.fail(`skills/: expected exactly 19 user-invoked promoted skills, found ${userOnly.length}`);
  }
  return skills;
}
