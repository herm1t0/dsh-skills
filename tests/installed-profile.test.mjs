import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { findDshInstall, isolatedDshEnvironment } from "./helpers/dsh.mjs";
import {
  EXPECTED_NAMES,
  NON_PROMOTED_NAMES,
  assertPromotedCatalog,
} from "./helpers/catalog.mjs";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const probeScript = fileURLToPath(new URL("./support/inspect-installed-profile.mjs", import.meta.url));
const PROBE_MARKER = "__DSH_SKILLS_PROBE__";
const PACKAGE_NAME = "@herm1t/dsh-skills";

function outputOf(result) {
  return [
    `status: ${String(result.status)}${result.signal ? ` signal: ${result.signal}` : ""}`,
    `stdout:\n${result.stdout ?? ""}`,
    `stderr:\n${result.stderr ?? ""}`,
  ].join("\n");
}

function runProcess(command, args, { cwd, env, what, shell = false }) {
  const result = spawnSync(command, args, {
    cwd,
    env,
    encoding: "utf8",
    timeout: 120000,
    shell,
  });
  if (result.error !== undefined) {
    const reason = result.error.code === "ETIMEDOUT"
      ? "timed out"
      : result.error.message;
    throw new Error(
      `${what} did not complete: ${reason}. ` +
        "Ensure Node, pnpm, and DSH 0.3.0-rc.4 are installed and available for an offline local install.",
    );
  }
  assert.equal(
    result.status,
    0,
    `${what} failed with exit code ${String(result.status)}. ` +
      "Ensure pnpm is on PATH and can install the local checkout without network access.\n" +
      outputOf(result),
  );
  return result;
}

function runNode(args, options) {
  return runProcess(process.execPath, args, options);
}

function runNpm(args, options) {
  const npmCli = process.env.npm_execpath;
  if (typeof npmCli === "string" && npmCli.length > 0) {
    return runProcess(process.execPath, [npmCli, ...args], options);
  }
  return runProcess(
    process.platform === "win32" ? "npm.cmd" : "npm",
    args,
    { ...options, shell: process.platform === "win32" },
  );
}

