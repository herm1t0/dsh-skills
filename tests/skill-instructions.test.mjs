import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { parseDocument } from "yaml";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const promotedBuckets = ["engineering", "productivity"];

function skillDirectories() {
  return promotedBuckets.flatMap((bucket) => {
    const root = join(repoRoot, "skills", bucket);
    return readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(root, entry.name));
  });
}

function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

function skillPath(name) {
  for (const bucket of promotedBuckets) {
    const path = join(repoRoot, "skills", bucket, name, "SKILL.md");
    try {
      readFileSync(path, "utf8");
      return path;
    } catch {
      // Try the next promoted bucket.
    }
  }
  throw new Error(`missing promoted skill ${name}`);
}

function readSkill(name) {
  return readFileSync(skillPath(name), "utf8");
}

function frontmatter(content, path) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, `${relative(repoRoot, path)} must have frontmatter`);
  const doc = parseDocument(match[1], { strict: true, uniqueKeys: true });
  assert.equal(doc.errors.length, 0, `${relative(repoRoot, path)} has invalid frontmatter`);
  return doc.toJS();
}

test("promoted instructions contain no stale cross-harness wording", () => {
  for (const directory of skillDirectories()) {
    for (const path of markdownFiles(directory)) {
      const content = readFileSync(path, "utf8");
      const where = relative(repoRoot, path);
      assert.doesNotMatch(content, /Skill tool/, `${where} still names the old capitalized Skill tool`);
      assert.doesNotMatch(content, /\/clear\b/, `${where} still recommends /clear`);
      assert.doesNotMatch(content, /\bforeground\b/i, `${where} still assumes foreground subagents`);
      assert.doesNotMatch(content, /\bsubagent_fork\b/, `${where} still uses subagent_fork`);
      assert.doesNotMatch(content, /argument-hint/i, `${where} still relies on ignored argument-hint metadata`);
    }
    const instructionPath = join(directory, "SKILL.md");
    const skill = frontmatter(readFileSync(instructionPath, "utf8"), instructionPath);
    for (const legacyKey of ["disableModelInvocation", "modelInvocable", "userInvocable"]) {
      assert.ok(!(legacyKey in skill), `${relative(repoRoot, instructionPath)} still has legacy ${legacyKey}`);
    }
  }
});

test("ask-matt routes from public descriptions and uses DSH phase guidance", () => {
  const router = readSkill("ask-matt");
  const boundaries = readFileSync(join(repoRoot, "skills", "engineering", "ask-matt", "PHASE-BOUNDARIES.md"), "utf8");

  assert.match(router, /Route from the skill names and concise descriptions/i);
  assert.match(router, /user-invoked/i);
  assert.match(router, /DSH hides|hidden from the model/i);
  assert.doesNotMatch(router, /read (that|the) skill's SKILL\.md/i);
  assert.doesNotMatch(router, /\/clear\b/);
  assert.doesNotMatch(boundaries, /\/clear\b/);
  assert.doesNotMatch(boundaries, /Pass it an instruction/i);
  assert.doesNotMatch(boundaries, /seed a fresh session/i);
  assert.match(router, /compacts (the|this) current session|compacts (the|this) session/i);
  assert.match(boundaries, /current session/i);
  assert.match(boundaries, /takes no arguments/i);
});

test("skills invoke model-invocable dependencies through the lowercase skill tool", () => {
  const callers = [
    "grill-me",
    "grill-with-docs",
    "handoff",
    "implement",
    "implement-spec",
    "improve-codebase-architecture",
    "retro",
    "tdd",
    "triage",
    "wayfinder",
  ];
  for (const name of callers) {
    const content = readSkill(name);
    assert.match(content, /`skill` tool/, `${name} must call the lowercase skill tool`);
    assert.doesNotMatch(content, /Skill tool/, `${name} must not name the old Skill tool`);
  }
});

test("delegation and setup guidance describe current DSH behavior", () => {
  const review = readSkill("code-review");
  assert.match(review, /Issue both (?:subagent|sub-agent) calls together/i);
  assert.match(review, /asynchronous|asynchronously/i);
  assert.match(review, /completion notices/i);
  assert.doesNotMatch(review, /foreground/i);

  const setup = readSkill("setup-matt-pocock-skills");
  assert.match(setup, /If `AGENTS\.md` exists, edit it\./);
  assert.match(setup, /If neither exists, create `AGENTS\.md`\./);
  assert.doesNotMatch(setup, /If `CLAUDE\.md` exists, edit it\./);
  assert.doesNotMatch(setup, /available skills/i);
  assert.match(setup, /user-invoked/i);
  assert.match(setup, /model-facing skill catalog/i);

  const retro = readSkill("retro");
  assert.match(retro, /`AGENTS\.md`/);
  assert.doesNotMatch(retro, /CLAUDE\.md/);
});

test("writing-for-agents teaches DSH invocation controls and metadata handling", () => {
  const guidance =
    readSkill("writing-for-agents") +
    readFileSync(
      join(repoRoot, "skills", "productivity", "writing-for-agents", "SKILL-MECHANICS.md"),
      "utf8",
    );

  assert.match(guidance, /independent/i);
  assert.match(guidance, /disable-model-invocation/);
  assert.match(guidance, /user-invocable/);
  assert.match(guidance, /500/);
  assert.match(guidance, /whenToUse/);
  assert.match(guidance, /model catalog/i);
  assert.match(guidance, /loaded skill wrapper|loaded wrapper/i);
  assert.match(guidance, /ignored/i);
  assert.match(guidance, /metadata/i);
  assert.doesNotMatch(guidance, /Two choices/);
  assert.doesNotMatch(guidance, /CLAUDE\.md/);
});

test("handoff and teach keep argument guidance in their instruction bodies", () => {
  const handoff = readSkill("handoff");
  const teach = readSkill("teach");

  assert.equal(frontmatter(handoff, skillPath("handoff"))["argument-hint"], undefined);
  assert.equal(frontmatter(teach, skillPath("teach"))["argument-hint"], undefined);
  assert.match(handoff, /If the user passed arguments/i);
  assert.match(teach, /If they passed a topic as an argument/i);
});
