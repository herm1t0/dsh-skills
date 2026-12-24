import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { REQUIRED_RUNBOOK_SECTIONS } from "./helpers/release.mjs";
import {
  readFrontmatter,
  readSkill,
  readSkillRaw,
  repoRoot,
} from "./helpers/skills.mjs";

test("release is user-invoked, prompt-driven, and adds no helper scripts", () => {
  const raw = readSkillRaw("release");
  const frontmatter = readFrontmatter(raw);
  const skill = readSkill("release");

  assert.equal(frontmatter.name, "release");
  assert.equal(
    frontmatter["disable-model-invocation"],
    true,
    "release must stay user-invoked",
  );
  assert.equal(
    frontmatter["user-invocable"],
    undefined,
    "release must stay user-invocable",
  );
  assert.match(skill, /^# Release\b/m);
  assert.match(skill, /prompt-driven/i);
  assert.match(skill, /adds no helper scripts/i);
  assert.match(skill, /only when the maintainer invokes `\/release`/i);
});

test("release hard-requires the Versioning policy and versioning pointer before changing anything", () => {
  const skill = readSkill("release");

  assert.match(skill, /docs\/agents\/versioning\.md/);
  assert.match(skill, /complete `## Default`/i);
  assert.match(
    skill,
    /Versioning scheme, Version source, Tag format, Pre-release convention, and Starting Version/i,
  );
  assert.match(skill, /CalVer date timezone when the scheme is CalVer/i);
  assert.match(skill, /explicit scheme-switch fields when a switch is recorded/i);
  assert.match(skill, /top-level `## Versioning` section/i);
  assert.match(skill, /points to `docs\/agents\/versioning\.md`/i);
  assert.match(skill, /sits inside `## Agent skills`/i);
  assert.match(skill, /Stop without changing any file, commit, tag, or Release/i);
  assert.match(skill, /tell the user to run `\/setup-versioning`/i);
  assert.match(skill, /Do not create setup files, edit the policy or runbook/i);
  assert.match(skill, /do not run Preflight, Prepare, Publish, or Verify commands/i);
});

test("release hard-requires the complete Release runbook and releases pointer before changing anything", () => {
  const skill = readSkill("release");

  assert.match(skill, /docs\/agents\/releasing\.md/);
  for (const section of REQUIRED_RUNBOOK_SECTIONS) {
    assert.ok(
      skill.includes(section),
      `release must validate the runbook section ${section}`,
    );
  }
  assert.match(
    skill,
    /placeholder or missing repository-specific content in a required section/i,
  );
  assert.match(
    skill,
    /one Versioned artifact, the target branch, the release channel, the manual trigger, and a release-notes source of `host-generated`, `maintainer-provided`, or `agent-drafted`/i,
  );
  assert.match(skill, /top-level `## Releases` section/i);
  assert.match(skill, /points to `docs\/agents\/releasing\.md`/i);
  assert.match(skill, /sits inside `## Agent skills`/i);
  assert.match(skill, /tell the user to run `\/setup-release`/i);
  assert.match(
    skill,
    /removes the Publish gate or weakens any global invariant/i,
  );
  assert.match(skill, /Stop without changing any file, commit, tag, or Release/i);
});

test("release stops for multiple Versioned artifacts and any Pre-release", () => {
  const skill = readSkill("release");

  assert.match(skill, /one Versioned artifact and Final releases only/i);
  assert.match(skill, /more than one Versioned artifact/i);
  assert.match(skill, /do not guess which one to release/i);
  assert.match(
    skill,
    /user requests a Pre-release, the runbook Version selection produces a Pre-release, or the candidate Version carries a Pre-release suffix/i,
  );
  assert.match(skill, /do not turn a Pre-release request into a Final release/i);
});

test("release selects the next Version from the policy and runbook and rejects invalid Versions", () => {
  const skill = readSkill("release");

  assert.match(
    skill,
    /Resolve the effective Versioning policy for the single Versioned artifact from `## Default` plus any `## Exceptions` rows that apply to it/i,
  );
  assert.match(
    skill,
    /effective Versioning scheme, Version source, Tag format, Starting Version, CalVer date timezone, and explicit scheme-switch fields/i,
  );
  assert.match(skill, /runbook's `## Version selection` rule/i);
  assert.match(
    skill,
    /current Version is the last Version under the previous scheme[\s\S]{0,160}`First Version under new scheme`/i,
  );
  assert.match(skill, /determined by the release date/i);
  assert.match(skill, /recorded `Starting Version`/i);
  assert.match(skill, /compute the date in the recorded CalVer date timezone/i);
  assert.match(skill, /Sequential Versioning, increment the latest Version by one/i);
  assert.match(
    skill,
    /SemVer and ZeroVer[\s\S]{0,220}runbook does not define an increment rule, ask the human to choose the increment/i,
  );
  assert.match(skill, /MAJOR, MINOR, or PATCH for SemVer/i);
  assert.match(skill, /MINOR or PATCH for ZeroVer/i);
  assert.match(skill, /Never choose the increment silently/i);
  assert.match(skill, /Reject a proposed Version/i);
  assert.match(skill, /policy does not allow/i);
  assert.match(
    skill,
    /not newer than the latest published Release or existing tag/i,
  );
  assert.match(skill, /already exists as a local or remote tag, or as a Release/i);
});

test("release runs Preflight and every global check before any change", () => {
  const skill = readSkill("release");

  assert.match(
    skill,
    /Before any change, run the runbook's `## Preflight` commands and these global checks/i,
  );
  for (const check of [
    /The working tree is clean/i,
    /current branch is the runbook's target branch/i,
    /Version source matches the policy/i,
    /source named by the effective policy exists and records the current Version/i,
    /A recorded last Version under the previous scheme is valid while its scheme switch is pending/i,
    /proposed Version is allowed by the effective policy and the runbook's Version selection rule/i,
    /newer than the latest published Release and every existing tag/i,
    /No local or remote tag and no Release already exists for the proposed Version or tag/i,
    /No partial state from an earlier run/i,
    /unpublished Release preparation left behind/i,
  ]) {
    assert.match(skill, check);
  }
  assert.match(
    skill,
    /If any global check or Preflight command fails, stop before changing any file, commit, tag, or Release/i,
  );
  assert.match(
    skill,
    /Report the failing check or command and leave the repository unchanged/i,
  );
});

test("release prepares locally and presents one explicit Publish gate", () => {
  const skill = readSkill("release");

  assert.match(skill, /execute the runbook's `## Prepare` section/i);
  assert.match(
    skill,
    /updates the Version in the recorded Version source, syncs the lockfile when applicable, commits the Version bump locally, runs the configured checks, and builds the plan and diff/i,
  );
  assert.match(skill, /Make no push, tag, or Release in Prepare/i);
  assert.match(skill, /create no remote change/i);
  assert.match(
    skill,
    /Present one Publish gate after Prepare completes and before any push, tag, or publication/i,
  );
  for (const field of [
    "Version",
    "Tag",
    "Target commit",
    "Target branch",
    "Channel",
    "Changed files",
    "Commands",
    "Release-notes source",
    "Release notes",
    "Stricter repository gates",
  ]) {
    assert.ok(
      skill.includes(`- **${field}:**`),
      `release must show the Publish gate field ${field}`,
    );
  }
  assert.match(skill, /Wait for explicit confirmation/i);
  assert.match(skill, /Anything other than explicit confirmation is not approval/i);
  assert.match(skill, /human can override the proposed Version at the gate/i);
  assert.match(
    skill,
    /Validate the override against the policy, the latest Release and tags, existing tags and Releases, and the runbook rule/i,
  );
  assert.match(
    skill,
    /If the plan changes before confirmation[\s\S]{0,320}stop and re-prepare/i,
  );
  assert.match(skill, /Never publish under stale approval/i);
});

test("release uses the recorded release-notes source and never invents notes silently", () => {
  const skill = readSkill("release");

  for (const source of ["host-generated", "maintainer-provided", "agent-drafted"]) {
    assert.ok(
      skill.includes(source),
      `release must support the release-notes source ${source}`,
    );
  }
  assert.match(skill, /host-generated[\s\S]{0,100}host's generation command/i);
  assert.match(skill, /maintainer-provided[\s\S]{0,100}maintainer's supplied text/i);
  assert.match(
    skill,
    /agent-drafted[\s\S]{0,140}complete reviewable draft at the Publish gate for editing and approval/i,
  );
  assert.match(skill, /Never invent release notes silently/i);
  assert.match(
    skill,
    /If the source is missing or not one of these values, stop and point the user to `\/setup-release`/i,
  );
});

test("release publishes and verifies only after confirmation and stops at the first failure", () => {
  const skill = readSkill("release");

  assert.match(
    skill,
    /After explicit confirmation only, execute the runbook's `## Publish` section, then `## Verify`, in order and without further prompts/i,
  );
  assert.match(
    skill,
    /Stop at the first failed step and report the exact partial state/i,
  );
  assert.match(skill, /Do not continue to a later step/i);
  assert.match(
    skill,
    /A later `\/release` detects the partial state and stops with a fix-forward instruction/i,
  );
  assert.match(skill, /Fix forward with a new Version/i);
});

test("release states the global invariants the runbook cannot weaken", () => {
  const skill = readSkill("release");
  const start = skill.indexOf("## Global invariants");
  const end = skill.indexOf("## Process");
  assert.ok(start !== -1 && end > start, "release must have a Global invariants section");
  const invariants = skill.slice(start, end);

  assert.match(invariants, /Releases are started manually by the maintainer/i);
  assert.match(invariants, /No automatic path starts one/i);
  assert.match(invariants, /No push, tag, or publication happens before one explicit Publish gate/i);
  assert.match(invariants, /no remote change before the maintainer confirms/i);
  assert.match(invariants, /Never retry, resume, or roll back/i);
  assert.match(invariants, /Never invent release notes silently/i);
  assert.match(invariants, /Published tags and Releases are never moved or deleted/i);
  assert.match(invariants, /never rewritten/i);
  assert.match(
    invariants,
    /runbook may add stricter repository gates, but it cannot remove the Publish gate or weaken any invariant/i,
  );
  assert.match(invariants, /Treat a conflicting runbook as incomplete and stop/i);
});

test("release is listed in the README, the engineering catalog, and the Fork-local disclosure", () => {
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
    /^- \*\*\[release\]\(\.\/skills\/engineering\/release\/SKILL\.md\)\*\*: .+$/m;
  const bucketEntry = /^- \*\*\[release\]\(\.\/release\/SKILL\.md\)\*\*: .+$/m;

  assert.match(readme, topEntry);
  assert.match(engineering, bucketEntry);
  const userInvoked = readme.slice(readme.indexOf("## User-invoked"), readme.indexOf("## Model-invoked"));
  assert.match(userInvoked, topEntry, "release must be listed under User-invoked");
  assert.match(
    disclosure,
    /\[release\]\(\.\/skills\/engineering\/release\/SKILL\.md\)/,
    "the Fork-local disclosure must link to release",
  );
});
