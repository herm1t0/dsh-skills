import test from "node:test";
import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { findDshInstall } from "./helpers/dsh.mjs";
import { assertPromotedCatalog } from "./helpers/catalog.mjs";

const packageRoot = fileURLToPath(new URL("..", import.meta.url));

async function writeDecoySkill(directory, name) {
  await mkdir(directory, { recursive: true });
  await writeFile(
    join(directory, "SKILL.md"),
    `---\nname: ${name}\ndescription: Decoy skill used to prove default roots are disabled.\n---\n\n# ${name}\n`,
    "utf8",
  );
}

test("deterministic registry probe reports the 32-skill promoted catalog", async (t) => {
  const dsh = findDshInstall();
  const [{ Context }, skillModule, filesystemModule] = await Promise.all([
    dsh.importPackage("@deepseek-ai/cordis"),
    dsh.importPackage("@deepseek-ai/dsh-skill"),
    dsh.importPackage("@deepseek-ai/dsh-skill-filesystem"),
  ]);
  const SkillRegistry = skillModule.default;

  const temp = await mkdtemp(join(tmpdir(), "dsh-skills-registry-"));
  const ctx = new Context();
  t.after(async () => {
    await ctx.fiber.dispose();
    await rm(temp, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  });

  const projectRoot = join(temp, "project");
  await mkdir(join(projectRoot, ".git"), { recursive: true });
  const dshHome = join(temp, "dsh-home");
  const agentsHome = join(temp, "agents-home");
  const decoys = [
    [join(projectRoot, ".dsh", "skills", "decoy-project-dsh"), "decoy-project-dsh"],
    [join(projectRoot, ".agents", "skills", "decoy-project-agents"), "decoy-project-agents"],
    [join(dshHome, "skills", "decoy-user-dsh"), "decoy-user-dsh"],
    [join(agentsHome, "skills", "decoy-user-agents"), "decoy-user-agents"],
  ];
  for (const [directory, name] of decoys) await writeDecoySkill(directory, name);

  await ctx.plugin(SkillRegistry);
  await ctx.plugin(filesystemModule, {
    providerName: "dsh-skills",
    includeDefaultRoots: false,
    dshHome,
    agentsHome,
    customSkillDirs: [
      join(packageRoot, "skills", "engineering"),
      join(packageRoot, "skills", "productivity"),
    ],
    watch: false,
  });

  const snapshot = await ctx.skills.snapshot({ cwd: projectRoot });
  assert.equal(snapshot.complete, true, "discovery must complete without provider failures");
  assertPromotedCatalog(snapshot.skills, { provider: "dsh-skills", packageRoot });

  const names = new Set(snapshot.skills.map((skill) => skill.name));
  for (const [, decoy] of decoys) {
    assert.ok(!names.has(decoy), `${decoy} must stay hidden when default roots are disabled`);
  }

  const tdd = await ctx.skills.get("tdd", { cwd: projectRoot });
  assert.ok(tdd, "loading a representative model-invocable skill must succeed");
  assert.equal(tdd.name, "tdd");
  assert.equal(tdd.provider, "dsh-skills");
  assert.equal(tdd.invocation.modelInvocable, true);
  assert.equal(tdd.invocation.userInvocable, true);
  assert.match(tdd.content, /# Test-Driven Development/);

  const closeIssue = await ctx.skills.get("close-issue", { cwd: projectRoot });
  assert.ok(closeIssue, "loading the close-issue skill body must succeed");
  assert.equal(closeIssue.name, "close-issue");
  assert.equal(closeIssue.provider, "dsh-skills");
  assert.equal(closeIssue.invocation.modelInvocable, true);
  assert.equal(closeIssue.invocation.userInvocable, true);
  assert.match(closeIssue.content, /references\/procedures\/close-issue\.md/);

  const askMatt = snapshot.skills.find((skill) => skill.name === "ask-matt");
  assert.deepEqual(askMatt?.invocation, { modelInvocable: false, userInvocable: true });

  const setupVersioning = await ctx.skills.get("setup-versioning", { cwd: projectRoot });
  assert.ok(setupVersioning, "loading the setup-versioning skill body must succeed");
  assert.equal(setupVersioning.name, "setup-versioning");
  assert.equal(setupVersioning.provider, "dsh-skills");
  assert.equal(setupVersioning.invocation.modelInvocable, false);
  assert.equal(setupVersioning.invocation.userInvocable, true);
  assert.match(setupVersioning.content, /# Setup Versioning/);

  const setupRelease = await ctx.skills.get("setup-release", { cwd: projectRoot });
  assert.ok(setupRelease, "loading the setup-release skill body must succeed");
  assert.equal(setupRelease.name, "setup-release");
  assert.equal(setupRelease.provider, "dsh-skills");
  assert.equal(setupRelease.invocation.modelInvocable, false);
  assert.equal(setupRelease.invocation.userInvocable, true);
  assert.match(setupRelease.content, /# Setup Release/);

  const release = await ctx.skills.get("release", { cwd: projectRoot });
  assert.ok(release, "loading the release skill body must succeed");
  assert.equal(release.name, "release");
  assert.equal(release.provider, "dsh-skills");
  assert.equal(release.invocation.modelInvocable, false);
  assert.equal(release.invocation.userInvocable, true);
  assert.match(release.content, /## Global invariants/);
});
