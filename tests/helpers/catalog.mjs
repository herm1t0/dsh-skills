import assert from "node:assert/strict";
import { isAbsolute, join, relative, resolve, sep } from "node:path";

export const PROMOTED_BUCKETS = {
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

export const EXPECTED_NAMES = Object.values(PROMOTED_BUCKETS).flat().sort();

export const MODEL_INVOCABLE_NAMES = [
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

export const USER_ONLY_NAMES = EXPECTED_NAMES.filter(
  (name) => !MODEL_INVOCABLE_NAMES.includes(name),
);

// Names from the non-promoted buckets, plus the names removed or renamed by
// the planned cleanup. None of them may ever reach the shipped catalog.
export const NON_PROMOTED_NAMES = [
  "claude-handoff",
  "ea",
  "git-guardrails-claude-code",
  "handoff-to-subagent",
  "loop-me",
  "migrate-to-shoehorn",
  "perfect-docs",
  "scaffold-exercises",
  "setup-ts-deep-modules",
  "software-factory",
  "writing-beats",
  "writing-fragments",
  "writing-shape",
];

function bucketOf(name) {
  for (const [bucket, names] of Object.entries(PROMOTED_BUCKETS)) {
    if (names.includes(name)) return bucket;
  }
  throw new Error(`${name} is not a promoted skill`);
}

export function assertPromotedCatalog(
  skills,
  { provider = "dsh-skills", packageRoot } = {},
) {
  assert.ok(Array.isArray(skills), "catalog must be an array");
  const names = skills.map((skill) => skill.name);
  assert.equal(
    skills.length,
    27,
    `expected 27 shipped skills, got ${skills.length}: ${names.join(", ")}`,
  );
  assert.deepEqual(names, EXPECTED_NAMES, "shipped catalog names must match the 27 promoted skills");

  const modelInvocable = [];
  const userOnly = [];
  for (const skill of skills) {
    assert.equal(typeof skill.description, "string", `${skill.name} must have a description`);
    assert.ok(skill.description.trim().length > 0, `${skill.name} must have a nonempty description`);
    assert.equal(skill.provider, provider, `${skill.name} must come from provider ${provider}`);
    assert.equal(skill.source, "custom", `${skill.name} must come from a configured root`);
    assert.equal(skill.invocation.userInvocable, true, `${skill.name} must stay user-invocable`);
    if (typeof skill.invocation.modelInvocable !== "boolean") {
      assert.fail(`${skill.name} must expose a boolean modelInvocable policy`);
    }
    if (skill.invocation.modelInvocable) modelInvocable.push(skill.name);
    else userOnly.push(skill.name);
  }

  assert.deepEqual(
    modelInvocable.sort(),
    MODEL_INVOCABLE_NAMES,
    "the 11 model-invocable skills must keep their invocation profile",
  );
  assert.equal(userOnly.length, 16, "the 16 user-only skills must stay user-only");
  assert.deepEqual(
    userOnly.sort(),
    USER_ONLY_NAMES,
    "the 16 user-only skills must keep their invocation profile",
  );

  for (const name of NON_PROMOTED_NAMES) {
    assert.ok(!names.includes(name), `non-promoted skill ${name} must not appear in the shipped catalog`);
  }

  if (packageRoot !== undefined) {
    const root = resolve(packageRoot);
    for (const skill of skills) {
      assert.ok(typeof skill.path === "string" && isAbsolute(skill.path), `${skill.name} must expose an absolute instruction path`);
      const relativePath = relative(root, skill.path);
      assert.ok(
        relativePath.length > 0 && !relativePath.startsWith("..") && !isAbsolute(relativePath),
        `${skill.name} instruction path must live inside the installed package (${root}), got ${skill.path}`,
      );
      const bucket = bucketOf(skill.name);
      assert.ok(
        relativePath.startsWith(join("skills", bucket) + sep),
        `${skill.name} must be discovered from skills/${bucket}, got ${relativePath}`,
      );
      assert.equal(skill.resourceBase?.kind, "directory", `${skill.name} must expose its directory as resource base`);
      const relativeBase = relative(root, skill.resourceBase.path);
      assert.ok(
        relativeBase.length > 0 && !relativeBase.startsWith("..") && !isAbsolute(relativeBase),
        `${skill.name} resource base must stay inside the installed package, got ${skill.resourceBase.path}`,
      );
    }
  }

  return { modelInvocable, userOnly };
}
