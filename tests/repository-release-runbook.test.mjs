import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REQUIRED_RUNBOOK_HEADINGS } from "./helpers/release.mjs";
import { repoRoot } from "./helpers/skills.mjs";
import { markdownSection, nonFencedLines } from "../scripts/repository-check/markdown.mjs";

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
  assert.match(runbook, /Unpublish, republish, or rewrite a published npm Version/i);
  assert.match(runbook, /Publish a Pre-release or leave a draft as the final Release state/i);
  assert.match(runbook, /Publish more than one Final release for the same UTC date/i);
  assert.match(runbook, /Upload custom Release assets/i);
  assert.match(runbook, /Publish a backport or an older Version after a newer Release/i);
  assert.match(runbook, /Move, delete, or rewrite an existing tag or GitHub Release/i);
  assert.match(runbook, /Add GitHub Actions, changesets, a changelog, or a release helper/i);
  assert.match(runbook, /including `v1\.3\.2`/i);
  assert.match(runbook, /Release automatically from a merge, CI, schedule, or other automatic path/i);
  assert.match(
    runbook,
    /Continue after a failed Publish or Verify step by retrying, resuming, or rolling back/i,
  );
  assert.match(runbook, /npm publication[\s\S]{0,240}missing GitHub Release/i);
  assert.match(runbook, /next attempt uses a new Version/i);
  assert.doesNotMatch(runbook, /Publish to npm or create an npm package placeholder/i);
  assert.doesNotMatch(runbook, /GitHub Releases only/i);
  assert.doesNotMatch(runbook, /no npm publication/i);
});

test("repository Release runbook preserves the preflight, Version selection, Version bump, commit, tag, npm publish, and Native update Verify steps", () => {
  const runbook = readRunbook();
  const steps = {
    Preflight: [
      `test "$(git branch --show-current)" = "main"`,
      `test -z "$(git status --porcelain)"`,
      `test "$(git rev-parse HEAD)" = "$(git ls-remote origin refs/heads/main | cut -f1)"`,
      "npm test",
      "gh release list --repo herm1t0/dsh-skills --limit 10",
      "git tag --list 'v*' --sort=-version:refname | head -n 10",
      "npm view @herm1t/dsh-skills versions --json",
      "npm view @herm1t/dsh-skills dist-tags --json",
      "npm whoami",
    ],
    "Version selection": [
      `VERSION="$(node -p "(() => { const d = new Date(); return d.getUTCFullYear() + '.' + (d.getUTCMonth() + 1) + '.' + d.getUTCDate(); })()")"`,
      `TAG="v$VERSION"`,
      `gh release view "$TAG" --repo herm1t0/dsh-skills`,
      `npm view "@herm1t/dsh-skills@$VERSION" version`,
    ],
    Prepare: [
      `npm pkg set version="$VERSION"`,
      "npm install --package-lock-only --ignore-scripts",
      "git diff -- package.json package-lock.json",
      "git add package.json package-lock.json",
      `git commit -m "Release $TAG"`,
      "npm test",
      "npm pack --dry-run",
      "git show --stat --oneline HEAD",
    ],
    Publish: [
      "git push origin main",
      `git tag -a "$TAG" -m "Release $TAG"`,
      `git push origin "$TAG"`,
      "npm publish --access public",
      `gh release create "$TAG" --repo herm1t0/dsh-skills --title "$TAG" --generate-notes`,
    ],
    Verify: [
      `gh release view "$TAG" --repo herm1t0/dsh-skills --json tagName,isDraft,isPrerelease,assets,url`,
      `npm view "@herm1t/dsh-skills@$VERSION" version dist-tags`,
      `dsh plugin --profile <scratch-profile> add "@herm1t/dsh-skills@<previous-version>"`,
      `dsh plugin --profile <scratch-profile> add "@herm1t/dsh-skills@$VERSION"`,
    ],
  };

  for (const [heading, commands] of Object.entries(steps)) {
    const section = markdownSection(
      runbook,
      2,
      (candidate) => candidate === heading,
      { includeFenced: true },
    );
    assert.ok(section, `the runbook must have the section ## ${heading}`);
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
  const order = [
    "git push origin main",
    `git tag -a "$TAG" -m "Release $TAG"`,
    `git push origin "$TAG"`,
    "npm publish --access public",
    "gh release create",
  ];
  let previous = -1;
  for (const command of order) {
    const index = publish.indexOf(command);
    assert.ok(
      index > previous,
      `the ## Publish section must order ${command} after the earlier commands`,
    );
    previous = index;
  }
  assert.match(publish, /missing GitHub Release/i);

  const verify = readSection("Verify");
  assert.match(verify, /Versions section/i);
  assert.match(verify, /apply Update/i);
  assert.match(verify, /previous npm Version/i);
  assert.match(verify, /first npm Release/i);
  assert.match(verify, /registry-installed/i);
  assert.match(verify, /no update is offered/i);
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
