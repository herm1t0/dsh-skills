import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";
import { PROMOTED_BUCKETS } from "./catalog.mjs";

export const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
export const promotedBuckets = Object.keys(PROMOTED_BUCKETS);
export const procedureNames = ["close-issue", "implement-spec", "retro", "to-spec", "to-tickets"];
export const userInvokedProcedureNames = ["implement-spec", "retro", "to-spec", "to-tickets"];

export function skillDirectories() {
  return promotedBuckets.flatMap((bucket) => {
    const root = join(repoRoot, "skills", bucket);
    return readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(root, entry.name));
  });
}

export function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

export function skillPath(name) {
  const bucket = promotedBuckets.find((candidate) => PROMOTED_BUCKETS[candidate].includes(name));
  if (bucket === undefined) throw new Error(`missing promoted skill ${name}`);
  return join(repoRoot, "skills", bucket, name, "SKILL.md");
}

export function readSkillRaw(name) {
  return readFileSync(skillPath(name), "utf8");
}

export function readProcedure(name) {
  return readFileSync(join(repoRoot, "references", "procedures", `${name}.md`), "utf8");
}

export function readSkill(name) {
  const raw = readSkillRaw(name);
  const procedurePath = join(repoRoot, "references", "procedures", `${name}.md`);
  return existsSync(procedurePath) ? `${raw}\n${readProcedure(name)}` : raw;
}

export function nonPromotedSkillPath(bucket, name) {
  return join(repoRoot, "skills", bucket, name, "SKILL.md");
}

export function readNonPromotedSkill(bucket, name) {
  return readFileSync(nonPromotedSkillPath(bucket, name), "utf8");
}

export function readFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, "skill is missing frontmatter");
  const doc = parseDocument(match[1], { strict: true, uniqueKeys: true });
  assert.equal(doc.errors.length, 0, doc.errors[0]?.message);
  return doc.toJS();
}

export function stripFrontmatter(content) {
  return content.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n+/, "").replace(/\r\n/g, "\n").trim();
}

export function bucketSkillNames(bucket) {
  const root = join(repoRoot, "skills", bucket);
  return readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}
