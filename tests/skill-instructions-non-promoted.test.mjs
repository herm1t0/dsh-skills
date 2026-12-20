import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { existsSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import {
  bucketSkillNames,
  nonPromotedSkillPath,
  procedureNames,
  readFrontmatter,
  readNonPromotedSkill,
  readProcedure,
  readSkillRaw,
  repoRoot,
  stripFrontmatter,
  userInvokedProcedureNames,
} from "./helpers/skills.mjs";

const require = createRequire(import.meta.url);

test("non-promoted skills have valid DSH metadata and matching flat catalogs", () => {
  const allowedKeys = new Set([
    "name",
    "description",
    "disable-model-invocation",
    "user-invocable",
    "whenToUse",
    "metadata",
  ]);

  for (const bucket of ["in-progress", "misc"]) {
    const root = join(repoRoot, "skills", bucket);
    const directories = bucketSkillNames(bucket);
    const catalog = readFileSync(join(root, "README.md"), "utf8");
    const entries = [
      ...catalog.matchAll(/^- \*\*\[([^\]]+)\]\(\.\/([^/]+)\/SKILL\.md\)\*\*: (.+)$/gm),
    ];

    assert.deepEqual(
      entries.map((entry) => entry[2]).sort(),
      directories,
      `skills/${bucket}/README.md must list exactly the skills in its bucket`,
    );

    for (const directory of directories) {
      const content = readNonPromotedSkill(bucket, directory);
      const frontmatter = readFrontmatter(content);

      assert.equal(frontmatter.name, directory, `${bucket}/${directory} name must match its folder`);
      assert.ok(
        typeof frontmatter.description === "string" && frontmatter.description.trim().length > 0,
        `${bucket}/${directory} must have a description`,
      );
      if (frontmatter["disable-model-invocation"] !== true) {
        assert.ok(
          frontmatter.description.replace(/\s+/g, " ").trim().length <= 500,
          `${bucket}/${directory} description must fit DSH's 500-character model-catalog limit`,
        );
      }
      for (const key of Object.keys(frontmatter)) {
        assert.ok(allowedKeys.has(key), `${bucket}/${directory} uses unsupported metadata ${key}`);
      }

      const entry = entries.find((candidate) => candidate[2] === directory);
      assert.ok(entry, `${bucket}/${directory} is missing from its bucket catalog`);
      const expectedLabel =
        frontmatter["disable-model-invocation"] === true ? "User-invoked." : "Model-invoked.";
      assert.ok(
        entry[3].endsWith(expectedLabel),
        `${bucket}/${directory} catalog entry must end with ${expectedLabel}`,
      );
    }
  }
});

test("non-promoted skills invoke model-invocable dependencies explicitly", () => {
  const loopMe = readNonPromotedSkill("in-progress", "loop-me");
  assert.doesNotMatch(loopMe, /argument-hint/i);
  assert.match(loopMe, /If the user passed an argument/i);
  assert.match(loopMe, /Call the `skill` tool with "grilling"/);
  assert.doesNotMatch(loopMe, /stateful `\/grilling`/);

  const fragments = readNonPromotedSkill("in-progress", "writing-fragments");
  assert.match(fragments, /Call the `skill` tool with "grilling"/);

  const deepModules = readNonPromotedSkill("in-progress", "setup-ts-deep-modules");
  assert.match(deepModules, /Call the `skill` tool with "codebase-design"/);
});

test("handoff-to-subagent uses a fresh named DSH subagent without Claude background commands", () => {
  const handoffPath = nonPromotedSkillPath("in-progress", "handoff-to-subagent");
  assert.ok(existsSync(handoffPath), "handoff-to-subagent skill must exist");
  assert.equal(
    existsSync(join(repoRoot, "skills", "in-progress", "claude-handoff")),
    false,
    "the old handoff directory must be gone",
  );

  const handoff = readFileSync(handoffPath, "utf8");
  assert.equal(readFrontmatter(handoff).name, "handoff-to-subagent");
  assert.doesNotMatch(handoff, /argument-hint/i);
  assert.doesNotMatch(handoff, /claude --bg|claude agents|Skill tool/i);
  assert.match(handoff, /If the user passed an argument/i);
  assert.match(handoff, /fresh DSH `subagent`|fresh `subagent`/i);
  assert.match(handoff, /`subagent_fork`/);
  assert.match(handoff, /(?:not|avoid|never|do not use)[^.\n]*`subagent_fork`/i);
  assert.match(handoff, /descriptive `name`/i);
  assert.match(handoff, /`fix-login-bug`/);
  assert.doesNotMatch(handoff, /"Fix login bug"/);
  assert.match(handoff, /summary[\s\S]{0,120}`prompt`|`prompt`[\s\S]{0,120}summary/i);
  assert.match(handoff, /fresh context window/i);
});

