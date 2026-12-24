import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REQUIRED_RUNBOOK_HEADINGS } from "./helpers/release.mjs";
import { repoRoot } from "./helpers/skills.mjs";
import { markdownSection, nonFencedLines } from "../scripts/repository-check/markdown.mjs";

function readRunbook() {
  return readFileSync(join(repoRoot, "docs", "agents", "releasing.md"), "utf8");
}

test("repository Release runbook uses the required template and records the Release plan", () => {
  const runbook = readRunbook();
  const headings = nonFencedLines(runbook)
    .map((line) => line.match(/^##\s+(.+?)\s*$/)?.[1])
    .filter((heading) => heading !== undefined);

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
  assert.match(plan, /\*\*Release channel:\*\*[\s\S]{0,120}GitHub Releases/i);
  assert.match(
    plan,
    /\*\*Manual trigger:\*\*[\s\S]{0,180}maintainer[\s\S]{0,180}no merge, CI, schedule, or other automatic path starts it/i,
  );
  assert.match(plan, /\*\*Release-notes source:\*\*\s*`host-generated`/i);
});

test("repository Release runbook preserves the GitHub Releases, CalVer, and no-rewrite rules", () => {
  const runbook = readRunbook();

  assert.match(runbook, /GitHub Releases only/i);
  assert.match(
    runbook,
    /no GitHub Actions, changeset tooling, release helper, npm publication, or custom Release assets/i,
  );
  assert.match(runbook, /CalVer[\s\S]{0,120}UTC[\s\S]{0,80}`YYYY\.M\.D`/i);
  assert.match(runbook, /tag format `v<version>`/i);
  assert.match(runbook, /at most one Final release/i);
  assert.match(runbook, /Never publish a Pre-release/i);
  assert.match(runbook, /do not pass `--prerelease`, do not pass `--draft`/i);
  assert.match(runbook, /Publish to npm or create an npm package placeholder/i);
  assert.match(runbook, /Publish a backport or an older Version after a newer Release/i);
  assert.match(runbook, /Move, delete, or rewrite an existing tag or Release/i);
  assert.match(
    runbook,
    /Add GitHub Actions, changesets, a changelog, or a release helper/i,
  );
  assert.match(runbook, /including `v1\.3\.2`/i);
  assert.match(
    runbook,
    /Release automatically from a merge, CI, schedule, or other automatic path/i,
  );
  assert.match(runbook, /dsh-update-checker/i);
});

test("repository instructions point to the Versioning policy and Release runbook at the top level", () => {
  const agents = readFileSync(join(repoRoot, "AGENTS.md"), "utf8");
  const versioning = markdownSection(agents, 2, (heading) => heading === "Versioning");
  const releases = markdownSection(agents, 2, (heading) => heading === "Releases");

  assert.ok(versioning, "AGENTS.md must have a top-level ## Versioning section");
  assert.match(versioning, /docs\/agents\/versioning\.md/);
  assert.ok(releases, "AGENTS.md must have a top-level ## Releases section");
  assert.match(releases, /docs\/agents\/releasing\.md/);
  assert.match(releases, /GitHub Releases only/i);
  assert.match(releases, /Publish gate/i);
  assert.ok(
    agents.indexOf("\n## Releases\n") < agents.indexOf("\n## Agent skills\n"),
    "the Releases pointer must stay outside the Agent skills block",
  );
});
