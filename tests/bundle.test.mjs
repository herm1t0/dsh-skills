import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { findDshInstall } from "./helpers/dsh.mjs";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const packagePath = join(repoRoot, "package.json");

function readPackage() {
  return JSON.parse(readFileSync(packagePath, "utf8"));
}

test("package manifest is a configuration-only DSH bundle targeting 0.3.0-rc.4", async () => {
  const pkg = readPackage();
  const dsh = findDshInstall();
  const appBoot = await dsh.importPackage("@deepseek-ai/dsh-app-boot");

  assert.equal(pkg.name, "dsh-skills");
  assert.equal(typeof pkg.engines?.dsh, "string");
  assert.equal(
    appBoot.evaluatePluginCompatibility(pkg, {}, dsh.version),
    undefined,
    `dsh-skills must be compatible with the installed DSH ${dsh.version}`,
  );
  assert.notEqual(
    appBoot.evaluatePluginCompatibility(pkg, {}, "0.4.0"),
    undefined,
    "dsh-skills must reject DSH versions outside its declared 0.3 range",
  );
  assert.equal(typeof pkg.dsh?.bundle?.patch, "string");

  for (const field of [
    "main",
    "exports",
    "bin",
    "dependencies",
    "optionalDependencies",
    "peerDependencies",
  ]) {
    assert.equal(pkg[field], undefined, `configuration-only bundle must not declare ${field}`);
  }

  assert.ok(Array.isArray(pkg.files), "package files must declare the shipped contents");
  assert.ok(pkg.files.includes("cordis.patch.yml"), "package files must include the bundle patch");
  for (const bucket of ["engineering", "productivity"]) {
    assert.ok(pkg.files.includes(`skills/${bucket}`), `package files must include skills/${bucket}`);
  }
  assert.deepEqual(
    pkg.files.filter((entry) => entry.replace(/^\.\//, "").startsWith("skills")).sort(),
    ["skills/engineering", "skills/productivity"],
    "package files must include only the two promoted skill buckets",
  );
  for (const script of ["changeset", "version", "check-plugin-version"]) {
    assert.equal(pkg.scripts?.[script], undefined, `release-only script ${script} must be removed`);
  }
  for (const dependency of ["@changesets/changelog-github", "@changesets/cli"]) {
    assert.equal(
      pkg.devDependencies?.[dependency],
      undefined,
      `release-only dependency ${dependency} must be removed`,
    );
  }
});

test("bundle patch adds one independent host-level filesystem skill provider", async () => {
  const pkg = readPackage();
  const dsh = findDshInstall();
  const appBoot = await dsh.importPackage("@deepseek-ai/dsh-app-boot");
  const patchPaths = appBoot.bundlePatchPaths(repoRoot, pkg.dsh.bundle);

  assert.equal(patchPaths.length, 1, "the bundle must expose exactly one patch");
  const patches = appBoot.loadOverlayPatches("dsh-skills-test", patchPaths[0]);
  assert.ok(Array.isArray(patches) && patches.length > 0, "the bundle patch must not be empty");
  assert.equal(
    patches.filter((patch) => patch.id !== undefined).length,
    0,
    "the bundle must insert rows instead of overriding an existing provider",
  );

  const rows = patches.flatMap((patch) => patch.insert ?? []);
  assert.equal(rows.length, 1, "the bundle must insert exactly one provider row");
  const [row] = rows;
  assert.equal(typeof row.id, "string");
  assert.notEqual(row.id, "skill-filesystem");
  assert.equal(row.name, "@deepseek-ai/dsh-skill-filesystem");
  assert.equal(row.disabled, undefined, "the added provider row must be enabled");

  const config = row.config;
  assert.ok(config !== null && typeof config === "object");
  assert.equal(typeof config.providerName, "string");
  assert.ok(config.providerName.length > 0);
  assert.notEqual(config.providerName, "filesystem", "the added provider must use a unique name");
  assert.equal(config.includeDefaultRoots, false, "the added provider must disable default roots");
  assert.ok(Array.isArray(config.customSkillDirs), "customSkillDirs must be a list of two roots");
  assert.equal(config.customSkillDirs.length, 2);
  for (const root of config.customSkillDirs) {
    assert.equal(typeof root, "object");
    assert.ok(root !== null, "each custom root must be a !!js expression");
    assert.equal(typeof root.__jsExpr, "string", "each custom root must be a !!js expression");
  }
});