test("procedure bodies have one canonical source and EA owns small internal pointers", () => {
  const eaDirectory = join(repoRoot, "skills", "in-progress", "ea");
  const ea = readFileSync(join(eaDirectory, "SKILL.md"), "utf8");
  const pkg = JSON.parse(readFileSync(join(repoRoot, "package.json"), "utf8"));
  assert.ok(pkg.files.includes("references"), "package files must ship the shared plain references");

  for (const name of procedureNames) {
    const canonicalPath = join(repoRoot, "references", "procedures", `${name}.md`);
    const canonical = readProcedure(name);
    assert.ok(existsSync(canonicalPath), `canonical ${name} procedure must exist`);
    assert.ok(canonical.trim().length > 200, `canonical ${name} procedure must hold the real body`);

    const skillBody = stripFrontmatter(readSkillRaw(name));
    const sharedLink = `../../../references/procedures/${name}.md`;
    assert.ok(
      skillBody.includes(`(${sharedLink})`),
      `the ${name} SKILL.md must link to its shared procedure at ${sharedLink}`,
    );
    assert.ok(
      skillBody.length < 250,
      `the ${name} SKILL.md must stay a small pointer instead of duplicating the procedure body`,
    );

    assert.notEqual(
      skillBody.trim(),
      canonical.trim(),
      `the ${name} SKILL.md must not duplicate the canonical procedure body`,
    );
  }

  for (const name of userInvokedProcedureNames) {
    const internalPath = join(eaDirectory, "references", `${name}.md`);
    const relativePath = `references/${name}.md`;
    assert.ok(existsSync(internalPath), `ea must own an internal ${name} procedure`);
    const internal = readFileSync(internalPath, "utf8");
    assert.ok(
      ea.includes(`(${relativePath})`) || ea.includes(`(./${relativePath})`),
      `ea must link to its internal ${name} procedure at ${relativePath}`,
    );
    assert.ok(
      internal.includes(`(../../../../references/procedures/${name}.md)`),
      `ea's internal ${name} pointer must link to the canonical shared procedure`,
    );
    assert.ok(
      internal.length < 300,
      `ea's internal ${name} reference must stay a small pointer, not a copy of the procedure`,
    );
  }

  for (const match of ea.matchAll(/\[[^\]]+\]\(([^)]+)\)/g)) {
    const target = match[1].split("#")[0];
    if (target.length === 0 || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
    const resolvedTarget = resolve(eaDirectory, target);
    const packageRelative = relative(eaDirectory, resolvedTarget);
    assert.ok(
      packageRelative.length > 0 &&
        !packageRelative.startsWith("..") &&
        !isAbsolute(packageRelative) &&
        existsSync(resolvedTarget),
      `ea's relative link ${match[1]} must resolve inside its package`,
    );
  }
});

test("ea delegates with fresh DSH subagents and uses DSH scheduling tools", () => {
  const ea = readNonPromotedSkill("in-progress", "ea");

  assert.match(ea, /`subagent` tool/);
  assert.match(ea, /fresh context window/i);
  assert.match(ea, /Start independent delegations together/i);
  assert.match(ea, /completion notices?/i);
  assert.doesNotMatch(ea, /subagent_fork/);
  assert.doesNotMatch(ea, /`skill` tool/i);
  assert.doesNotMatch(ea, /\.\.\/(?:retro|to-spec|to-tickets|implement-spec)\/SKILL\.md/);

  for (const tool of ["schedule_create", "schedule_list", "schedule_view", "schedule_edit"]) {
    assert.ok(ea.includes(`\`${tool}\``), `ea must direct recurring work through ${tool}`);
  }
  assert.match(ea, /only at the user's explicit request/i);
  assert.doesNotMatch(ea, /harness-permitting/i);
});

test("setup-ts-deep-modules prefers AGENTS.md and its rule count matches the config", () => {
  const content = readNonPromotedSkill("in-progress", "setup-ts-deep-modules");
  const config = require(
    join(repoRoot, "skills", "in-progress", "setup-ts-deep-modules", "dependency-cruiser.config.cjs"),
  );

  assert.equal(config.forbidden.length, 5);
  assert.match(content, /Five rules, all `error`:/);
  assert.doesNotMatch(content, /Four rules|four forbidden rules|four rules in one paragraph/i);
  for (const rule of config.forbidden) {
    assert.ok(content.includes(rule.name), `setup skill must describe the ${rule.name} rule`);
  }
  assert.match(content, /Prefer `AGENTS\.md`/);
  assert.match(content, /If `AGENTS\.md` exists, edit it/);
  assert.match(content, /If neither exists, create `AGENTS\.md`/);
  assert.doesNotMatch(content, /description:.*User-invoked/i);
});

test("migrate-to-shoehorn detects the package manager and uses its typecheck command", () => {
  const content = readNonPromotedSkill("misc", "migrate-to-shoehorn");

  assert.doesNotMatch(content, /\bgrep\b/i);
  assert.match(content, /package manager/i);
  for (const lockfile of ["pnpm-lock.yaml", "yarn.lock", "bun.lock"]) {
    assert.ok(content.includes(lockfile), `migrate-to-shoehorn must detect ${lockfile}`);
  }
  for (const command of [
    "npm run typecheck",
    "pnpm run typecheck",
    "yarn typecheck",
    "bun run typecheck",
  ]) {
    assert.ok(content.includes(command), `migrate-to-shoehorn must include ${command}`);
  }
  assert.doesNotMatch(content, /```bash\r?\nnpm i @total-typescript\/shoehorn/);
});

test("scaffold-exercises creates directories portably and keeps its lint prerequisite explicit", () => {
  const content = readNonPromotedSkill("misc", "scaffold-exercises");

  assert.doesNotMatch(content, /mkdir -p/);
  assert.doesNotMatch(content, /\{[^}]*explainer[^}]*\}/);
  assert.doesNotMatch(content, /then commit with `git commit`/i);
  assert.match(content, /assumes[^.\n]*pnpm ai-hero-cli internal lint/i);
  assert.match(content, /use that command instead/i);
  assert.doesNotMatch(content, /command below/i);
  assert.match(content, /filesystem or file tool/i);
});

test("misc catalog contains only maintained skills", () => {
  assert.deepEqual(bucketSkillNames("misc"), ["migrate-to-shoehorn", "scaffold-exercises"]);
});
