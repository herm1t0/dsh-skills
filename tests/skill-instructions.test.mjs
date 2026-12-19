import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { PROMOTED_BUCKETS } from "./helpers/catalog.mjs";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const promotedBuckets = Object.keys(PROMOTED_BUCKETS);

function skillDirectories() {
  return promotedBuckets.flatMap((bucket) => {
    const root = join(repoRoot, "skills", bucket);
    return readdirSync(root, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => join(root, entry.name));
  });
}

function markdownFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

function skillPath(name) {
  const bucket = promotedBuckets.find((candidate) => PROMOTED_BUCKETS[candidate].includes(name));
  if (bucket === undefined) throw new Error(`missing promoted skill ${name}`);
  return join(repoRoot, "skills", bucket, name, "SKILL.md");
}

function readSkill(name) {
  return readFileSync(skillPath(name), "utf8");
}

test("promoted instructions contain none of the known stale DSH wording", () => {
  for (const directory of skillDirectories()) {
    for (const path of markdownFiles(directory)) {
      const content = readFileSync(path, "utf8");
      const where = relative(repoRoot, path);
      assert.doesNotMatch(content, /Skill tool/, `${where} still names the old capitalized Skill tool`);
      assert.doesNotMatch(content, /\/clear\b/, `${where} still recommends /clear`);
      assert.doesNotMatch(content, /\bforeground\b/i, `${where} still assumes foreground subagents`);
      assert.doesNotMatch(content, /\bsubagent_fork\b/, `${where} still uses subagent_fork`);
      assert.doesNotMatch(content, /argument-hint/i, `${where} still relies on ignored argument-hint metadata`);
    }
  }
});

