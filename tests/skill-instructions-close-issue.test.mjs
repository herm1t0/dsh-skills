import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  readFrontmatter,
  readProcedure,
  readSkill,
  readSkillRaw,
  repoRoot,
  stripFrontmatter,
} from "./helpers/skills.mjs";

function fencedBlock(procedure, marker) {
  const pattern = /```(?:markdown|md|text)?\r?\n([\s\S]*?)```/g;
  for (const match of procedure.matchAll(pattern)) {
    if (match[1].includes(marker)) return match[1].trim();
  }
  return undefined;
}

test("close-issue is a model-invoked entry point over one canonical closing procedure", () => {
  const raw = readSkillRaw("close-issue");
  const frontmatter = readFrontmatter(raw);
  const pointer = stripFrontmatter(raw);
  const procedure = readProcedure("close-issue");

  assert.equal(frontmatter.name, "close-issue");
  assert.equal(
    frontmatter["disable-model-invocation"],
    undefined,
    "close-issue must stay model-invoked",
  );
  assert.equal(frontmatter["user-invocable"], undefined, "close-issue must stay user-invocable");
  assert.match(frontmatter.description, /explicitly asks to close completed work/i);
  assert.match(frontmatter.description, /\/implement-spec[\s\S]{0,100}no-draft-PR finale/i);
  assert.match(frontmatter.description, /Never auto-close from `\/implement`/i);
  assert.match(frontmatter.description, /work issue or spec/i);
  assert.ok(frontmatter.description.length <= 500, "description must fit the model catalog limit");
  assert.ok(pointer.length < 250, "the skill body must stay a small pointer");
  assert.ok(pointer.includes("../../../references/procedures/close-issue.md"));
  assert.ok(procedure.trim().length > 200, "the shared procedure must hold the real body");
  assert.doesNotMatch(pointer, /^## /m, "the skill body must not duplicate the procedure");

  assert.match(procedure, /^# Close an issue/m);
  assert.match(procedure, /Close only an \*\*Issue\*\* whose work is complete and verified/i);
  assert.match(procedure, /wontfix[\s\S]{0,160}duplicates[\s\S]{0,160}decision tickets[\s\S]{0,160}other closure reasons/i);
  assert.match(procedure, /pull request that auto-closes it on merge/i);
  assert.match(
    procedure,
    /do not tick criteria, post a closing comment, or close the issue before the merge/i,
  );
  assert.match(procedure, /If the issue is already closed, report it and leave it untouched/i);
});

test("close-issue gates landing before marks and requires per-criterion evidence on the closing commit", () => {
  const procedure = readProcedure("close-issue");

  assert.match(procedure, /push the verified commits to main first/i);
  assert.match(procedure, /Never force-push or bypass branch protection/i);
  assert.match(
    procedure,
    /stop before ticking any criterion, posting any comment, or closing anything/i,
  );
  assert.match(
    procedure,
    /Report exactly what landed, what remains, and what blocked it/i,
  );
  assert.match(procedure, /Nothing is marked or closed until the work is on the branch the tracker treats as landed/i);

  assert.match(procedure, /name the exact command or test and give the result/i);
  assert.match(procedure, /"Tests passed" or "all green" is not evidence/i);
  assert.match(
    procedure,
    /name the artifact inspected, such as a file path or a diff, and state what you observed at the named commit/i,
  );
  assert.match(procedure, /CI run or screenshot[\s\S]{0,140}unambiguously tied to the named commit/i);
  assert.match(procedure, /Evidence comes from the closing commit, after the last change to the code/i);
  assert.match(procedure, /repeat that check in the evidence of each criterion it proves/i);
  assert.match(
    procedure,
    /If a criterion cannot be verified or its check fails, leave its box unticked, leave the issue open, and report exactly what remains/i,
  );
  assert.match(procedure, /Do not reword the criterion to fit the evidence/i);
  assert.match(procedure, /If the issue has no acceptance criteria, stop and report/i);

  assert.match(procedure, /Use the issue body as the only place that holds acceptance status/i);
  assert.match(procedure, /The closing comment never repeats checkboxes/i);
  assert.match(procedure, /Tick a criterion only after it is verified on the closing commit/i);
});

test("close-issue fixes the work Issue and spec closing comment skeletons", () => {
  const procedure = readProcedure("close-issue");
  const workIssue = fencedBlock(procedure, "## Acceptance criteria");
  const spec = fencedBlock(procedure, "## Child issues");

  assert.ok(workIssue, "the work Issue closing comment template must be present");
  assert.ok(spec, "the spec closing comment template must be present");
  assert.deepEqual(workIssue.match(/^## .+$/gm), [
    "## Summary",
    "## Acceptance criteria",
    "## Verification",
    "## Commits",
  ]);
  assert.deepEqual(spec.match(/^## .+$/gm), [
    "## Summary",
    "## Child issues",
    "## Final verification",
    "## Commits",
  ]);

  assert.match(workIssue, /^- <criterion verbatim>$/m);
  assert.match(workIssue, /^  - \*\*Evidence:\*\* <observation> -> <result>$/m);
  assert.match(workIssue, /^- `<command>` on `<short sha>`: <result>$/m);
  assert.match(workIssue, /^- Code review: <result>$/m);
  assert.match(workIssue, /^- \[<short sha>\]\(<commit URL>\) <subject>$/m);
  assert.doesNotMatch(workIssue, /^- \[[ x]\]/m, "the comment must not add a second checklist");

  assert.match(spec, /^- #N <title>: <link to its closing comment>$/m);
  assert.match(spec, /^- `<command>` on `<short sha>`: <result>$/m);
  assert.match(spec, /^- Code review: <result>$/m);
  assert.match(spec, /^- \[<short sha>\]\(<commit URL>\) <subject>$/m);

  assert.match(procedure, /The headings, their order, and their markup are fixed/i);
  assert.match(procedure, /Do not add other level-two headings/i);
  assert.match(procedure, /quote every acceptance criterion verbatim, in the issue's order, as a plain bullet/i);
  assert.match(procedure, /It is not a second task list and carries no checkboxes/i);
  assert.match(procedure, /Verify every child issue is closed and that the final integrated verification passes on the final HEAD/i);
  assert.match(procedure, /If any child is open or the final verification fails, leave the spec open/i);
  assert.match(procedure, /Do not invent acceptance criteria for the spec/i);
});

test("close-issue keeps one record, the local convention, and instruction-only enforcement", () => {
  const procedure = readProcedure("close-issue");

  assert.match(procedure, /An issue has exactly one closing comment/i);
  assert.match(procedure, /If a closing comment already exists, update that comment instead of posting a second one/i);
  assert.match(procedure, /Typos and incorrect links are corrected by editing the same closing comment/i);
  assert.match(procedure, /New information discovered after closure is a follow-up comment/i);
  assert.match(procedure, /Removing a previously made claim must be visible as a correction/i);
  assert.match(procedure, /never silently edit a false or unsupported claim out of the record/i);

  assert.match(procedure, /On local markdown,[\s\S]{0,160}append the closing comment under `## Comments`, and set `Status: closed`/i);
  assert.match(
    procedure,
    /If that tracker cannot keep a closing comment and an explicit closed state, say the standard cannot be applied and do not imitate it/i,
  );

  assert.match(procedure, /## Self-check before posting/i);
  assert.match(procedure, /Do not post or close until every applicable check passes/i);
  assert.match(
    procedure,
    /every verified criterion is ticked in the issue body, and no unverified criterion is ticked/i,
  );
  assert.match(procedure, /The comment exists before the issue is closed/i);
  assert.match(
    procedure,
    /Do not add a separate validator, runtime script, bot, or CI check that parses closing comments/i,
  );
});

test("implement and implement-spec route explicit closure through close-issue without auto-closing", () => {
  const implement = readSkill("implement");
  const implementSpec = readSkill("implement-spec");

  assert.match(implement, /Closing the issue is a separate explicit step/i);
  assert.match(implement, /`skill` tool with "close-issue"/);
  assert.match(
    implement,
    /Do not push, tick acceptance criteria, post a closing comment, or close the issue on your own/i,
  );
  assert.match(implementSpec, /`skill` tool with "close-issue"/);
  assert.match(implementSpec, /for each child issue, then once for the spec/i);
  assert.match(implementSpec, /Do not tick acceptance criteria or post closing comments for a PR/i);
  assert.match(implementSpec, /its body and closing references own that path/i);
  assert.doesNotMatch(
    implementSpec,
    /resolve each ticket the way the issue tracker closes work/i,
    "implement-spec must not defer to the old undefined closing convention",
  );
});

test("the tracker instructions carry the ticking and closing mechanics", () => {
  const github = readFileSync(join(repoRoot, "docs", "agents", "issue-tracker.md"), "utf8");
  const seeds = join(repoRoot, "skills", "engineering", "setup-matt-pocock-skills");
  const githubSeed = readFileSync(join(seeds, "issue-tracker-github.md"), "utf8");
  const gitlabSeed = readFileSync(join(seeds, "issue-tracker-gitlab.md"), "utf8");
  const localSeed = readFileSync(join(seeds, "issue-tracker-local.md"), "utf8");

  for (const [name, text] of [
    ["docs/agents/issue-tracker.md", github],
    ["issue-tracker-github.md", githubSeed],
    ["issue-tracker-gitlab.md", gitlabSeed],
    ["issue-tracker-local.md", localSeed],
  ]) {
    assert.match(text, /close-issue/, `${name} must point completed-work closure at close-issue`);
    assert.match(
      text,
      /\[ \][\s\S]{0,80}\[x\]/,
      `${name} must explain ticking criteria in the issue`,
    );
    assert.match(
      text,
      /never carries a second checklist|not a second checklist/i,
      `${name} must keep the closing comment free of a second checklist`,
    );
  }

  for (const [name, text] of [["issue-tracker.md", github], ["issue-tracker-github.md", githubSeed]]) {
    assert.match(text, /gh issue edit[\s\S]{0,240}\[x\]/i, `${name} must tick by editing the issue`);
    assert.match(
      text,
      /post the explanation with `gh issue comment <number> --body "\.\.\."`, then `gh issue close <number>`/i,
      `${name} must keep comment-before-close mechanics`,
    );
    assert.match(text, /closing comment defined by `close-issue`/i, `${name} must name the canonical comment`);
  }

  assert.match(gitlabSeed, /edit the issue description[\s\S]{0,160}\[x\]/i);
  assert.match(gitlabSeed, /post the one closing explanation first[\s\S]{0,140}then close/i);
  assert.match(gitlabSeed, /closing comment defined by `close-issue`/i);

  assert.match(localSeed, /append the (?:one |single )?closing comment under `## Comments`/i);
  assert.match(localSeed, /set `Status: closed`/i);
});

test("the router and phase guidance name close-issue as the explicit closing step", () => {
  const router = readSkill("ask-matt");
  const boundaries = readFileSync(
    join(repoRoot, "skills", "engineering", "ask-matt", "PHASE-BOUNDARIES.md"),
    "utf8",
  );

  assert.match(router, /model-invoked \*\*`close-issue`\*\* skill runs the closing procedure/i);
  assert.match(router, /Closing is an explicit step/i);
  assert.match(router, /`\/close-issue #N`/);
  assert.match(router, /`\/implement` never runs it on its own/i);
  assert.match(router, /`\/implement-spec` reaches its no-draft-PR finale/i);
  assert.match(router, /It lands the verified work as the tracker instructions allow/i);
  assert.match(boundaries, /closing is not part of it/i);
  assert.match(boundaries, /model-invoked `close-issue` skill/i);
  assert.match(boundaries, /`\/implement-spec` calls it at its finale/i);
  assert.match(
    boundaries,
    /lands the verified work as the tracker instructions allow before it ticks criteria/i,
  );
  assert.match(boundaries, /Treat closing as its own phase at the boundary/i);
});
