import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { readFrontmatter, readSkill, readSkillRaw, repoRoot } from "./helpers/skills.mjs";

function assertPolicyFields(skill, fields) {
  for (const field of fields) {
    assert.match(
      skill,
      new RegExp(`\\*\\*${field}:\\*\\*`),
      `setup-versioning must define the ${field} policy field`,
    );
  }
}

test("codebase-design is a reference, not an autonomous driver", () => {
  const design = readSkill("codebase-design");
  const designItTwice = readFileSync(
    join(repoRoot, "skills", "engineering", "codebase-design", "DESIGN-IT-TWICE.md"),
    "utf8",
  );

  assert.match(design, /reference\*{0,2}, not a process or an autonomous driver/i);
  assert.match(design, /Answer the vocabulary or design question[^.]*\.\s*Then stop/i);
  assert.match(design, /Do not survey the codebase or refactor autonomously/i);
  assert.match(design, /Do not fan out[\s\S]{0,80}unless the user chooses one/i);
  assert.match(designItTwice, /only when the user has chosen[\s\S]{0,120}candidate/i);
});

test("domain-modeling starts with one glossary and splits only on real bounded contexts", () => {
  const guidance =
    readSkill("domain-modeling") +
    readFileSync(
      join(repoRoot, "skills", "engineering", "domain-modeling", "GLOSSARY-FORMAT.md"),
      "utf8",
    );

  assert.match(guidance, /Start with one `GLOSSARY\.md`/i);
  assert.match(
    guidance,
    /only when the same word has valid,? distinct meanings in different bounded contexts/i,
  );
  assert.match(guidance, /Count (?:bounded )?contexts, not packages/i);
  assert.match(guidance, /remove implementation detail[\s\S]{0,120}before[\s\S]{0,80}split/i);
  assert.match(guidance, /does not search the issue tracker/i);
});

test("grill-with-docs confirms both dependencies and carries the interview into a spec", () => {
  const interview = readSkill("grill-with-docs");

  assert.match(interview, /confirm that both `grilling` and `domain-modeling` actually loaded/i);
  assert.match(interview, /stay in the same (?:context|conversation)/i);
  assert.match(interview, /tell the user to run `\/to-spec`[\s\S]{0,80}even when the change fits one session/i);
  assert.doesNotMatch(interview, /\/implement/);
  assert.match(interview, /not a complete decision record/i);
  assert.match(interview, /re-read (?:a |the )?generated spec against (?:the|your) (?:interview )?answers/i);
});

test("implement-spec derives the frontier from merged tickets and bounds review follow-up", () => {
  const spec = readSkill("implement-spec");

  assert.match(spec, /blocked-by count is not the frontier/i);
  assert.match(spec, /frontier[\s\S]{0,220}actually merged into the integration branch/i);
  assert.match(spec, /one broad (?:code-review|review)/i);
  assert.match(spec, /every finding to one (?:fresh )?\*{0,2}implementer subagent/i);
  assert.match(spec, /focused verification/i);
  assert.match(spec, /required seams/i);
  assert.match(spec, /spec and every ticket must name the required seams/i);
  assert.match(spec, /add it to the spec or ticket before dispatching/i);
  assert.match(spec, /shared-file collisions and name conflicts/i);
  assert.match(spec, /gitignored fixtures[\s\S]{0,180}(?:main checkout|silently skip)/i);
});

test("implement forbids concurrent sessions in one checkout and reports honestly", () => {
  const skill = readSkill("implement");

  assert.match(skill, /Never run two implement sessions concurrently in one checkout/i);
  assert.match(skill, /share one working directory, one index, and one HEAD/i);
  assert.match(skill, /stashes are shared across worktrees/i);
  assert.match(
    skill,
    /Never claim or close a ticket or tick an acceptance criterion unless it is actually done/i,
  );
  assert.match(skill, /report exactly what remains/i);
  assert.match(skill, /Agree the seams with the user before writing any tests/i);
  assert.match(skill, /one fresh context window/i);
  assert.match(skill, /split it before starting/i);
  assert.match(skill, /For parallel tickets, tell the user to run `\/implement-spec`/i);
});

