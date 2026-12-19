import { readFileSync, realpathSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { delimiter, dirname, join, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export const TARGET_DSH_VERSION = "0.3.0-rc.4";

function readManifest(dir) {
  try {
    return JSON.parse(readFileSync(join(dir, "package.json"), "utf8"));
  } catch {
    return undefined;
  }
}

function isDshInstall(dir) {
  return readManifest(dir)?.name === "@deepseek-ai/dsh";
}

function executableCandidates(name) {
  const dirs = (process.env.PATH ?? "").split(delimiter).filter(Boolean);
  const extensions = process.platform === "win32" ? [".cmd", ".exe", ".bat", ""] : [""];
  const files = [];
  for (const dir of dirs) {
    for (const extension of extensions) {
      const file = join(dir, name + extension);
      try {
        if (statSync(file).isFile()) files.push(file);
      } catch {
        // Not present in this PATH directory.
      }
    }
  }
  return files;
}

function installationCandidatesFromExecutable(file) {
  const candidates = [];
  const prefixInstall = join(dirname(file), "node_modules", "@deepseek-ai", "dsh");
  candidates.push(prefixInstall);
  try {
    const real = realpathSync(file);
    if (real.endsWith(join("lib", "bin.js"))) candidates.push(dirname(dirname(real)));
  } catch {
    // The executable may be a shim that does not resolve as a file symlink.
  }
  try {
    const content = readFileSync(file, "utf8");
    const match = content.match(/node_modules[\\/]@deepseek-ai[\\/]dsh[\\/][^"'\s]+/);
    if (match !== null) candidates.push(resolve(dirname(file), match[0], "..", ".."));
  } catch {
    // Binary or unreadable shim.
  }
  return candidates;
}

function npmGlobalCandidate() {
  const result = spawnSync(
    "npm root -g",
    [],
    { encoding: "utf8", shell: true, timeout: 10000 },
  );
  if (result.status !== 0) return undefined;
  const root = result.stdout.trim().split(/\r?\n/).at(-1)?.trim();
  return root ? join(root, "@deepseek-ai", "dsh") : undefined;
}

/**
 * Locate the installed DSH 0.3.0-rc.4 package and expose its public package
 * resolution from the installation anchor.
 */
export function findDshInstall() {
  const candidates = [];
  const add = (dir) => {
    if (typeof dir === "string" && dir.length > 0) candidates.push(resolve(dir));
  };
  add(process.env.DSH_INSTALL_DIR);
  for (const executable of executableCandidates("dsh")) {
    for (const candidate of installationCandidatesFromExecutable(executable)) add(candidate);
  }
  add(npmGlobalCandidate());
  if (process.platform === "win32" && process.env.APPDATA) {
    add(join(process.env.APPDATA, "npm", "node_modules", "@deepseek-ai", "dsh"));
  }

  const seen = new Set();
  const wrongVersions = [];
  for (const dir of candidates) {
    if (seen.has(dir)) continue;
    seen.add(dir);
    if (!isDshInstall(dir)) continue;
    const manifest = readManifest(dir);
    if (manifest.version !== TARGET_DSH_VERSION) {
      wrongVersions.push(`${manifest.version} at ${dir}`);
      continue;
    }
    const installAnchor = join(dir, "package.json");
    const requireFromInstall = createRequire(installAnchor);
    return {
      dir,
      installAnchor,
      manifest,
      version: manifest.version,
      resolvePackage(specifier) {
        return requireFromInstall.resolve(specifier);
      },
      async importPackage(specifier) {
        return import(pathToFileURL(requireFromInstall.resolve(specifier)).href);
      },
    };
  }

  const wrong = wrongVersions.length > 0
    ? ` Found incompatible installations: ${wrongVersions.join("; ")}.`
    : "";
  throw new Error(
    `dsh-skills probes require DSH ${TARGET_DSH_VERSION}.${wrong} ` +
      "Set DSH_INSTALL_DIR to a matching @deepseek-ai/dsh installation or put the matching dsh command on PATH.",
  );
}

/**
 * Build a child-process environment that cannot read or write the real DSH
 * home, the shared agents home, or an inherited profile.
 */
export function isolatedDshEnvironment(tempRoot) {
  const modelKeys = new Set([
    "DEEPSEEK_API_KEY",
    "DEEPSEEK_BASE_URL",
    "DEEPSEEK_SEARCH_BASE_URL",
  ]);
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => {
      const upper = key.toUpperCase();
      return !upper.startsWith("DSH_") && !modelKeys.has(upper);
    }),
  );
  env.DSH_HOME = join(tempRoot, "dsh-home");
  env.DSH_AGENTS_HOME = join(tempRoot, "agents-home");
  env.DSH_TELEMETRY_DISABLED = "1";
  return env;
}
