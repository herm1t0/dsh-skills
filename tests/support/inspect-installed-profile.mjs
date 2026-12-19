import { createRequire } from "node:module";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const installDir = process.argv[2];
if (typeof installDir !== "string" || installDir.length === 0) {
  throw new Error("usage: node inspect-installed-profile.mjs <dsh-install-dir>");
}

const installAnchor = join(installDir, "package.json");
const requireFromInstall = createRequire(installAnchor);
const importFromDsh = (specifier) =>
  import(pathToFileURL(requireFromInstall.resolve(specifier)).href);

const appBoot = await importFromDsh("@deepseek-ai/dsh-app-boot");
const { provideCmdline } = await importFromDsh("@deepseek-ai/dsh-cmdline");
const homePaths = await importFromDsh("@deepseek-ai/dsh-home-paths");

const home = process.env.DSH_HOME;
const agentsHome = process.env.DSH_AGENTS_HOME;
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
          startsWithHeading: tdd.content.includes("# Test-Driven Development"),
        },
  };
  process.stdout.write(`__DSH_SKILLS_PROBE__${JSON.stringify(result)}\n`);
} finally {
  if (ctx !== undefined) await ctx.fiber.dispose();
}
