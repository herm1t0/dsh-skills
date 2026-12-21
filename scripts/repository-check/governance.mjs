import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { FORK_LOCAL_SKILLS, PROMOTED_BUCKETS } from "../../tests/helpers/catalog.mjs";
import { extractLinks } from "./markdown.mjs";

function readRetained(ctx, rel) {
  const path = join(ctx.root, rel);
  if (!existsSync(path)) {
    ctx.fail(`${rel}: retained governance artifact is missing`);
    return undefined;
  }
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    ctx.fail(`${rel}: retained governance artifact cannot be read: ${error.message}`);
    return undefined;
  }
}

function markdownSection(text, heading, level) {
  const marker = `${"#".repeat(level)} ${heading}`;
  const lines = text.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === marker);
  if (start === -1) return undefined;
  let end = lines.findIndex((line, index) => index > start && /^#{1,6}\s/.test(line));
  if (end === -1) end = lines.length;
  return lines.slice(start + 1, end).join("\n");
}

export function checkGovernance(ctx, skills) {
  const license = readRetained(ctx, "LICENSE");
  if (license !== undefined) {
    if (
      !license.includes("MIT License") ||
      !license.includes("Copyright (c) 2026 Matt Pocock") ||
      !license.includes("Copyright (c) 2026 herm1t") ||
      !license.includes("Permission is hereby granted")
    ) {
      ctx.fail("LICENSE: must retain the MIT license text and copyright attribution for Matt Pocock and herm1t");
    }
  }

  const readme = readRetained(ctx, "README.md");
  if (readme !== undefined) {
    if (
      !/mattpocock\/skills/.test(readme) ||
      !/fork/i.test(readme) ||
      !/\bMIT\b/.test(readme)
    ) {
      ctx.fail("README.md: must retain upstream provenance (the mattpocock/skills fork and MIT license attribution)");
    }
    const disclosure = markdownSection(readme, "Fork-local skills", 3);
    if (disclosure === undefined) {
      ctx.fail('README.md: must include a "### Fork-local skills" disclosure section');
    } else {
      const links = extractLinks(disclosure);
      for (const name of FORK_LOCAL_SKILLS) {
        const bucket = Object.entries(PROMOTED_BUCKETS)
          .find(([, names]) => names.includes(name))?.[0];
        const expectedTarget = bucket === undefined ? undefined : `./skills/${bucket}/${name}/SKILL.md`;
        if (expectedTarget === undefined || !links.includes(expectedTarget)) {
          ctx.fail(`README.md: Fork-local skills disclosure must link to fork-local skill "${name}" at ${expectedTarget ?? "its promoted skill path"}`);
        }
      }
      const attributesMatt = /Matt Pocock/.test(disclosure) && /copyright/i.test(disclosure);
      const attributesHerm = /\bherm1t\b/.test(disclosure) && /copyright/i.test(disclosure);
      if (!attributesMatt || !attributesHerm || !/\bMIT\b/.test(disclosure)) {
        ctx.fail("README.md: Fork-local skills disclosure must map copyright to Matt Pocock and herm1t and state that both categories use the MIT license");
      }
    }
    if (!/dsh plugin --profile/.test(readme) || !/github:herm1t0\/dsh-skills/.test(readme)) {
      ctx.fail("README.md: must document local and Git installation through dsh plugin --profile <profile> add");
    }
    if (!/no npm package/i.test(readme)) {
      ctx.fail("README.md: must state that there is no npm package or other distribution channel");
    }
  }

  const credits = readRetained(ctx, "skills/engineering/pr/CREDITS.md");
  if (credits !== undefined) {
    if (!credits.includes("Dex Horthy") || !credits.includes("show-me") || !credits.includes("humanlayer")) {
      ctx.fail("skills/engineering/pr/CREDITS.md: must retain the show-me attribution for Dex Horthy");
    }
  }
  const pr = skills.find((skill) => skill.directory === "pr");
  if (pr !== undefined) {
    const metadata = pr.data.metadata;
    const creditsMetadata =
      metadata !== null && typeof metadata === "object" && !Array.isArray(metadata)
        ? metadata.credits
        : undefined;
    if (
      creditsMetadata === null ||
      typeof creditsMetadata !== "object" ||
      Array.isArray(creditsMetadata) ||
      creditsMetadata.skill !== "show-me" ||
      typeof creditsMetadata.url !== "string" ||
      !creditsMetadata.url.includes("show-me")
    ) {
      ctx.fail("skills/engineering/pr/SKILL.md: must retain the attribution metadata under metadata.credits");
    }
  }

  for (const triagePath of [
    "docs/agents/triage-labels.md",
    "skills/engineering/setup-matt-pocock-skills/triage-labels.md",
  ]) {
    const triage = readRetained(ctx, triagePath);
    if (triage === undefined) continue;
    for (const role of ["needs-triage", "needs-info", "ready-for-agent", "ready-for-human", "wontfix"]) {
      const row = triage.match(new RegExp(`^\\|\\s*\`${role}\`\\s*\\|\\s*\`([^\`]+)\`\\s*\\|`, "m"));
      if (row === null) {
        ctx.fail(`${triagePath}: missing mapping row for triage role "${role}"`);
      } else if (row[1] !== role) {
        ctx.fail(`${triagePath}: triage role "${role}" must keep the canonical label "${role}", got "${row[1]}"`);
      }
    }
  }

  const glossary = readRetained(ctx, "GLOSSARY.md");
  if (glossary !== undefined) {
    const required = [
      [/DSH-only/i, "DSH-only repository"],
      [/configuration-only/i, "configuration-only native bundle"],
      [/DeepSeek Harness 0\.3\.0-rc\.4/, "DeepSeek Harness 0.3.0-rc.4 target"],
      [/28 promoted/i, "28 promoted skills"],
      [/\*\*Fork-local skill\*\*/, "Fork-local skill term"],
      [/\*\*User-invoked skill\*\*/, "User-invoked skill term"],
      [/\*\*Model-invoked skill\*\*/, "Model-invoked skill term"],
      [/\*\*Provider\*\*/, "Provider term"],
    ];
    for (const [pattern, label] of required) {
      if (!pattern.test(glossary)) ctx.fail(`GLOSSARY.md: must retain the ${label} definition`);
    }
  }

  const adr = readRetained(ctx, ".agents/adr/0002-ship-as-a-dsh-native-bundle.md");
  if (adr !== undefined) {
    const required = [
      [/DSH-only/i, "the DSH-only fork"],
      [/configuration-only/i, "the configuration-only native bundle"],
      [/host-level/i, "the host-level provider choice"],
      [/manual cop/i, "the rejected manual-copy installation"],
      [/symlink/i, "the rejected symlink installation"],
      [/custom runtime|private (?:skill )?provider/i, "the rejected custom runtime or private provider"],
      [/other harness/i, "the rejected other-harness support"],
    ];
    for (const [pattern, label] of required) {
      if (!pattern.test(adr)) ctx.fail(`.agents/adr/0002-ship-as-a-dsh-native-bundle.md: must record ${label}`);
    }
  }

  const dependencyAdr = readRetained(ctx, ".agents/adr/0001-explicit-setup-pointer-only-for-hard-dependencies.md");
  if (dependencyAdr !== undefined && (!/hard-dependency/i.test(dependencyAdr) || !/soft-dependency/i.test(dependencyAdr))) {
    ctx.fail(".agents/adr/0001-explicit-setup-pointer-only-for-hard-dependencies.md: must retain the hard and soft dependency policy");
  }

  const invocation = readRetained(ctx, ".agents/invocation.md");
  if (invocation !== undefined) {
    for (const token of ["disable-model-invocation", "user-invocable", "`skill`", "`subagent`", "subagent_fork"]) {
      if (!invocation.includes(token)) {
        ctx.fail(`.agents/invocation.md: must retain DSH invocation guidance mentioning ${token}`);
      }
    }
  }

  const agents = readRetained(ctx, "AGENTS.md");
  if (agents !== undefined) {
    const required = [
      [/DSH-only native bundle/i, "DSH-only native bundle guidance"],
      [/DeepSeek Harness 0\.3\.0-rc\.4/, "DeepSeek Harness 0.3.0-rc.4 target"],
      [/28/, "28 promoted skills"],
      [/16 user-invoked/, "16 user-invoked skills"],
      [/12 model-invoked/, "12 model-invoked skills"],
      [/npm test/, "the npm test check"],
      [/cordis\.patch\.yml/, "the cordis.patch.yml bundle wiring"],
    ];
    for (const [pattern, label] of required) {
      if (!pattern.test(agents)) ctx.fail(`AGENTS.md: must retain ${label}`);
    }
    const provenance = markdownSection(agents, "Provenance", 2);
    if (provenance === undefined) {
      ctx.fail("AGENTS.md: must retain provenance guidance for fork-local skills");
    } else if (
      !/DSH-only/.test(provenance) ||
      !/upstream/i.test(provenance) ||
      !/fork-local/i.test(provenance) ||
      !/README\.md/.test(provenance) ||
      !/source-only/i.test(provenance)
    ) {
      ctx.fail("AGENTS.md: provenance guidance must define fork-local skills, separate DSH-only from upstream-only membership, require README disclosure, and preserve the source-only rule");
    }
  }
}
