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

test("package manifest targets the installed DSH 0.4.0-rc.1 through the public compatibility API", async () => {
  const pkg = readPackage();
  const dsh = findDshInstall();
  const appBoot = await dsh.importPackage("@deepseek-ai/dsh-app-boot");

  assert.equal(typeof pkg.engines?.dsh, "string");
  assert.equal(
    appBoot.evaluatePluginCompatibility(pkg, {}, dsh.version),
    undefined,
    `dsh-skills must be compatible with the installed DSH ${dsh.version}`,
  );
  assert.equal(
    appBoot.evaluatePluginCompatibility(pkg, {}, "0.4.0"),
    undefined,
    "dsh-skills must accept the DSH 0.4.0 final release",
  );
  assert.notEqual(
    appBoot.evaluatePluginCompatibility(pkg, {}, "0.5.0"),
    undefined,
    "dsh-skills must reject DSH versions outside its declared 0.4 range",
  );
  assert.notEqual(
    appBoot.evaluatePluginCompatibility(pkg, {}, "0.3.0-rc.5"),
    undefined,
    "dsh-skills must reject the retired DSH 0.3.0-rc.5 target",
  );
  assert.equal(typeof pkg.dsh?.bundle?.patch, "string");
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
  assert.ok(config.customSkillDirs !== null && typeof config.customSkillDirs === "object");
  assert.equal(
    typeof config.customSkillDirs.__jsExpr,
    "string",
    "customSkillDirs must be a single !!js expression",
  );
});
