import test from "node:test";
import assert from "node:assert/strict";
import { readFrontmatter, readSkill, readSkillRaw } from "./helpers/skills.mjs";

test("prune is user-invoked, text-only, and scoped to the whole repository by default", () => {
  const raw = readSkillRaw("prune");
  const frontmatter = readFrontmatter(raw);
  const skill = readSkill("prune");

  assert.equal(frontmatter.name, "prune");
  assert.equal(
    frontmatter["disable-model-invocation"],
    true,
    "prune must stay user-invoked",
  );
  assert.equal(
    frontmatter["user-invocable"],
    undefined,
    "prune must stay user-invocable",
  );
  assert.match(skill, /^# Prune\b/m);
  assert.match(skill, /instruction-only/i);
  assert.match(skill, /With no arguments, audit the whole repository/i);
  assert.match(
    skill,
    /selectors? (?:are|is) `adr`, `glossary`, `tests`, and `docs`/i,
  );
  assert.match(skill, /alone or combined/i);
  assert.match(skill, /selector narrows the audit and its completion condition/i);
  assert.match(skill, /report (?:names|lists) everything (?:it )?excluded/i);
  assert.match(skill, /Dead code is out of scope/i);
  assert.match(skill, /Keep no state between runs/i);
  assert.match(skill, /Do not narrow the audit (?:to|by) a commit range/i);
  assert.match(skill, /argument outside the selector vocabulary is a question/i);
});

test("prune delegates domain rules and audits GLOSSARY and ADR drift", () => {
  const skill = readSkill("prune");

  assert.match(skill, /docs\/agents\/domain\.md/);
  assert.match(skill, /Missing GLOSSARY or ADR files are skipped, not findings/i);
  assert.match(skill, /load `domain-modeling`/i);
  assert.match(skill, /formats, the ADR threshold, and the ADR replacement rules/i);
  assert.match(skill, /dead terms/i);
  assert.match(skill, /duplicate or overlapping terms/i);
  assert.match(skill, /definitions that disagree with the code/i);
  assert.match(skill, /definitions that carry implementation detail/i);
  assert.match(skill, /contradictions/i);
  assert.match(skill, /partial replacements?/i);
  assert.match(skill, /stale facts/i);
  assert.match(skill, /fail the domain-modeling threshold/i);
  assert.match(skill, /prune-only split/i);
  assert.match(skill, /surviving decision/i);
  assert.match(skill, /domain-modeling replacement rules/i);
  assert.match(skill, /Do not leave a partly superseded banner as an end state/i);

  for (const copiedRule of [
    /avoided names/i,
    /retired approach in `Considered Options`/i,
    /new ADR for the replacement/i,
    /delete the old ADR/i,
  ]) {
    assert.doesNotMatch(
      skill,
      copiedRule,
      "prune must delegate GLOSSARY and ADR rules to domain-modeling instead of restating them",
    );
  }
});

test("prune bounds test removal and documentation findings", () => {
  const skill = readSkill("prune");

  assert.match(skill, /failure it catches can be named/i);
  assert.match(skill, /another test catches that same failure/i);
  assert.match(skill, /failure can no longer occur/i);
  assert.match(skill, /Duplicate coverage/i);
  assert.match(skill, /tautological assertions/i);
  assert.match(skill, /tests for removed behavior/i);
  assert.match(skill, /not automatic deletions/i);

  assert.match(skill, /current hand-maintained Markdown documentation and instructions/i);
  assert.match(
    skill,
    /README files, documentation folders, reference documents, agent instructions, and skill instructions/i,
  );
  assert.match(skill, /generated output/i);
  assert.match(skill, /historical material such as changelogs and release notes/i);
  assert.match(skill, /legal and attribution text/i);
  assert.match(skill, /vendored material/i);
  assert.match(skill, /code comments/i);
  assert.match(skill, /copies can drift without a repository check/i);
  assert.match(skill, /Report broken links/i);
  assert.match(skill, /divergence from the repository/i);
  assert.match(skill, /relative links and document anchors locally/i);
  assert.match(
    skill,
    /external URLs only when a repository check or a successful fetch proves breakage/i,
  );
  assert.match(skill, /record external links as not checked/i);
  assert.match(skill, /historical versus current[\s\S]{0,80}question/i);
});

test("prune records evidence before reporting and settles every verdict", () => {
  const skill = readSkill("prune");

  assert.match(skill, /Do not edit files in this step/i);
  assert.match(skill, /file, evidence, proposed action, and risk/i);
  assert.match(skill, /`delete`, `merge`, or `rewrite`/i);
  assert.match(
    skill,
    /Ask unresolved doubts and classification questions before the final report/i,
  );
  assert.match(skill, /Do not delete, merge, or rewrite anything on a guess/i);
  assert.match(
    skill,
    /every ADR and every GLOSSARY term in scope has a verdict, including keep/i,
  );
  assert.match(
    skill,
    /test and documentation coverage names what was checked and what was not/i,
  );
  assert.match(skill, /Step complete when/i);
});

test("prune gates writes on explicit approval and reports checks honestly", () => {
  const skill = readSkill("prune");

  const collect = skill.indexOf("## 1. Collect findings");
  const report = skill.indexOf("## 2. Report and wait for approval");
  const apply = skill.indexOf("## 3. Apply approved items");
  assert.ok(
    collect !== -1 && report > collect && apply > report,
    "prune must collect findings, report, and only then apply approved items",
  );
  assert.match(skill, /Wait for explicit approval/i);
  assert.match(skill, /Make no file changes before approval/i);
  assert.match(skill, /Apply only the items the human approves/i);
  assert.match(skill, /silence is not approval/i);
  assert.match(skill, /report includes every verdict and the coverage/i);
  assert.match(
    skill,
    /Step complete when the human has named which findings to apply/i,
  );
  assert.match(skill, /Update incoming links and references/i);
  assert.match(skill, /Re-read each target immediately before editing/i);
  assert.match(
    skill,
    /if it changed after the report, stop that item and return it for fresh approval/i,
  );
  assert.match(skill, /no clean-status precondition/i);
  assert.match(
    skill,
    /Never commit, push, open a pull request, or change anything outside the approved items/i,
  );
  assert.match(skill, /run the repository's declared or discoverable check command/i);
  assert.match(skill, /If no runnable check exists, report that none ran/i);
  assert.match(
    skill,
    /If a check fails, show the output and leave the approved changes in place/i,
  );
  assert.match(skill, /do not roll them back/i);
  assert.match(skill, /fix nothing beyond the approved scope/i);
  assert.match(skill, /Step complete when every approved item is applied/i);
});