test("packed local checkout installs and exposes the 31-skill catalog in an isolated headless profile", async (t) => {
  const dsh = findDshInstall();
  const tempRoot = await mkdtemp(join(tmpdir(), "dsh-skills-installed-"));
  t.after(() => rm(tempRoot, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }));

  const work = join(tempRoot, "work");
  const env = isolatedDshEnvironment(tempRoot);
  await mkdir(work, { recursive: true });
  await mkdir(env.DSH_HOME, { recursive: true });
  await mkdir(env.DSH_AGENTS_HOME, { recursive: true });

  assert.ok(work.startsWith(tempRoot), "the probe working directory must be temporary");
  assert.ok(!work.startsWith(repoRoot), "the probe working directory must be outside the repository");
  assert.equal(env.DSH_HOME, join(tempRoot, "dsh-home"));
  assert.equal(env.DSH_AGENTS_HOME, join(tempRoot, "agents-home"));
  for (const inherited of [
    "DSH_PROFILE",
    "DSH_PROFILE_DIR",
    "DSH_INSTALL_DIR",
    "DSH_NODE_EXECUTABLE",
    "DSH_BUNDLED_SKILL_DIR",
    "DSH_SESSION_ID",
    "DSH_SHELL",
    "DSH_WEB_URL",
  ]) {
    assert.equal(env[inherited], undefined, `${inherited} must be cleared for the isolated install`);
  }

  const packed = runNpm(["pack", "--json", "--pack-destination", tempRoot], {
    cwd: repoRoot,
    env,
    what: "npm pack",
  });
  const packedResult = JSON.parse(packed.stdout);
  const packedFile = Array.isArray(packedResult)
    ? packedResult[0]
    : Object.values(packedResult)[0];
  assert.ok(packedFile?.filename, "npm pack --json must report the packed filename");
  const tarball = join(tempRoot, packedFile.filename);
  assert.ok(existsSync(tarball), `npm pack must create ${tarball}`);

  const cli = join(dsh.dir, "lib", "bin.js");
  runNode([cli, "plugin", "--profile", "headless", "add", tarball], {
    cwd: work,
    env,
    what: "dsh plugin manager packed local install",
  });

  const profileDir = join(env.DSH_HOME, "profiles", "headless");
  assert.ok(
    existsSync(join(profileDir, "package.json")),
    `the headless profile must be created under the temporary DSH home, expected ${profileDir}`,
  );
  const manifest = JSON.parse(await readFile(join(profileDir, "package.json"), "utf8"));
  const dependency = manifest.dependencies?.[PACKAGE_NAME];
  assert.equal(
    typeof dependency,
    "string",
    `the profile must record the local checkout as the ${PACKAGE_NAME} dependency`,
  );
  assert.match(dependency, /^(?:link|file):/);
  assert.ok(
    manifest.dsh?.profile?.bundles?.includes(PACKAGE_NAME),
    `the plugin manager must select the ${PACKAGE_NAME} bundle`,
  );
  assert.ok(
    manifest.dsh.profile.bundles.includes("@deepseek-ai/dsh-headless"),
    "the isolated profile must use the headless bundle",
  );
  assert.ok(
    !manifest.dsh.profile.bundles.some((name) => name.startsWith("@deepseek-ai/dsh-web-app")),
    "the isolated profile must be headless",
  );
  const installedPackageRoot = await realpath(
    join(profileDir, "node_modules", ...PACKAGE_NAME.split("/")),
  );
  const installedManifest = JSON.parse(
    await readFile(join(installedPackageRoot, "package.json"), "utf8"),
  );
  assert.equal(
    installedManifest.name,
    PACKAGE_NAME,
    `the installed manifest must name the scoped package ${PACKAGE_NAME}`,
  );
  const realProfileDir = await realpath(profileDir);
  const installedRelativeToProfile = relative(realProfileDir, installedPackageRoot);
  assert.ok(
    installedRelativeToProfile.length > 0 &&
      !installedRelativeToProfile.startsWith("..") &&
      !isAbsolute(installedRelativeToProfile),
    `the installed package must live inside the temporary profile, got ${installedPackageRoot}`,
  );
  const realRepoRoot = await realpath(repoRoot);
  assert.notEqual(installedPackageRoot, realRepoRoot);
  assert.ok(
    !installedPackageRoot.startsWith(realRepoRoot + sep),
    `the installed package must not resolve back to the checkout, got ${installedPackageRoot}`,
  );
  assert.ok(
    existsSync(join(installedPackageRoot, "references", "procedures", "retro.md")),
    "the installed package must include the shared plain procedure references",
  );
  assert.ok(
    existsSync(join(installedPackageRoot, "references", "procedures", "close-issue.md")),
    "the installed package must include the canonical closing procedure",
  );

  // The bundle must not replace or disable the base filesystem provider. A
  // sentinel in the isolated user home is visible only if that provider still
  // runs beside the bundle's added provider.
  const sentinelName = "dsh-skills-probe-sentinel";
  const sentinelDir = join(env.DSH_HOME, "skills", sentinelName);
  await mkdir(sentinelDir, { recursive: true });
  await writeFile(
    join(sentinelDir, "SKILL.md"),
    `---\nname: ${sentinelName}\ndescription: Sentinel skill proving the base filesystem provider still runs.\n---\n\n# Sentinel\n`,
    "utf8",
  );

  const probe = runNode([probeScript, dsh.dir], {
    cwd: work,
    env,
    what: "installed-profile skill registry probe",
  });
  const markerLine = probe.stdout
    .split(/\r?\n/)
    .find((line) => line.startsWith(PROBE_MARKER));
  assert.ok(markerLine, `installed-profile probe did not print its result:\n${outputOf(probe)}`);
  const result = JSON.parse(markerLine.slice(PROBE_MARKER.length));

  assert.equal(result.profileDir, profileDir);
  assert.equal(result.skippedBundles, 0, "the installed bundle must load without being skipped");
  assert.ok(
    result.bundles.includes(PACKAGE_NAME),
    `${PACKAGE_NAME} must be part of the booted profile layers`,
  );
  assert.equal(result.resolvedDshHome, env.DSH_HOME);
  assert.equal(result.resolvedAgentsHome, env.DSH_AGENTS_HOME);
  assert.equal(result.complete, true, "the installed catalog observation must be complete");

  const bundleSkills = result.skills.filter((skill) => skill.provider === "dsh-skills");
  assertPromotedCatalog(bundleSkills, {
    provider: "dsh-skills",
    packageRoot: installedPackageRoot,
  });

  const catalogNames = result.skills.map((skill) => skill.name);
  for (const name of EXPECTED_NAMES) {
    assert.ok(catalogNames.includes(name), `the installed catalog must contain ${name}`);
  }
  for (const name of NON_PROMOTED_NAMES) {
    assert.ok(!catalogNames.includes(name), `the installed catalog must not contain ${name}`);
  }

  const sentinel = result.skills.find((skill) => skill.name === sentinelName);
  assert.ok(sentinel, "the base filesystem provider must still contribute user skills");
  assert.equal(sentinel.provider, "filesystem");
  assert.equal(sentinel.source, "user-dsh");

  assert.ok(result.tdd, "the installed profile must load the tdd skill body through its provider");
  assert.equal(result.tdd.provider, "dsh-skills");
  assert.deepEqual(result.tdd.invocation, { modelInvocable: true, userInvocable: true });
  assert.equal(result.tdd.hasTddHeading, true);

  assert.ok(
    result.closeIssue,
    "the installed profile must load the close-issue skill body through its provider",
  );
  assert.equal(result.closeIssue.provider, "dsh-skills");
  assert.deepEqual(result.closeIssue.invocation, { modelInvocable: true, userInvocable: true });
  assert.equal(result.closeIssue.hasClosingProcedurePointer, true);

  assert.ok(
    result.setupVersioning,
    "the installed profile must load the setup-versioning skill body through its provider",
  );
  assert.equal(result.setupVersioning.provider, "dsh-skills");
  assert.deepEqual(result.setupVersioning.invocation, {
    modelInvocable: false,
    userInvocable: true,
  });
  assert.equal(result.setupVersioning.hasVersioningHeading, true);

  assert.ok(
    result.setupRelease,
    "the installed profile must load the setup-release skill body through its provider",
  );
  assert.equal(result.setupRelease.provider, "dsh-skills");
  assert.deepEqual(result.setupRelease.invocation, {
    modelInvocable: false,
    userInvocable: true,
  });
  assert.equal(result.setupRelease.hasReleaseHeading, true);

  assert.ok(
    result.release,
    "the installed profile must load the release skill body through its provider",
  );
  assert.equal(result.release.provider, "dsh-skills");
  assert.deepEqual(result.release.invocation, {
    modelInvocable: false,
    userInvocable: true,
  });
  assert.equal(result.release.hasReleaseInvariants, true);
});
