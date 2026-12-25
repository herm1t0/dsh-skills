import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import {
  NON_PROMOTED_BUCKETS,
  PROMOTED_BUCKETS,
  promotedBucketOf,
} from "../../tests/helpers/catalog.mjs";
import { extractLinks, nonFencedLines } from "./markdown.mjs";

const SKILL_BUCKETS = ["engineering", "productivity", "in-progress", "misc", "deprecated"];

function parseCatalog(text) {
  const entries = [];
  let section = null;
  for (const line of nonFencedLines(text)) {
    const heading = line.match(/^##\s+(.+?)\s*$/);
    if (heading !== null) {
      section = heading[1];
      continue;
    }
    const entry = line.match(/^- \*\*\[([^\]]+)\]\(([^)]+)\)\*\*:\s*(.+?)\s*$/);
    if (entry !== null) {
      entries.push({
        section,
        name: entry[1],
        target: entry[2],
        description: entry[3],
      });
    }
  }
  return entries;
}

function bucketOf(name) {
  const promoted = promotedBucketOf(name);
  if (promoted !== undefined) return promoted;
  return Object.keys(NON_PROMOTED_BUCKETS)
    .find((bucket) => NON_PROMOTED_BUCKETS[bucket].includes(name));
}

function validateCatalog(ctx, {
  text,
  where,
  catalogPath,
  byDirectory,
  expectedNames,
  mode,
  bucket,
}) {
  const entries = parseCatalog(text);
  const seen = new Set();

  for (const entry of entries) {
    if (seen.has(entry.name)) ctx.fail(`${where}: duplicate catalog entry for "${entry.name}"`);
    seen.add(entry.name);

    const entryBucket = bucketOf(entry.name);
    if (mode === "top") {
      if (entryBucket === undefined) {
        ctx.fail(`README.md: unexpected catalog entry "${entry.name}"; only the 32 promoted skills belong in the top-level catalog`);
        continue;
      }
      if (!(entryBucket in PROMOTED_BUCKETS)) {
        ctx.fail(`README.md: source-only skill "${entry.name}" must not appear in the top-level catalog`);
        continue;
      }
    } else if (!expectedNames.includes(entry.name)) {
      ctx.fail(`${where}: unexpected catalog entry "${entry.name}"; it is not in skills/${bucket}`);
      continue;
    }

    const skill = byDirectory.get(entry.name);
    if (skill === undefined) continue;

    if (mode === "source-only") {
      const label = skill.modelInvocable ? "Model-invoked." : "User-invoked.";
      if (!entry.description.endsWith(label)) {
        ctx.fail(`${where}: "${entry.name}" catalog entry must end with "${label}" to match its frontmatter`);
      }
    } else {
      const expectedSection = skill.modelInvocable ? "Model-invoked" : "User-invoked";
      if (entry.section !== expectedSection) {
        ctx.fail(`${where}: "${entry.name}" must be listed under ## ${expectedSection} to match its frontmatter, got ## ${entry.section ?? "(no section)"}`);
      }
    }

    const expectedPath = join(ctx.root, "skills", entryBucket, entry.name, "SKILL.md");
    const expectedTarget = mode === "top"
      ? `./skills/${entryBucket}/${entry.name}/SKILL.md`
      : `./${entry.name}/SKILL.md`;
    const resolved = resolve(dirname(catalogPath), entry.target);
    if (resolved !== expectedPath) {
      ctx.fail(`${where}: catalog entry "${entry.name}" must link to ${expectedTarget}, got ${entry.target}`);
    }
    if (!existsSync(resolved)) {
      ctx.fail(`${where}: catalog entry "${entry.name}" links to a missing file (${entry.target})`);
    }
  }

  for (const name of expectedNames) {
    if (seen.has(name)) continue;
    if (mode === "top") {
      ctx.fail(`README.md: missing catalog entry for promoted skill "${name}"`);
    } else {
      ctx.fail(`${where}: missing catalog entry for "${name}"`);
    }
  }
}

export function checkCatalogs(ctx, skills) {
  const byDirectory = new Map(skills.map((skill) => [skill.directory, skill]));
  const canonicalPromoted = Object.values(PROMOTED_BUCKETS).flat();
  const promotedDescriptions = new Map();
  for (const bucket of Object.keys(PROMOTED_BUCKETS)) {
    const catalogPath = join(ctx.root, "skills", bucket, "README.md");
    if (!existsSync(catalogPath)) continue;
    for (const entry of parseCatalog(readFileSync(catalogPath, "utf8"))) {
      promotedDescriptions.set(entry.name, { bucket, description: entry.description });
    }
  }

  const topPath = join(ctx.root, "README.md");
  if (!existsSync(topPath)) {
    ctx.fail("README.md: top-level catalog is missing");
  } else {
    const text = readFileSync(topPath, "utf8");
    for (const heading of ["User-invoked", "Model-invoked"]) {
      if (!new RegExp(`^## ${heading}\\s*$`, "m").test(text)) {
        ctx.fail(`README.md: missing "## ${heading}" catalog section`);
      }
    }
    validateCatalog(ctx, {
      text,
      where: "README.md",
      catalogPath: topPath,
      byDirectory,
      expectedNames: canonicalPromoted,
      mode: "top",
    });
    for (const entry of parseCatalog(text)) {
      const canonical = promotedDescriptions.get(entry.name);
      if (canonical !== undefined && entry.description !== canonical.description) {
        ctx.fail(
          `README.md: description for "${entry.name}" must match skills/${canonical.bucket}/README.md`,
        );
      }
    }
    for (const target of extractLinks(text)) {
      const pathPart = target.split("#")[0].split("?")[0];
      if (/^(?:\.\/)?skills\/(?:in-progress|misc|deprecated)\//.test(pathPart)) {
        ctx.fail(`README.md: top-level catalog must not link to source-only skills (${target})`);
      }
    }
    for (const name of Object.values(NON_PROMOTED_BUCKETS).flat()) {
      if (new RegExp(`(?<![a-z0-9-])${name}(?![a-z0-9-])`).test(text)) {
        ctx.fail(`README.md: source-only skill "${name}" must not appear in the top-level catalog`);
      }
    }
  }

  for (const bucket of SKILL_BUCKETS) {
    const catalogPath = join(ctx.root, "skills", bucket, "README.md");
    const where = `skills/${bucket}/README.md`;
    if (!existsSync(catalogPath)) {
      ctx.fail(`${where}: missing bucket catalog`);
      continue;
    }
    const text = readFileSync(catalogPath, "utf8");
    const promoted = bucket in PROMOTED_BUCKETS;
    const expectedNames = promoted ? PROMOTED_BUCKETS[bucket] : NON_PROMOTED_BUCKETS[bucket];
    if (promoted) {
      for (const heading of ["User-invoked", "Model-invoked"]) {
        if (!new RegExp(`^## ${heading}\\s*$`, "m").test(text)) {
          ctx.fail(`${where}: missing "## ${heading}" catalog section`);
        }
      }
    } else if (/^#{2,6}\s+(?:User-invoked|Model-invoked)\s*$/m.test(text)) {
      ctx.fail(`${where}: source-only bucket catalogs use a flat list, without User-invoked or Model-invoked headings`);
    }
    validateCatalog(ctx, {
      text,
      where,
      catalogPath,
      byDirectory,
      expectedNames,
      mode: promoted ? "promoted" : "source-only",
      bucket,
    });
  }
}
