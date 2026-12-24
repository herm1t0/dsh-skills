import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REQUIRED_RUNBOOK_SECTIONS } from "./helpers/release.mjs";
import { readFrontmatter, readSkill, readSkillRaw, repoRoot } from "./helpers/skills.mjs";

test("setup-release is user-invoked and records the runbook without touching release state", () => {
  const raw = readSkillRaw("setup-release");
  const frontmatter = readFrontmatter(raw);
  const skill = readSkill("setup-release");

  assert.equal(frontmatter.name, "setup-release");
  assert.equal(
    frontmatter["disable-model-invocation"],
    true,
    "setup-release must stay user-invoked",
  );
  assert.equal(
    frontmatter["user-invocable"],
    undefined,
    "setup-release must stay user-invocable",
  );
  assert.match(skill, /prompt-driven/i);
  assert.match(skill, /adds no helper scripts/i);
  assert.match(skill, /does not require `\/setup-matt-pocock-skills`/i);
  assert.match(skill, /requires the Versioning policy and pointer recorded by `\/setup-versioning`/i);
  assert.match(skill, /docs\/agents\/releasing\.md/);
});

test("setup-release states the no-mutation rule", () => {
  const skill = readSkill("setup-release");

  assert.match(skill, /does not change Versions, manifests, tags, Releases, or release automation/i);
  assert.match(skill, /does not prepare or publish a Release/i);
});

test("setup-release records the global safety invariants its runbook cannot weaken", () => {
  const skill = readSkill("setup-release");

  assert.match(skill, /releases stay manual/i);
  assert.match(skill, /published tags and Releases are never moved or deleted/i);
  assert.match(skill, /a publish never happens without the Publish gate/i);
  assert.match(skill, /never retried, resumed, or rolled back/i);
});

test("setup-release hard-requires the Versioning policy and versioning pointer before writing", () => {
  const skill = readSkill("setup-release");

  assert.match(skill, /docs\/agents\/versioning\.md/);
  assert.match(skill, /complete `## Default`/i);
  assert.match(
    skill,
    /Versioning scheme, Version source, Tag format, Pre-release convention, and Starting Version/i,
  );
  assert.match(skill, /CalVer date timezone when the scheme is CalVer/i);
  assert.match(skill, /top-level `## Versioning` section/i);
  assert.match(skill, /points to `docs\/agents\/versioning\.md`/i);
  assert.match(skill, /Stop without writing anything when:/);
  assert.match(skill, /Tell the user to run `\/setup-versioning` first/i);
  assert.match(skill, /Do not create `docs\/agents\/`, `docs\/agents\/releasing\.md`, or an instruction file/);
  assert.match(skill, /Do not create `docs\/agents\/`[\s\S]{0,120}instruction file/i);
  assert.match(skill, /do not add a `## Releases` section/i);
});

test("setup-release writes the required Release runbook sections", () => {
  const skill = readSkill("setup-release");

  for (const section of REQUIRED_RUNBOOK_SECTIONS) {
    assert.ok(
      skill.includes(section),
      `setup-release must require the runbook section ${section}`,
    );
  }
  assert.match(
    skill,
    /```markdown[\s\S]*## Release plan[\s\S]*## Preflight[\s\S]*## Version selection[\s\S]*## Prepare[\s\S]*## Publish[\s\S]*## Verify[\s\S]*## Do not[\s\S]*```/,
  );
  assert.match(skill, /Include every required section and fill it with repository-specific content/i);
  assert.match(skill, /do not leave a placeholder/i);
});

test("setup-release records the Release plan fields and an explicit release-notes source", () => {
  const skill = readSkill("setup-release");

  for (const field of [
    "Versioned artifact",
    "Target branch",
    "Release channel",
    "Manual trigger",
    "Release-notes source",
  ]) {
    assert.ok(
      skill.includes(`**${field}:**`),
      `setup-release must define the Release plan field ${field}`,
    );
  }
  assert.match(skill, /single Versioned artifact/i);
  assert.match(skill, /Releases are always started manually by the maintainer/i);
  assert.match(skill, /never starts a Release/i);
  for (const source of ["host-generated", "maintainer-provided", "agent-drafted"]) {
    assert.ok(
      skill.includes(source),
      `setup-release must name the release-notes source ${source}`,
    );
  }
  assert.match(skill, /Never leave it implicit or invent a source/i);
});

test("setup-release seeds GitHub Releases and accepts a described channel with publish and verify commands", () => {
  const skill = readSkill("setup-release");

  assert.match(
    skill,
    /repository remote is GitHub[\s\S]{0,160}recommend \*\*GitHub Releases\*\*/i,
  );
  assert.match(skill, /user-described channel/i);
  assert.match(skill, /publish and verify commands/i);
  assert.match(skill, /Do not invent a channel, commands, or a release-notes source/i);
});

