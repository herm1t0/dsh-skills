import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REQUIRED_RUNBOOK_HEADINGS } from "./helpers/release.mjs";
import { repoRoot } from "./helpers/skills.mjs";
import { markdownSection, nonFencedLines } from "../scripts/repository-check/markdown.mjs";
import {
  RELEASE_DO_NOT_RULES,
  RELEASE_FAILURE_RULES,
  RELEASE_RUNBOOK_COMMANDS,
  RELEASE_VERIFY_PHRASES,
} from "../scripts/repository-check/release.mjs";

function readRepoFile(...parts) {
  return readFileSync(join(repoRoot, ...parts), "utf8").replace(/\r\n/g, "\n");
}

function readRunbook() {
  return readRepoFile("docs", "agents", "releasing.md");
}

function levelTwoHeadings(markdown) {
  return nonFencedLines(markdown)
    .map((line) => line.match(/^##\s+(.+?)\s*$/)?.[1])
    .filter((heading) => heading !== undefined);
}

function readSection(heading) {
  const section = markdownSection(
    readRunbook(),
    2,
    (candidate) => candidate === heading,
    { includeFenced: true },
  );
  assert.ok(section, `the runbook must have the section ## ${heading}`);
  return section;
}

test("repository Release runbook uses the required template and records the two-channel Release plan", () => {
  const runbook = readRunbook();
  const headings = levelTwoHeadings(runbook);

  let cursor = -1;
  for (const heading of REQUIRED_RUNBOOK_HEADINGS) {
    const index = headings.indexOf(heading, cursor + 1);
    assert.notEqual(
      index,
      -1,
      `docs/agents/releasing.md must have the required section ## ${heading} in order`,
    );
    cursor = index;
  }

  const plan = markdownSection(runbook, 2, (heading) => heading === "Release plan");
  assert.ok(plan, "the Release plan section must exist");
  assert.match(
    plan,
    /\*\*Versioned artifact:\*\*[\s\S]{0,160}`@herm1t\/dsh-skills`[\s\S]{0,120}`package\.json`[\s\S]{0,80}`version`/i,
  );
  assert.match(plan, /\*\*Target branch:\*\*\s*`main`/i);
  assert.match(
    plan,
    /\*\*Release channel:\*\*[\s\S]{0,160}npm registry[\s\S]{0,120}GitHub Releases/i,
  );
  assert.match(
    plan,
    /\*\*Manual trigger:\*\*[\s\S]{0,180}maintainer[\s\S]{0,180}no merge, CI, schedule, or other automatic path starts it/i,
  );
  assert.match(plan, /\*\*Release-notes source:\*\*\s*`host-generated`/i);
  assert.doesNotMatch(plan, /GitHub Releases only/i);
});

test("repository Release runbook preserves the two Release channels, Versioning-policy link, and no-rewrite rules", () => {
  const runbook = readRunbook();

  assert.match(runbook, /npm registry and GitHub Releases/i);
  assert.match(
    runbook,
    /no GitHub Actions, changeset tooling, release helper, or custom Release assets/i,
  );
  assert.match(
    runbook,
    /\[ADR 0007\]\(\.\.\/\.\.\/\.agents\/adr\/0007-release-through-npm-and-github-releases\.md\)/,
  );
  assert.match(
    runbook,
    /recorded Versioning policy[\s\S]{0,120}\[the Versioning policy\]\(\.\/versioning\.md\)/i,
  );
  assert.match(
    runbook,
    /Versioning scheme[\s\S]{0,200}CalVer date timezone[\s\S]{0,120}Pre-release convention/i,
  );
  assert.match(runbook, /at most one Final release/i);
  assert.match(runbook, /Never publish a Pre-release/i);
  assert.match(runbook, /do not pass `--prerelease`, do not pass `--draft`/i);
  for (const rule of RELEASE_DO_NOT_RULES) {
    assert.ok(runbook.includes(rule), `the runbook must keep the Do not rule: ${rule}`);
  }
  for (const rule of RELEASE_FAILURE_RULES) {
    assert.ok(runbook.includes(rule), `the runbook must keep the failure rule: ${rule}`);
  }
  assert.doesNotMatch(runbook, /Publish to npm or create an npm package placeholder/i);
  assert.doesNotMatch(runbook, /GitHub Releases only/i);
  assert.doesNotMatch(runbook, /no npm publication/i);
});

test("repository Release runbook preserves the preflight, Version selection, Version bump, commit, tag, npm publish, and Native update Verify steps", () => {
  for (const [heading, commands] of Object.entries(RELEASE_RUNBOOK_COMMANDS)) {
    const section = readSection(heading);
    for (const command of commands) {
      assert.ok(
        section.includes(command),
        `the ## ${heading} section must keep: ${command}`,
      );
    }
  }

  const prepare = readSection("Prepare");
  assert.doesNotMatch(prepare, /git push\b/, "Prepare must not push");
  assert.doesNotMatch(prepare, /npm publish\b/, "Prepare must not publish to npm");
  assert.doesNotMatch(prepare, /gh release create\b/, "Prepare must not publish");

  const preflight = readSection("Preflight");
  assert.match(preflight, /first npm Release/i);

  const publish = readSection("Publish");
  let previous = -1;
  for (const command of RELEASE_RUNBOOK_COMMANDS.Publish) {
    const index = publish.indexOf(command);
    assert.ok(
      index > previous,
      `the ## Publish section must order ${command} after the earlier commands`,
    );
    previous = index;
  }
  assert.match(publish, /missing GitHub Release/i);

  const verify = readSection("Verify");
  for (const phrase of RELEASE_VERIFY_PHRASES) {
    assert.match(verify, new RegExp(phrase, "i"));
  }
});

test("repository instructions point to the Versioning policy and Release runbook at the top level", () => {
  const agents = readRepoFile("AGENTS.md");
  const versioning = markdownSection(agents, 2, (heading) => heading === "Versioning");
  const releases = markdownSection(agents, 2, (heading) => heading === "Releases");

  assert.ok(versioning, "AGENTS.md must have a top-level ## Versioning section");
  assert.match(versioning, /docs\/agents\/versioning\.md/);
  assert.ok(releases, "AGENTS.md must have a top-level ## Releases section");
  assert.match(releases, /docs\/agents\/releasing\.md/);
  assert.match(releases, /npm registry and GitHub Releases/i);
  assert.match(releases, /same Version/i);
  assert.match(releases, /Publish gate/i);
  assert.match(releases, /GitHub Actions/i);
  assert.doesNotMatch(releases, /GitHub Releases only/i);
  assert.doesNotMatch(releases, /no Release is published through npm/i);
  const headings = levelTwoHeadings(agents);
  const releasesIndex = headings.indexOf("Releases");
  const agentSkillsIndex = headings.indexOf("Agent skills");
  assert.notEqual(releasesIndex, -1, "AGENTS.md must have a top-level ## Releases heading");
  assert.notEqual(
    agentSkillsIndex,
    -1,
    "AGENTS.md must have a top-level ## Agent skills heading",
  );
  assert.ok(
    releasesIndex < agentSkillsIndex,
    "the Releases pointer must stay outside the Agent skills block",
  );
});
