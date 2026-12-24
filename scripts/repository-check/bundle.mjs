import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { parseDocument } from "yaml";
import { copyTree } from "./copy-tree.mjs";

function yamlValue(node) {
  const kind = node?.constructor?.name;
  if (node === null || node === undefined) return undefined;
  if (kind === "Scalar") {
    if (node.tag === "tag:yaml.org,2002:js") return { __jsExpr: String(node.value) };
    return node.value;
  }
  if (kind === "YAMLMap") {
    const object = {};
    for (const pair of node.items) {
      object[String(yamlValue(pair.key))] = yamlValue(pair.value);
    }
    return object;
  }
  if (kind === "YAMLSeq") return node.items.map(yamlValue);
  if (typeof node?.toJS === "function") return node.toJS();
  return node;
}

function evaluateExpression(expression, baseUrl) {
  return Function("baseUrl", `"use strict"; return (${expression});`)(baseUrl);
}

// Keep this seam static. tests/bundle.test.mjs checks the same patch and
// engines.dsh through DSH's public compatibility and overlay APIs.
export function checkBundle(ctx, pkg) {
  const declared = pkg.dsh?.bundle?.patch;
  if (!ctx.check(typeof declared === "string" && declared.length > 0, "package.json: dsh.bundle.patch must be a non-empty path")) {
    return;
  }
  const patchPath = resolve(ctx.root, declared);
  const relativePatch = relative(ctx.root, patchPath);
  if (
    !ctx.check(
      relativePatch.length > 0 &&
        !relativePatch.startsWith("..") &&
        !/^[A-Za-z]:/.test(relativePatch) &&
        !relativePatch.startsWith(sep),
      `cordis.patch.yml: patch file must live inside the package, got ${patchPath}`,
    )
  ) {
    return;
  }
  if (!ctx.check(existsSync(patchPath), `cordis.patch.yml: patch file does not exist at ${patchPath}`)) return;

  let source;
  try {
    source = readFileSync(patchPath, "utf8");
  } catch (error) {
    ctx.fail(`cordis.patch.yml: cannot read the overlay patch: ${error.message}`);
    return;
  }
  const doc = parseDocument(source, { strict: true, uniqueKeys: true });
  if (doc.errors.length > 0) {
    ctx.fail(`cordis.patch.yml: invalid YAML: ${doc.errors[0].message.split("\n")[0]}`);
    return;
  }
  const patches = yamlValue(doc.contents);

  if (!ctx.check(Array.isArray(patches) && patches.length === 1, `cordis.patch.yml: must contain exactly one patch entry that only inserts new provider rows; got ${Array.isArray(patches) ? patches.length : typeof patches} entries (overrides or disables are forbidden)`)) {
    return;
  }
  const [patch] = patches;
  const patchKeys = Object.keys(patch ?? {}).sort();
  ctx.check(
    patchKeys.length === 1 && patchKeys[0] === "insert",
    `cordis.patch.yml: must only insert new provider rows, never override or disable existing rows; got keys ${patchKeys.join(", ") || "none"}`,
  );
  if (patchKeys[0] !== "insert" || !Array.isArray(patch.insert)) return;
  if (!ctx.check(patch.insert.length === 1, `cordis.patch.yml: must insert exactly one provider row, got ${patch.insert.length}`)) {
    return;
  }
  const [row] = patch.insert;
  ctx.check(row?.id === "dsh-skills", `cordis.patch.yml: inserted provider row id must be "dsh-skills", got ${JSON.stringify(row?.id)}`);
  ctx.check(
    row?.name === "@deepseek-ai/dsh-skill-filesystem",
    `cordis.patch.yml: inserted row must use the built-in @deepseek-ai/dsh-skill-filesystem provider, got ${JSON.stringify(row?.name)}`,
  );
  ctx.check(row?.disabled === undefined, "cordis.patch.yml: the added provider row must be enabled");
  const config = row?.config;
  if (!ctx.check(config !== null && typeof config === "object" && !Array.isArray(config), "cordis.patch.yml: inserted row needs a config object")) {
    return;
  }
  ctx.check(
    config.providerName === "dsh-skills",
    `cordis.patch.yml: providerName must be the unique name "dsh-skills", got ${JSON.stringify(config.providerName)}`,
  );
  ctx.check(
    config.includeDefaultRoots === false,
    `cordis.patch.yml: includeDefaultRoots must be false for the added provider, got ${JSON.stringify(config.includeDefaultRoots)}`,
  );
  const skillDirs = config.customSkillDirs;
  if (
    !ctx.check(
      skillDirs !== null &&
        typeof skillDirs === "object" &&
        typeof skillDirs.__jsExpr === "string" &&
        skillDirs.__jsExpr.trim() !== "",
      "cordis.patch.yml: customSkillDirs must be one !!js expression that resolves the two package-anchored promoted skill roots",
    )
  ) {
    return;
  }

  const expectedBuckets = ["engineering", "productivity"];
  const previousCwd = process.cwd();
  const temporary = mkdtempSync(join(tmpdir(), "dsh-skills-contract-roots-"));
  try {
    const packageSegments = typeof pkg.name === "string" ? pkg.name.split("/") : [];
    if (
      packageSegments.length === 0 ||
      packageSegments.length > 2 ||
      packageSegments.some((segment) => segment === "" || segment === "." || segment === "..")
    ) {
      // checkPackageManifest reports the invalid package name before this probe.
      return;
    }
    const installedPackage = join(temporary, "node_modules", ...packageSegments);
    mkdirSync(dirname(installedPackage), { recursive: true });
    copyTree(ctx.root, installedPackage);

    const probeA = join(temporary, "working-a");
    const probeB = join(temporary, "working-b", "nested");
    mkdirSync(probeA, { recursive: true });
    mkdirSync(probeB, { recursive: true });
    const baseUrl = `${pathToFileURL(temporary).href}/`;

    let evaluated;
    try {
      process.chdir(probeA);
      const fromA = evaluateExpression(skillDirs.__jsExpr, baseUrl);
      process.chdir(probeB);
      const fromB = evaluateExpression(skillDirs.__jsExpr, baseUrl);
      if (
        !ctx.check(
          Array.isArray(fromA) && Array.isArray(fromB) && fromA.length === 2 && fromB.length === 2,
          `cordis.patch.yml: customSkillDirs !!js expression must evaluate to exactly two skill directory paths, got ${JSON.stringify(fromA)}`,
        )
      ) {
        return;
      }
      const cwdIndependent =
        fromA.length === fromB.length && fromA.every((value, index) => value === fromB[index]);
      const firstDifferent = fromA.findIndex((value, index) => value !== fromB[index]);
      if (
        !ctx.check(
          cwdIndependent,
          `cordis.patch.yml: customSkillDirs[${Math.max(0, firstDifferent)}] must resolve from the installed package and baseUrl, never from process.cwd(); got ${JSON.stringify(fromA)} and ${JSON.stringify(fromB)}`,
        )
      ) {
        return;
      }
      evaluated = fromA;
    } catch (error) {
      ctx.fail(`cordis.patch.yml: customSkillDirs !!js expression failed: ${error.message}`);
      return;
    }

    const expectedRoots = new Map(
      expectedBuckets.map((bucket) => [
        realpathSync(join(installedPackage, "skills", bucket)),
        bucket,
      ]),
    );
    const found = new Map();
    for (const [index, value] of evaluated.entries()) {
      if (
        !ctx.check(
          typeof value === "string" && value.trim() !== "",
          `cordis.patch.yml: customSkillDirs[${index}] must evaluate to a non-empty path string, got ${JSON.stringify(value)}`,
        )
      ) {
        continue;
      }
      if (
        !ctx.check(
          isAbsolute(value),
          `cordis.patch.yml: customSkillDirs[${index}] must be an absolute package-anchored path, got ${JSON.stringify(value)}`,
        )
      ) {
        continue;
      }
      let actualReal;
      try {
        actualReal = realpathSync(value);
      } catch (error) {
        ctx.fail(`cordis.patch.yml: customSkillDirs[${index}] must resolve inside the installed package: ${error.message}`);
        continue;
      }
      const bucket = expectedRoots.get(actualReal);
      if (bucket === undefined) {
        ctx.fail(
          `cordis.patch.yml: customSkillDirs[${index}] must resolve package-anchored to skills/engineering or skills/productivity inside the installed package, got ${JSON.stringify(value)}`,
        );
        continue;
      }
      found.set(bucket, (found.get(bucket) ?? 0) + 1);
    }
    for (const bucket of expectedBuckets) {
      const count = found.get(bucket) ?? 0;
      if (count === 0) ctx.fail(`cordis.patch.yml: customSkillDirs must include the package-anchored skills/${bucket} root`);
      else if (count > 1) ctx.fail(`cordis.patch.yml: customSkillDirs must include the package-anchored skills/${bucket} root only once`);
    }
  } catch (error) {
    ctx.fail(`cordis.patch.yml: could not evaluate package-anchored customSkillDirs: ${error.message}`);
  } finally {
    try {
      process.chdir(previousCwd);
    } catch {
      // Keep the original failure visible if restoring the cwd fails.
    }
    rmSync(temporary, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 });
  }
}
