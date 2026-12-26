import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { UPSTREAM_COPYRIGHT_HOLDER } from "../../tests/helpers/catalog.mjs";

export const PACKAGE_FILES = [
  "LICENSE",
  "README.md",
  "cordis.patch.yml",
  "references",
  "skills/engineering",
  "skills/productivity",
];

export const PACKAGE_NAME = "@herm1t/dsh-skills";
const VERSION_PATTERN = /^\d+\.\d+\.\d+$/;
const ROOT_LIFECYCLE_SCRIPTS = [
  "preinstall",
  "install",
  "postinstall",
  "prepare",
  "prepublish",
  "prepublishOnly",
];

const RUNTIME_FIELDS = [
  "main",
  "exports",
  "bin",
  "dependencies",
  "optionalDependencies",
  "peerDependencies",
  "bundleDependencies",
  "bundledDependencies",
  "imports",
];

function sameSet(actual, expected) {
  const left = [...new Set(actual)].sort();
  const right = [...new Set(expected)].sort();
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function readPackage(ctx) {
  const path = join(ctx.root, "package.json");
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    ctx.fail(`package.json: cannot read or parse: ${error.message}`);
    return undefined;
  }
}

export function checkPackageManifest(ctx, pkg) {
  ctx.check(pkg.name === PACKAGE_NAME, `package.json: name must be "${PACKAGE_NAME}", got ${JSON.stringify(pkg.name)}`);
  ctx.check(
    typeof pkg.version === "string" && VERSION_PATTERN.test(pkg.version),
    `package.json: version must be three numeric components (MAJOR.MINOR.PATCH or YYYY.M.D), got ${JSON.stringify(pkg.version)}`,
  );
  ctx.check(
    pkg.private !== true,
    'package.json: must be publishable to npm; remove "private"',
  );
  ctx.check(
    pkg.publishConfig?.access === "public",
    'package.json: publishConfig.access must be "public" so the scoped package publishes publicly',
  );
  ctx.check(
    typeof pkg.description === "string" &&
      pkg.description.includes(UPSTREAM_COPYRIGHT_HOLDER) &&
      /fork-local/i.test(pkg.description),
    `package.json: description must credit ${UPSTREAM_COPYRIGHT_HOLDER}'s original skills and acknowledge fork-local skills`,
  );
  ctx.check(pkg.license === "MIT", `package.json: license must be "MIT", got ${JSON.stringify(pkg.license)}`);
  ctx.check(
    typeof pkg.repository?.url === "string" && pkg.repository.url.includes("github.com/herm1t0/dsh-skills"),
    "package.json: repository must point at github.com/herm1t0/dsh-skills",
  );
  ctx.check(
    pkg.engines?.dsh === "^0.3.0-rc.5",
    `package.json: engines.dsh must stay "^0.3.0-rc.5" so the bundle targets only the supported DSH 0.3.0-rc.5 line, got ${JSON.stringify(pkg.engines?.dsh)}`,
  );
  ctx.check(
    pkg.dsh?.bundle?.patch === "./cordis.patch.yml",
    'package.json: dsh.bundle.patch must point at "./cordis.patch.yml"',
  );

  for (const field of RUNTIME_FIELDS) {
    ctx.check(
      pkg[field] === undefined,
      `package.json: configuration-only bundle must not declare "${field}" (private runtime code or runtime dependencies)`,
    );
  }

  if (ctx.check(Array.isArray(pkg.files), "package.json: files must list the shipped contents")) {
    ctx.check(
      sameSet(pkg.files, PACKAGE_FILES),
      `package.json: files must be exactly ${PACKAGE_FILES.join(", ")} so only the promoted roots, shared references, and bundle metadata ship; got ${pkg.files.join(", ")}`,
    );
    const skillEntries = pkg.files.filter((entry) => String(entry).replace(/^\.\//, "").startsWith("skills"));
    ctx.check(
      sameSet(skillEntries.map((entry) => String(entry).replace(/^\.\//, "")), ["skills/engineering", "skills/productivity"]),
      "package.json: files must ship only the two promoted skill roots, skills/engineering and skills/productivity",
    );
    for (const entry of PACKAGE_FILES) {
      ctx.check(existsSync(join(ctx.root, entry)), `package.json: shipped entry ${entry} does not exist`);
    }
  }

  const scripts = pkg.scripts ?? {};
  for (const script of ROOT_LIFECYCLE_SCRIPTS) {
    ctx.check(
      scripts[script] === undefined,
      `package.json: root lifecycle script "${script}" must be absent so installing or publishing the bundle runs no root scripts`,
    );
  }
  for (const script of ["changeset", "version", "check-plugin-version"]) {
    ctx.check(scripts[script] === undefined, `package.json: release-only script "${script}" must be removed`);
  }
  for (const dependency of ["@changesets/changelog-github", "@changesets/cli"]) {
    ctx.check(
      pkg.devDependencies?.[dependency] === undefined,
      `package.json: release-only dependency "${dependency}" must be removed`,
    );
  }
  ctx.check(
    typeof scripts["check-repository"] === "string" && scripts["check-repository"].includes("scripts/check-repository.mjs"),
    'package.json: scripts["check-repository"] must run scripts/check-repository.mjs',
  );
  ctx.check(
    typeof scripts.test === "string" && scripts.test.includes("check-repository") && scripts.test.includes("node --test"),
    "package.json: scripts.test must run the repository check and the node --test acceptance probes",
  );
}