test("ask-matt routes from public descriptions and uses DSH phase guidance", () => {
  const router = readSkill("ask-matt");
  const boundaries = readFileSync(join(repoRoot, "skills", "engineering", "ask-matt", "PHASE-BOUNDARIES.md"), "utf8");

  assert.match(router, /Route from the skill names and concise descriptions/i);
  assert.match(router, /user-invoked/i);
  assert.match(router, /DSH hides|hidden from the model/i);
  assert.doesNotMatch(router, /read (that|the) skill's SKILL\.md/i);
  assert.doesNotMatch(boundaries, /Pass it an instruction/i);
  assert.doesNotMatch(boundaries, /seed a fresh session/i);
  assert.match(router, /compacts (the|this) current session|compacts (the|this) session/i);
  assert.match(boundaries, /current session/i);
  assert.match(boundaries, /takes no arguments/i);
});

test("skills invoke model-invocable dependencies through the lowercase skill tool", () => {
  const callers = [
    "grill-me",
    "grill-with-docs",
    "handoff",
    "implement",
    "implement-spec",
    "improve-codebase-architecture",
    "retro",
    "tdd",
    "triage",
    "wayfinder",
  ];
  for (const name of callers) {
    const content = readSkill(name);
    assert.match(content, /`skill` tool/, `${name} must call the lowercase skill tool`);
  }
});

test("delegation and setup guidance describe current DSH behavior", () => {
  const review = readSkill("code-review");
  assert.match(review, /Issue both (?:subagent|sub-agent) calls together/i);
  assert.match(review, /asynchronous|asynchronously/i);
  assert.match(review, /completion notices/i);

  const setup = readSkill("setup-matt-pocock-skills");
  assert.match(setup, /If `AGENTS\.md` exists, edit it/);
  assert.match(setup, /If neither exists, create `AGENTS\.md`/);
  assert.doesNotMatch(setup, /If `CLAUDE\.md` exists, edit it\./);
  assert.doesNotMatch(setup, /available skills/i);
  assert.match(setup, /user-invoked/i);
  assert.match(setup, /model-facing skill catalog/i);

  const retro = readSkill("retro");
  assert.match(retro, /`AGENTS\.md`/);
  assert.doesNotMatch(retro, /CLAUDE\.md/);
});

test("writing-for-agents teaches DSH invocation controls and metadata handling", () => {
  const guidance =
    readSkill("writing-for-agents") +
    readFileSync(
      join(repoRoot, "skills", "productivity", "writing-for-agents", "SKILL-MECHANICS.md"),
      "utf8",
    );

  assert.match(guidance, /independent[^.\n]*controls/i);
  assert.match(guidance, /disable-model-invocation/);
  assert.match(guidance, /user-invocable/);
  assert.match(guidance, /500-character model-catalog description limit/i);
  assert.match(guidance, /whenToUse/);
  assert.match(guidance, /whenToUse[\s\S]{0,180}omitted[\s\S]{0,180}loaded skill wrapper/i);
  assert.match(guidance, /Unknown frontmatter fields are ignored/i);
  assert.match(guidance, /provider metadata, not model-rendered content/i);
  assert.doesNotMatch(guidance, /Two choices/);
  assert.doesNotMatch(guidance, /CLAUDE\.md/);
});

test("handoff and teach keep argument guidance in their instruction bodies", () => {
  const handoff = readSkill("handoff");
  const teach = readSkill("teach");

  assert.match(handoff, /If the user passed arguments/i);
  assert.match(teach, /If they passed a topic as an argument/i);
});

test("code-review bounds reviewer delegation and requires verification before action", () => {
  const review = readSkill("code-review");

  assert.match(review, /Do not invoke `code-review` or spawn additional agents/i);
  assert.match(review, /treat every (?:subagent )?finding as a hypothesis/i);
  assert.match(review, /read the cited hunk or spec line/i);
  assert.match(review, /one review pass is the unit of work/i);
  assert.match(review, /do not rerun the review until it comes back clean/i);
});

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
  assert.match(interview, /\/to-spec[\s\S]{0,120}\/implement/);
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

test("grilling stops for prototypes, follows the user's cadence, and lets answers reopen branches", () => {
  const grilling = readSkill("grilling");

  assert.match(grilling, /how something should look or feel/i);
  assert.match(grilling, /stop grilling[\s\S]{0,100}prototype/i);
  assert.match(grilling, /one question at a time[\s\S]{0,120}wait for the (?:user's )?answer/i);
  assert.match(grilling, /later answer invalidates an earlier decision[\s\S]{0,100}reopen that branch/i);
  assert.match(grilling, /no fixed question or round (?:cap|limit)/i);
  assert.match(grilling, /asks to wrap up[\s\S]{0,100}stop asking/i);
  assert.doesNotMatch(grilling, /recommendation sometimes argues against/i);
});

test("handoff returns a volatile path with a safe, honestly labelled handover", () => {
  const handoff = readSkill("handoff");

  assert.match(handoff, /Return the actual file path/i);
  assert.match(handoff, /Treat temporary locations as volatile/i);
  assert.match(
    handoff,
    /delayed or consumed in a different session[\s\S]{0,160}(?:warn the user|copy it)/i,
  );
  assert.match(handoff, /Label any assumption you did not verify as unverified/i);
  assert.match(
    handoff,
    /Tell the next agent to read the file at the path instead of interpolating the summary into a shell command/i,
  );
});

test("teach confirms a dedicated workspace and handles setup, quizzes, and review", () => {
  const teach = readSkill("teach");

  assert.match(
    teach,
    /Before writing any files, confirm[\s\S]{0,100}dedicated (?:teaching )?workspace/i,
  );
  assert.match(teach, /new workspace[\s\S]{0,140}prior knowledge[\s\S]{0,80}gaps/i);
  assert.match(teach, /shuffle the answer options at render time/i);
  assert.match(teach, /no scheduler and no automatic exit/i);
  assert.match(teach, /asks to review, drill, or practice[\s\S]{0,80}switch to that mode/i);
});

test("wait-what still re-pitches when no glossary exists", () => {
  const waitWhat = readSkill("wait-what");

  assert.match(waitWhat, /no `GLOSSARY\.md`[\s\S]{0,100}still re-pitch/i);
  assert.match(waitWhat, /skip only the domain-vocabulary requirement/i);
});

test("writing-for-agents turns one successful run into a task-class skill", () => {
  const guidance = readSkill("writing-for-agents");

  assert.match(
    guidance,
    /One successful run can become a skill after stripping repository and file specifics and writing for the task class/i,
  );
  assert.match(guidance, /Keep the run as evidence/i);
});
