import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import {
  FORK_LOCAL_COPYRIGHT_HOLDER,
  FORK_LOCAL_SKILLS,
  UPSTREAM_COPYRIGHT_HOLDER,
  promotedBucketOf,
} from "../../tests/helpers/catalog.mjs";
import { extractLinks, markdownSection } from "./markdown.mjs";
import { PACKAGE_NAME } from "./package.mjs";

const COPYRIGHT_HOLDERS = [UPSTREAM_COPYRIGHT_HOLDER, FORK_LOCAL_COPYRIGHT_HOLDER];
const ORIGINAL_SKILL_CATEGORY = /\b(?:original|upstream)[\s-]+(?:agent[\s-]+)?skills?\b/i;
const FORK_LOCAL_SKILL_CATEGORY = /\bfork-local[\s-]+(?:agent[\s-]+)?skills?\b/i;

const REQUIRED_MIT_LICENSE = `MIT License

Copyright (c) 2026 ${UPSTREAM_COPYRIGHT_HOLDER}
Copyright (c) 2026 ${FORK_LOCAL_COPYRIGHT_HOLDER}

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.`;

function escapeRegExp(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function sentences(text) {
  return text.split(/(?<=[.!?])\s+/).map((sentence) => sentence.trim()).filter(Boolean);
}

function attributionClauses(text) {
  const holderPattern = COPYRIGHT_HOLDERS.map(escapeRegExp).join("|");
  const separator = new RegExp(
    `(?:[.;]|,\\s*(?:and|while|whereas|but)\\b|\\band\\b(?=\\s+(?:${holderPattern})\\b))`,
    "i",
  );
  return text.split(separator).map((clause) => clause.trim()).filter(Boolean);
}

function attributesCopyright(text, holder, category) {
  const holderPattern = new RegExp(`\\b${escapeRegExp(holder)}\\b`, "i");
  const otherHolderPatterns = COPYRIGHT_HOLDERS
    .filter((candidate) => candidate !== holder)
    .map((candidate) => new RegExp(`\\b${escapeRegExp(candidate)}\\b`, "i"));
  return attributionClauses(text).some((clause) =>
    holderPattern.test(clause) &&
    /\bcopyright\b/i.test(clause) &&
    category.test(clause) &&
    !otherHolderPatterns.some((pattern) => pattern.test(clause)) &&
    !/\b(?:not|never|no)\b/i.test(clause),
  );
}

function licensesBothCategoriesUnderMit(text) {
  return text.split(/(?<=[.!?])\s+|;\s*/).map((clause) => clause.trim()).filter(Boolean)
    .some((clause) =>
      /\bMIT\b/.test(clause) &&
      !/\b(?:not|never|except|excluding)\b/i.test(clause) &&
      (/\bboth\b/i.test(clause) ||
        (ORIGINAL_SKILL_CATEGORY.test(clause) && FORK_LOCAL_SKILL_CATEGORY.test(clause))),
    );
}

function hasForkLocalDefinition(text) {
  const origin = /(?:\b(?:authored|written|created|originated)\b[^.]{0,80}\bin this fork\b|\bin this fork\b[^.]{0,80}\b(?:authored|written|created|originated)\b)/i;
  const inherited = /\binherited\b[^.]{0,80}\bupstream\b/i;
  const editCaveat = /\b(?:editing|adapting|modifying)\b[^.]{0,100}\binherited\b[^.]{0,100}\b(?:does not|never|must not)\b[^.]{0,80}\b(?:make|makes|classify|reclassify)\b[^.]{0,60}\bfork-local\b/i;
  return origin.test(text) && inherited.test(text) && editCaveat.test(text);
}

function glossaryDefinition(text, term) {
  const lines = text.split(/\r?\n/);
  const marker = `**${term}**:`;
  const start = lines.findIndex((line) => line.trim() === marker);
  if (start === -1) return undefined;
  let end = start + 1;
  while (end < lines.length) {
    const trimmed = lines[end].trim();
    if (trimmed === "" || /^\*\*[^*]+\*\*:$/.test(trimmed)) break;
    end += 1;
  }
  return lines.slice(start + 1, end).join(" ").trim();
}

function hasProvenanceRule(text) {
  const parts = sentences(text);
  const dshBoundary = parts.some((sentence) =>
    /DSH-only/.test(sentence) &&
    /\b(?:not|never)\b/i.test(sentence) &&
    /\bupstream\b/i.test(sentence),
  );
  const requiresDisclosure = parts.some((sentence) =>
    /\bshipped fork-local skills?\b/i.test(sentence) &&
    /\b(?:must be|are|is|should be)\s+(?:disclosed|listed)\b/i.test(sentence) &&
    /README\.md/.test(sentence),
  );
  const futureInstruction = parts.some((sentence) =>
    /\bfuture\b/i.test(sentence) &&
    /\bshipped fork-local\b/i.test(sentence) &&
    /\bdisclosure\b/i.test(sentence) &&
    /\b(?:add|include|list|record)\b/i.test(sentence) &&
    !/\b(?:not|never|do not)\b/i.test(sentence),
  );
  const sourceOnlyRule = parts.some((sentence) =>
    /\bsource-only\b/i.test(sentence) &&
    /README\.md/.test(sentence) &&
    /\b(?:remains? absent|never appears?|(?:do|does|must|should) not appear|(?:is|are) excluded)\b/i.test(sentence),
  );
  return dshBoundary && requiresDisclosure && futureInstruction && sourceOnlyRule && hasForkLocalDefinition(text);
}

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

export function checkGovernance(ctx, skills) {
  const license = readRetained(ctx, "LICENSE");
  if (license !== undefined) {
    if (license.replace(/\r\n/g, "\n").trim() !== REQUIRED_MIT_LICENSE) {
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
    const disclosure = markdownSection(readme, 3, (heading) => /fork-local/i.test(heading));
    if (disclosure === undefined) {
      ctx.fail('README.md: must include a level-three disclosure section labeled "Fork-local"');
    } else {
      const links = extractLinks(disclosure);
      for (const name of FORK_LOCAL_SKILLS) {
        const bucket = promotedBucketOf(name);
        const expectedTarget = bucket === undefined ? undefined : `./skills/${bucket}/${name}/SKILL.md`;
        if (expectedTarget === undefined || !links.includes(expectedTarget)) {
          ctx.fail(`README.md: Fork-local skills disclosure must link to fork-local skill "${name}" at ${expectedTarget ?? "its promoted skill path"}`);
        }
      }
      const attributesUpstream = attributesCopyright(
        disclosure,
        UPSTREAM_COPYRIGHT_HOLDER,
        ORIGINAL_SKILL_CATEGORY,
      );
      const attributesForkLocal = attributesCopyright(
        disclosure,
        FORK_LOCAL_COPYRIGHT_HOLDER,
        FORK_LOCAL_SKILL_CATEGORY,
      );
      if (!attributesUpstream || !attributesForkLocal || !licensesBothCategoriesUnderMit(disclosure)) {
        ctx.fail("README.md: Fork-local skills disclosure must map copyright to Matt Pocock and herm1t and state that both categories use the MIT license");
      }
    }
    const npmInstall = markdownSection(
      readme,
      3,
      (heading) => /^From npm$/i.test(heading),
      { includeFenced: true },
    );
    if (
      npmInstall === undefined ||
      !npmInstall.includes(`dsh plugin --profile <profile> add ${PACKAGE_NAME}`)
    ) {
      ctx.fail('README.md: must document npm installation in a level-three "From npm" section');
    }
    if (!/dsh plugin --profile <profile> add \.\/dsh-skills/.test(readme)) {
      ctx.fail("README.md: must document local checkout installation through dsh plugin --profile <profile> add ./dsh-skills");
    }
    const updating = markdownSection(readme, 2, (heading) => /^Updating$/i.test(heading));
    if (updating === undefined) {
      ctx.fail('README.md: must include a level-two "Updating" section');
    } else if (
      !/Plugins/i.test(updating) ||
      !/Versions/i.test(updating) ||
      !/\bUpdate\b/.test(updating) ||
      !/npm/i.test(updating) ||
      !/Git/i.test(updating)
    ) {
      ctx.fail("README.md: Updating must describe npm, the DSH Plugins page Versions section, the Update action, and the Git install limitation");
    }
    const migration = markdownSection(
      readme,
      3,
      (heading) => /migrat/i.test(heading),
      { includeFenced: true },
    );
    if (migration === undefined) {
      ctx.fail("README.md: must include a migration section for the Git and unscoped installs");
    } else {
      for (const command of [
        `dsh plugin --profile <profile> remove ${PACKAGE_NAME}`,
        "dsh plugin --profile <profile> remove dsh-skills",
        `dsh plugin --profile <profile> add ${PACKAGE_NAME}`,
      ]) {
        if (!migration.includes(command)) {
          ctx.fail(`README.md: migration must include "${command}"`);
        }
      }
      if (!/Git/i.test(migration) || !/unscoped/i.test(migration)) {
        ctx.fail("README.md: migration must cover both the Git install and the unscoped package name");
      }
    }
    if (/\bno npm package\b/i.test(readme)) {
      ctx.fail("README.md: must not state that there is no npm package");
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
      [/32 promoted/i, "32 promoted skills"],
      [/\*\*Fork-local skill\*\*/, "Fork-local skill term"],
      [/\*\*User-invoked skill\*\*/, "User-invoked skill term"],
      [/\*\*Model-invoked skill\*\*/, "Model-invoked skill term"],
      [/\*\*Provider\*\*/, "Provider term"],
    ];
    for (const [pattern, label] of required) {
      if (!pattern.test(glossary)) ctx.fail(`GLOSSARY.md: must retain the ${label} definition`);
    }
    const definition = glossaryDefinition(glossary, "Fork-local skill");
    if (definition === undefined || !hasForkLocalDefinition(definition)) {
      ctx.fail("GLOSSARY.md: Fork-local skill definition must distinguish skills authored in this fork from inherited upstream skills and state that editing an inherited skill does not make it fork-local");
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
    if (!/32 promoted skills/i.test(adr) || !/11 non-promoted skills/i.test(adr)) {
      ctx.fail(".agents/adr/0002-ship-as-a-dsh-native-bundle.md: must record the 32 promoted and 11 non-promoted skills");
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
    if (!/20 user-invoked skills/.test(invocation) || !/32 promoted skills/.test(invocation)) {
      ctx.fail(".agents/invocation.md: must record 20 user-invoked and 32 promoted skills");
    }
  }

  const agents = readRetained(ctx, "AGENTS.md");
  if (agents !== undefined) {
    const required = [
      [/DSH-only native bundle/i, "DSH-only native bundle guidance"],
      [/DeepSeek Harness 0\.3\.0-rc\.4/, "DeepSeek Harness 0.3.0-rc.4 target"],
      [/32 promoted/, "32 promoted skills"],
      [/20 user-invoked/, "20 user-invoked skills"],
      [/12 model-invoked/, "12 model-invoked skills"],
      [/npm test/, "the npm test check"],
      [/cordis\.patch\.yml/, "the cordis.patch.yml bundle wiring"],
    ];
    for (const [pattern, label] of required) {
      if (!pattern.test(agents)) ctx.fail(`AGENTS.md: must retain ${label}`);
    }
    const provenance = markdownSection(agents, 2, (heading) => /provenance/i.test(heading));
    if (provenance === undefined) {
      ctx.fail("AGENTS.md: must retain provenance guidance for fork-local skills");
    } else if (!hasProvenanceRule(provenance)) {
      ctx.fail("AGENTS.md: provenance guidance must define fork-local skills, separate DSH-only from upstream-only membership, require README disclosure, and preserve the source-only rule");
    }
  }
}