test("setup-release explores repository facts before asking only unresolved questions", () => {
  const skill = readSkill("setup-release");

  for (const fact of [
    /manifests/i,
    /release configuration/i,
    /existing tags and Releases/i,
    /current Release runbook/i,
    /release channel/i,
  ]) {
    assert.match(skill, fact);
  }
  assert.match(
    skill,
    /Ask only about release decisions that repository facts and the current conversation do not settle/i,
  );
  assert.match(skill, /Show the complete draft before writing anything/i);
  assert.match(skill, /Write only after they confirm/i);
});

test("setup-release stops without writing when no Release runbook can be established", () => {
  const skill = readSkill("setup-release");

  const ask = skill.indexOf("### 3. Recommend and ask");
  const stop = skill.indexOf("### 4. Stop when no Release runbook can be established");
  assert.ok(
    ask !== -1 && stop > ask,
    "the stop gate must run after the user is asked about unresolved decisions",
  );
  assert.match(
    skill,
    /Stop without writing `docs\/agents\/releasing\.md` or adding a `## Releases` pointer/i,
  );
  assert.match(skill, /no Versioned artifact, no target branch, no release channel, or no publish and verify commands/i);
  assert.match(
    skill,
    /Also stop when the repository has several Versioned artifacts or no release-notes source can be chosen/i,
  );
  assert.match(skill, /Do not invent a channel, commands, or a release-notes source/i);
  assert.match(skill, /Do not create `docs\/agents\/releasing\.md` or add a `## Releases` section on this path/i);
});

test("setup-release shows a diff and preserves manual edits on a re-run", () => {
  const skill = readSkill("setup-release");

  assert.match(skill, /On a re-run, read the existing runbook and instruction file first/i);
  assert.match(skill, /Show a diff of the proposed changes against what is there/i);
  assert.match(skill, /preserve the user's manual edits/i);
  assert.match(skill, /Do not overwrite them silently/i);
  assert.match(skill, /do not add a duplicate `## Releases` section/i);
});

test("setup-release keeps generated prose in the repository language and structural headings in English", () => {
  const skill = readSkill("setup-release");

  assert.match(skill, /target repository's agent-doc language/i);
  assert.match(
    skill,
    /Keep the structural headings `## Release plan`, `## Preflight`, `## Version selection`, `## Prepare`, `## Publish`, `## Verify`, `## Do not`, and `## Releases`[\s\S]{0,200}in English/i,
  );
  assert.match(skill, /paths `docs\/agents\/releasing\.md` and `docs\/agents\/versioning\.md` in English/i);
});

test("setup-release adds a top-level Releases pointer outside any Agent skills block", () => {
  const skill = readSkill("setup-release");

  assert.match(skill, /top-level `## Releases` section outside any `## Agent skills` block/i);
  assert.match(skill, /`AGENTS\.md` when it exists, otherwise `CLAUDE\.md`/i);
  assert.match(skill, /Update that file in place; do not create a competing instruction file/i);
  assert.match(skill, /Never nest the section under `## Agent skills`/i);
  assert.match(skill, /The repository's Release runbook is in `docs\/agents\/releasing\.md`/);
  assert.match(skill, /Read that runbook before preparing or publishing a Release/i);
  assert.match(skill, /publish only through the Publish gate/i);
  assert.match(
    skill,
    /Do not repeat the channel, commands, Version source, tag format, or release-notes source/i,
  );
});

test("setup-release is listed in the README, the engineering catalog, and the Fork-local disclosure", () => {
  const readme = readFileSync(join(repoRoot, "README.md"), "utf8");
  const engineering = readFileSync(
    join(repoRoot, "skills", "engineering", "README.md"),
    "utf8",
  );
  const disclosureStart = readme.indexOf("### Fork-local");
  const disclosureEnd = readme.indexOf("## Installation");
  assert.ok(disclosureStart !== -1 && disclosureEnd > disclosureStart, "the Fork-local disclosure must exist");
  const disclosure = readme.slice(disclosureStart, disclosureEnd);

  const topEntry =
    /^- \*\*\[setup-release\]\(\.\/skills\/engineering\/setup-release\/SKILL\.md\)\*\*: .+$/m;
  const bucketEntry = /^- \*\*\[setup-release\]\(\.\/setup-release\/SKILL\.md\)\*\*: .+$/m;

  assert.match(readme, topEntry);
  assert.match(engineering, bucketEntry);
  const userInvoked = readme.slice(readme.indexOf("## User-invoked"), readme.indexOf("## Model-invoked"));
  assert.match(userInvoked, topEntry, "setup-release must be listed under User-invoked");
  assert.match(
    disclosure,
    /\[setup-release\]\(\.\/skills\/engineering\/setup-release\/SKILL\.md\)/,
    "the Fork-local disclosure must link to setup-release",
  );
});