test("improve-codebase-architecture defines report strengths and bounded follow-through", () => {
  const skill = readSkill("improve-codebase-architecture");
  const report = readFileSync(
    join(repoRoot, "skills", "engineering", "improve-codebase-architecture", "HTML-REPORT.md"),
    "utf8",
  );
  const guidance = `${skill}\n${report}`;

  assert.match(report, /`Strong`[^\n]*passes the deletion test with real friction/i);
  assert.match(report, /`Worth exploring`[^\n]*depends on (?:the )?direction/i);
  assert.match(report, /`Speculative`[^\n]*completeness only/i);
  assert.match(report, /every candidate is `Speculative`[^\n]*found nothing/i);
  assert.match(skill, /Report-first path/i);
  assert.match(skill, /One candidate per session/i);
  assert.match(
    skill,
    /If every candidate is `Speculative`[\s\S]{0,120}omit the Top recommendation/i,
  );
  assert.match(skill, /Tell the user to run `\/to-spec`/i);
  assert.match(guidance, /Offline fallback[\s\S]{0,240}inline CSS[\s\S]{0,160}inline SVG/i);
});

test("pr grounds Merge Danger and settles the PR template precedence rule", () => {
  const pr = readSkill("pr");

  assert.match(pr, /originating ticket or spec/i);
  assert.match(pr, /repository's own irreversible-change rules/i);
  assert.match(pr, /reverting a commit cannot un-send emails/i);
  assert.match(
    pr,
    /repository's pull request template is the single source of truth for the outer structure/i,
  );
  assert.match(
    pr,
    /If there is no repository template, the template below is the single source of truth/i,
  );
  assert.match(pr, /pull request template/i);
});

test("prototype rejects whole-app demos and names its throwaway branch", () => {
  const prototype = readSkill("prototype");

  assert.match(prototype, /Reject or split whole-app demos, sales demos, and product previews/i);
  assert.match(prototype, /do not answer one narrow question/i);
  assert.match(prototype, /prototype\/<name>/);
});

test("research keeps delegated work one level deep and stops at the question", () => {
  const research = readSkill("research");

  assert.match(research, /does not delegate again/i);
  assert.match(research, /spawn additional agents/i);
  assert.match(
    research,
    /If subagents are unavailable or forbidden[\s\S]{0,140}do the research directly/i,
  );
  assert.match(research, /Stop once (?:that|the narrow) question is answered/i);
});

test("retro stays proposal-only and audits only steering-file no-ops", () => {
  const retro = readSkill("retro");

  assert.match(retro, /Proposal-only/i);
  assert.match(retro, /until the user selects a candidate/i);
  assert.match(retro, /cite a specific moment in the session/i);
  assert.match(retro, /Discard any candidate you cannot trace to a specific moment/i);
  assert.match(retro, /steering-file no-ops/i);
  assert.match(retro, /does not audit existing lint rules, hooks, or CI/i);
  assert.doesNotMatch(retro, /is itself a finding/i);
  assert.match(retro, /missing \*\*guardrail\*\*[\s\S]{0,180}specific mistake/i);
});

test("setup-matt-pocock-skills provisions wayfinder labels and describes reruns honestly", () => {
  const setup = readSkill("setup-matt-pocock-skills");

  for (const label of [
    "wayfinder:map",
    "wayfinder:research",
    "wayfinder:prototype",
    "wayfinder:grilling",
    "wayfinder:task",
  ]) {
    assert.ok(setup.includes(label), `setup must handle ${label}`);
  }
  assert.match(setup, /create each of[\s\S]{0,200}that the tracker lacks/i);
  assert.match(setup, /refresh[\s\S]{0,120}seed templates/i);
  assert.match(setup, /switch issue trackers/i);
  assert.match(setup, /restart from scratch/i);
});

test("setup-versioning is user-invoked and records the policy without touching release state", () => {
  const raw = readSkillRaw("setup-versioning");
  const frontmatter = readFrontmatter(raw);
  const skill = readSkill("setup-versioning");

  assert.equal(frontmatter.name, "setup-versioning");
  assert.equal(
    frontmatter["disable-model-invocation"],
    true,
    "setup-versioning must stay user-invoked",
  );
  assert.equal(
    frontmatter["user-invocable"],
    undefined,
    "setup-versioning must stay user-invocable",
  );
  assert.match(skill, /prompt-driven/i);
  assert.match(skill, /adds no helper scripts/i);
  assert.match(skill, /does not change Versions, manifests, tags, or release automation/i);
  assert.match(skill, /works standalone/i);
  assert.match(skill, /does not require `\/setup-matt-pocock-skills`/i);
  assert.match(skill, /creates? the agent docs directory and instruction file/i);
  assert.match(skill, /docs\/agents\/versioning\.md/);
});

test("setup-versioning defines all four schemes, tags, starting Versions, and Pre-release rules", () => {
  const skill = readSkill("setup-versioning");

  for (const scheme of ["SemVer", "CalVer", "Sequential Versioning", "ZeroVer"]) {
    assert.ok(skill.includes(scheme), `setup-versioning must define ${scheme}`);
  }

  assert.match(skill, /SemVer[\s\S]{0,120}MAJOR\.MINOR\.PATCH[\s\S]{0,200}MAJOR for breaking changes, MINOR for backwards-compatible features, PATCH for backwards-compatible fixes/i);
  assert.match(skill, /ZeroVer[\s\S]{0,160}major component permanently `0`/i);
  assert.match(skill, /Increment MINOR for breaking changes and new features, and PATCH for fixes/i);
  assert.match(skill, /move to `1\.0\.0` requires an explicit policy revision/i);
  assert.match(skill, /Sequential Versioning[\s\S]{0,80}single integer that increments by one per Release/i);

  assert.match(skill, /CalVer[\s\S]{0,160}`YYYY\.M\.D`[^.]{0,80}no leading zeros/i);
  assert.match(skill, /UTC unless the repository documents another convention/i);
  assert.match(skill, /at most one Final release/i);
  assert.match(skill, /Pre-release Versions[^.]{0,160}share that date before the Final release/i);
  assert.match(skill, /more than one Final release (?:in|per) (?:a )?day[\s\S]{0,160}reject date-only CalVer/i);

  assert.match(skill, /Pre-releases are not used/i);
  assert.match(skill, /`-alpha\.N`, `-beta\.N`, and `-rc\.N`/);
  assert.match(skill, /`YYYY\.M\.D-rc\.N`/);
  assert.match(skill, /Sequential Versioning has no universal Pre-release form/i);
  assert.match(skill, /Build metadata is not added[^.]{0,120}unless the repository already uses it/i);

  assert.match(skill, /default to `v<version>` for all four schemes/i);
  assert.match(skill, /Manifests store the bare Version without `v`/i);
  assert.match(skill, /preserve the existing tag prefix or convention/i);
  assert.match(skill, /Existing tags, Releases, and history are left unchanged/i);

  assert.match(skill, /SemVer starts at `0\.1\.0`, with `1\.0\.0` only by explicit decision/i);
  assert.match(skill, /ZeroVer starts at `0\.1\.0`/i);
  assert.match(skill, /Sequential Versioning starts at `1`/i);
  assert.match(skill, /CalVer starts at the date of the first Release/i);
  assert.match(skill, /Existing Versions are not reset/i);
  assert.match(skill, /preserve an existing Versioning scheme, Version source, and tag convention by default/i);
});

test("setup-versioning recommends from evidence and rejects a silent SemVer default", () => {
  const skill = readSkill("setup-versioning");

  assert.match(skill, /public API or library with a compatibility promise[\s\S]{0,80}SemVer/i);
  assert.match(skill, /date-driven product without an API compatibility promise[\s\S]{0,80}CalVer/i);
  assert.match(skill, /single build number without a public API[\s\S]{0,80}Sequential Versioning/i);
  assert.match(skill, /deliberate permanent major `0`[\s\S]{0,80}ZeroVer/i);
  assert.match(skill, /explicit user preference outranks these heuristics/i);
  assert.match(skill, /Conflicting signals or insufficient facts produce no invented default/i);
  assert.match(skill, /SemVer is never a silent default/i);
  assert.match(skill, /Ecosystem constraints are hard/i);
  assert.match(skill, /exclude any scheme the ecosystem cannot store/i);
  assert.match(skill, /ask the user to choose a valid alternative/i);
});

test("setup-versioning writes the Default policy and an outside-Agent-skills pointer", () => {
  const skill = readSkill("setup-versioning");

  assertPolicyFields(skill, [
    "Versioning scheme",
    "Version source",
    "Tag format",
    "Pre-release convention",
    "Starting Version",
    "CalVer date timezone",
  ]);
  assert.match(skill, /propose the obvious one and mark it as planned/i);
  assert.match(skill, /Do not create or modify the file/i);
  assert.match(skill, /Without a chosen Version source, do not write the policy/i);
  assert.match(skill, /```[\s\S]*## Default[\s\S]*```/);
  assert.match(skill, /Include the `CalVer date timezone` bullet only for CalVer/i);

  assert.match(skill, /top-level `## Versioning` section outside any `## Agent skills` block/i);
  assert.match(skill, /If `AGENTS\.md` exists, edit it/i);
  assert.match(skill, /Else if `CLAUDE\.md` exists, edit it/i);
  assert.match(skill, /If neither exists, create `AGENTS\.md`/i);
  assert.match(skill, /Read that policy before creating or changing a Version/i);
  assert.match(skill, /Use the recorded Versioning scheme; do not assume SemVer/i);
  assert.match(skill, /Do not repeat the scheme, tag format, Pre-release convention, starting Versions/i);
  assert.match(skill, /agent-doc language/i);
  assert.match(skill, /Keep the structural heading `## Versioning` and the path `docs\/agents\/versioning\.md` in English/i);

  assert.match(skill, /show a diff of the proposed changes/i);
  assert.match(skill, /preserve the user's manual edits/i);
  assert.match(skill, /Write only after they confirm/i);
});

test("setup-versioning writes a Default plus an Exceptions table for artifacts that differ", () => {
  const skill = readSkill("setup-versioning");

  assert.match(skill, /## Exceptions/);
  assert.match(skill, /\|\s*Artifact path\s*\|\s*Field\s*\|\s*Override\s*\|/);
  assert.match(skill, /one row per overridden `Default` field/i);
  assert.match(
    skill,
    /exception can override the Versioning scheme, Version source, Tag format, Pre-release convention, Starting Version, CalVer date timezone, or the switch fields/i,
  );
  assert.match(
    skill,
    /Include the `Exceptions` section only when at least one Versioned artifact overrides the Default/i,
  );
});

test("setup-versioning records Exceptions without a full package inventory and lets new artifacts inherit", () => {
  const skill = readSkill("setup-versioning");

  assert.match(skill, /Versioned artifacts without an exception inherit the Default/i);
  assert.match(skill, /New Versioned artifacts inherit the Default unless an exception is added/i);
  assert.match(skill, /do not require a full package inventory/i);
  assert.match(skill, /do not enumerate every package/i);
  assert.match(skill, /Default Version source[^.]{0,120}convention such as the artifact's own manifest/i);
  assert.match(skill, /exception[^.]{0,160}stores its Version elsewhere/i);
});

test("setup-versioning records explicit scheme switches without rewriting history", () => {
  const skill = readSkill("setup-versioning");

  assert.match(skill, /explicit scheme switch/i);
  assert.match(skill, /A scheme switch happens only when the user explicitly chooses another scheme/i);
  assert.match(
    skill,
    /previous Versioning scheme[\s\S]{0,120}last Version issued under it[\s\S]{0,160}first Version under the new scheme/i,
  );
  assert.match(
    skill,
    /For CalVer[\s\S]{0,120}release date determines the first new-scheme Version/i,
  );
  assert.match(
    skill,
    /Old Version numbers keep the scheme they were issued under, and are not converted to the new scheme/i,
  );
  assert.match(skill, /current Version already conforms to the new scheme[\s\S]{0,60}keep it/i);
  assert.match(skill, /Leaving ZeroVer for SemVer[\s\S]{0,80}`1\.0\.0`/i);
  assert.match(skill, /proposed first Version[\s\S]{0,120}existing tags and published Releases/i);
  assert.match(
    skill,
    /already used by a tag or published Release[\s\S]{0,100}reject it and ask the user to choose another value/i,
  );
  assert.match(skill, /confirm or change the proposed first Version/i);

  assertPolicyFields(skill, [
    "Previous Versioning scheme",
    "Last Version under previous scheme",
    "First Version under new scheme",
  ]);
  assert.match(skill, /Include the switch bullets only after an explicit scheme switch/i);
});

test("setup-versioning keeps exception overrides consistent with the exception's scheme", () => {
  const skill = readSkill("setup-versioning");

  assert.match(skill, /exception inherits every field it does not override/i);
  assert.match(
    skill,
    /exception overrides the Versioning scheme[\s\S]{0,200}Starting Version[\s\S]{0,120}Pre-release convention[\s\S]{0,120}CalVer date timezone/i,
  );
});

test("setup-versioning records an exception's scheme switch beside that artifact", () => {
  const skill = readSkill("setup-versioning");

  assert.match(skill, /exception can override the Versioning scheme, Version source, Tag format, Pre-release convention, Starting Version, CalVer date timezone, or the switch fields/i);
  assert.match(
    skill,
    /exception switches an artifact's scheme[\s\S]{0,200}previous scheme[\s\S]{0,200}first new-scheme Version[\s\S]{0,160}`Exceptions` table/i,
  );
});

test("setup-versioning stops without writing when there is no versioning work", () => {
  const skill = readSkill("setup-versioning");

  assert.match(skill, /no Versioned artifacts/i);
  assert.match(skill, /no release plans/i);
  assert.match(skill, /no release plans from repository facts or the current conversation/i);
  assert.match(skill, /A repository with a Versioned artifact but no Version source yet is not a stop case/i);
  assert.match(skill, /Stop without writing a Versioning policy or an instruction-file block/i);
  assert.match(skill, /Do not create `docs\/agents\/versioning\.md` or add a `## Versioning` block on this path/i);
  assert.match(skill, /run `\/setup-versioning` again before the first versioned Release/i);
});

test("tdd defers slow browser and end-to-end seams until the behavior works", () => {
  const tdd = readSkill("tdd");

  assert.match(tdd, /Defer slow browser or end-to-end seams until the behavior works/i);
  assert.match(tdd, /poor red-green loop/i);
});

test("to-spec warns about ready-for-agent on parent specs and names its boundaries", () => {
  const spec = readSkill("to-spec");

  assert.match(spec, /ready-for-agent[^\n]{0,80}unattended agent[^\n]{0,100}whole parent/i);
  assert.match(
    spec,
    /either exclude the parent spec[^\n]{0,80}or remove the `ready-for-agent` label/i,
  );
  assert.match(spec, /record durable architectural choices as ADRs/i);
  assert.match(spec, /does not scan the issue tracker for duplicate/i);
  assert.doesNotMatch(spec, /^- Architectural decisions$/m);
  assert.match(spec, /Non-durable design choices/i);
});

test("to-tickets stops when work fits one context and requires falsifiable criteria", () => {
  const tickets = readSkill("to-tickets");

  assert.match(tickets, /whole change fits one fresh context window[\s\S]{0,120}stop/i);
  assert.match(tickets, /instead of slicing tickets/i);
  assert.match(
    tickets,
    /For every acceptance criterion, name the observation that can prove it false/i,
  );
  assert.match(tickets, /confirm that observation is false at the base commit/i);
  assert.match(tickets, /What can I demo when this lands\?/i);
});

test("wayfinder reserves execution overrides to the human and revisits closed decisions", () => {
  const wayfinder = readSkill("wayfinder");

  assert.match(wayfinder, /Only the human can grant[\s\S]{0,160}\*\*Notes\*\*/i);
  assert.match(wayfinder, /An agent must never add, write, or record that permission in Notes/i);
  assert.doesNotMatch(wayfinder, /If the human grants it, record/i);
  assert.match(wayfinder, /Prefer a bounded destination/i);
  assert.match(wayfinder, /prefer a `prototype` ticket over more planning/i);
  assert.match(wayfinder, /revisit it openly instead of designing around it/i);
});

test("user-invoked commands stay human actions and the router tracks the architecture flow", () => {
  const implement = readSkill("implement");
  const architecture = readSkill("improve-codebase-architecture");
  const router = readSkill("ask-matt");

  assert.doesNotMatch(implement, /For parallel tickets, use `\/implement-spec`/i);
  assert.match(implement, /For parallel tickets, tell the user to run `\/implement-spec`/i);
  assert.doesNotMatch(architecture, /Carry the chosen candidate into `\/to-spec`/i);
  assert.match(architecture, /Tell the user to run `\/to-spec`/i);
  assert.match(router, /report-first path/i);
  assert.match(router, /one candidate per session/i);
  assert.match(router, /improve-codebase-architecture[\s\S]{0,700}\/to-spec/i);
  assert.match(router, /stop the interview[\s\S]{0,120}\/prototype[\s\S]{0,100}return to the question/i);
  assert.match(router, /dedicated teaching workspace[\s\S]{0,80}confirms with you before writing/i);
});
