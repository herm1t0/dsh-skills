import test from "node:test";
import assert from "node:assert/strict";
import { readFrontmatter, readSkill } from "./helpers/skills.mjs";

test("grilling routes on English trigger branches and excludes quick requests", () => {
  const grilling = readSkill("grilling");
  const description = readFrontmatter(grilling).description.replace(/\s+/g, " ").trim();

  assert.match(description, /grill me/i);
  assert.match(description, /poke holes in this/i);
  assert.match(description, /any other 'grill' phrasing/i);
  assert.match(description, /asks to be challenged before committing/i);
  assert.match(
    description,
    /Not for quick, well-specified requests where one clarifying question is enough/i,
  );
  assert.ok(
    description.length <= 500,
    `description is ${description.length} characters, over DSH's 500-character limit`,
  );
  assert.doesNotMatch(description, /[\u0400-\u04FF]/, "description must stay English-only");
});

test("grilling caps each round at five prioritized, continuously numbered questions", () => {
  const grilling = readSkill("grilling");

  assert.match(grilling, /at most 5 questions per round/i);
  assert.match(grilling, /unblock the most branches or carry the most risk/i);
  assert.match(grilling, /number questions continuously across rounds/i);
  assert.match(grilling, /code fence only marks the template[\s\S]{0,80}ordinary Markdown/i);
  assert.match(grilling, /options A \/ B \/ C when there are real alternatives/i);
  assert.match(grilling, /why it wins and when another option would win/i);
  assert.match(grilling, /make replying cheap/i);
  assert.match(grilling, /word each question so "yes" accepts your recommended answer/i);
});

test("grilling pressures answers and carries unanswered questions forward", () => {
  const grilling = readSkill("grilling");

  assert.match(grilling, /a recommendation is a position to test, not a default to accept/i);
  assert.match(grilling, /check the latest answers against earlier decisions and the facts/i);
  assert.match(grilling, /vague[\s\S]{0,160}concrete choice, number, or example/i);
  assert.match(grilling, /contradicts[\s\S]{0,120}state the conflict and ask again/i);
  assert.match(
    grilling,
    /offer a way to decide[\s\S]{0,120}fact to check[\s\S]{0,60}prototype[\s\S]{0,60}reversible default/i,
  );
  assert.match(grilling, /unanswered questions stay open/i);
  assert.match(grilling, /silence is never acceptance/i);
  assert.match(
    grilling,
    /unanswered question[\s\S]{0,160}takes one of the 5 round slots[\s\S]{0,140}blocks any branch that depends on it/i,
  );
  assert.match(grilling, /if the user stops[\s\S]{0,80}open questions/i);
  assert.match(grilling, /overrides your recommendation[\s\S]{0,80}accept it and move on/i);
});

test("grilling checks small facts directly, delegates wider research, and falls back inline", () => {
  const grilling = readSkill("grilling");

  assert.match(grilling, /check small things yourself[\s\S]{0,80}one file or one command/i);
  assert.match(
    grilling,
    /broader searches[\s\S]{0,120}fresh-context DSH `subagent`s if available/i,
  );
  assert.match(grilling, /issuing independent calls together/i);
  assert.match(
    grilling,
    /run asynchronously[\s\S]{0,160}keep asking questions that don't depend on them/i,
  );
  assert.match(grilling, /collect their completion notices before the final summary/i);
  assert.match(grilling, /fact can't be found[\s\S]{0,80}record it as an assumption/i);
  assert.match(grilling, /pause that branch[\s\S]{0,80}stop grilling/i);
  assert.match(grilling, /`prototype` is unavailable[\s\S]{0,100}show rough concrete variants inline/i);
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

test("grilling checks every branch and stops after a full summary", () => {
  const grilling = readSkill("grilling");
  const openingGuard =
    "This is an interview, not implementation: begin with the first round of questions even when the user's prompt asks for a change or creation.";

  assert.ok(grilling.includes(openingGuard));
  assert.ok(grilling.indexOf(openingGuard) < grilling.indexOf("Interview the user relentlessly"));
  assert.match(
    grilling,
    /before treating the frontier as empty[\s\S]{0,160}goal and success criteria[\s\S]{0,160}scope and non-goals[\s\S]{0,160}constraints[\s\S]{0,120}failure cases[\s\S]{0,120}hard to reverse/i,
  );
  assert.match(
    grilling,
    /summarize the shared understanding:[\s\S]{0,120}agreed decisions;[\s\S]{0,80}rejected alternatives and why;[\s\S]{0,80}assumptions and risks;[\s\S]{0,80}open questions/i,
  );
  assert.match(grilling, /Ask the user to correct anything that is wrong, then stop\./i);
  assert.match(grilling, /Never execute the task or offer to execute it\./i);
  assert.match(
    grilling,
    /explicit request to implement[\s\S]{0,80}new task outside this skill/i,
  );
  assert.doesNotMatch(grilling, /Do not act on it until the user confirms you have reached a shared understanding/i);
  assert.doesNotMatch(grilling, /\/to-spec/);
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
