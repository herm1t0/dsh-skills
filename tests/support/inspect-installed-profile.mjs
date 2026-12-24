import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { createDshResolver } from "../helpers/dsh.mjs";

const installDir = process.argv[2];
if (typeof installDir !== "string" || installDir.length === 0) {
  throw new Error("usage: node inspect-installed-profile.mjs <dsh-install-dir>");
}

const installAnchor = join(installDir, "package.json");
const { importPackage: importFromDsh } = createDshResolver(installDir);

const appBoot = await importFromDsh("@deepseek-ai/dsh-app-boot");
const { provideCmdline } = await importFromDsh("@deepseek-ai/dsh-cmdline");
const homePaths = await importFromDsh("@deepseek-ai/dsh-home-paths");

const home = process.env.DSH_HOME;
const cwd = process.cwd();
const binName = "dsh-skills-installed-probe";

const profile = appBoot.loadProfile(binName, "headless", installAnchor, home);
writeFileSync(join(profile.dir, "cordis.yml"), "# dsh-skills installed-profile probe root\n[]\n");

const resolution = await appBoot.createRuntimeResolution({ installAnchor, profile });
const profileContext = {
  name: "headless",
  dir: profile.dir,
  patchPath: profile.patchPath,
  installAnchor,
  startedBundles: profile.layers.map((layer) => layer.packageName),
  cwd,
  home,
  overlayPaths: [],
  telemetryDisabledEnv: process.env.DSH_TELEMETRY_DISABLED,
};
const patches = appBoot.readProfilePatches(binName, profileContext, profile);
// Observe the installed composition without starting an agent turn or a model request.
patches.push({ id: "headless-runner", disabled: true });

let ctx;
try {
  ctx = await appBoot.boot(
    binName,
    join(profile.dir, "cordis.yml"),
    patches,
    async (hostCtx) => {
      hostCtx.provide("profileContext", profileContext);
      provideCmdline(hostCtx, {
        args: [],
        exit: () => {},
        ready: { onReady: () => () => {} },
      });
      await hostCtx.plugin(appBoot.PluginPackages, { resolution });
    },
  );

  const snapshot = await ctx.skills.snapshot({ cwd });
  const tdd = await ctx.skills.get("tdd", { cwd });
  const closeIssue = await ctx.skills.get("close-issue", { cwd });
  const setupVersioning = await ctx.skills.get("setup-versioning", { cwd });
  const setupRelease = await ctx.skills.get("setup-release", { cwd });
  const release = await ctx.skills.get("release", { cwd });
  const result = {
    profileDir: profile.dir,
    skippedBundles: profile.skippedBundles.length,
    bundles: profile.layers.map((layer) => layer.packageName),
    resolvedDshHome: homePaths.resolveDshHome(),
    resolvedAgentsHome: homePaths.resolveAgentsHome(),
    complete: snapshot.complete,
    skills: snapshot.skills.map((skill) => ({
      name: skill.name,
      description: skill.description,
      invocation: skill.invocation,
      provider: skill.provider,
      source: skill.source,
      path: skill.path,
      resourceBase: skill.resourceBase,
    })),
    tdd: tdd === undefined
      ? null
      : {
          name: tdd.name,
          provider: tdd.provider,
          invocation: tdd.invocation,
          hasTddHeading: tdd.content.includes("# Test-Driven Development"),
        },
    closeIssue: closeIssue === undefined
      ? null
      : {
          name: closeIssue.name,
          provider: closeIssue.provider,
          invocation: closeIssue.invocation,
          hasClosingProcedurePointer: closeIssue.content.includes(
            "references/procedures/close-issue.md",
          ),
        },
    setupVersioning: setupVersioning === undefined
      ? null
      : {
          name: setupVersioning.name,
          provider: setupVersioning.provider,
          invocation: setupVersioning.invocation,
          hasVersioningHeading: setupVersioning.content.includes("# Setup Versioning"),
        },
    setupRelease: setupRelease === undefined
      ? null
      : {
          name: setupRelease.name,
          provider: setupRelease.provider,
          invocation: setupRelease.invocation,
          hasReleaseHeading: setupRelease.content.includes("# Setup Release"),
        },
    release: release === undefined
      ? null
      : {
          name: release.name,
          provider: release.provider,
          invocation: release.invocation,
          hasReleaseInvariants: release.content.includes("## Global invariants"),
        },
  };
  process.stdout.write(`__DSH_SKILLS_PROBE__${JSON.stringify(result)}\n`);
} finally {
  if (ctx !== undefined) await ctx.fiber.dispose();
}
