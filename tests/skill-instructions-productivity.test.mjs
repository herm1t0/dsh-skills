import test from "node:test";
import assert from "node:assert/strict";
import { readSkill } from "./helpers/skills.mjs";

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

test("grilling starts with questions and stops after summarizing an empty frontier", () => {
  const grilling = readSkill("grilling");
  const openingGuard =
    "This is an interview, not implementation: begin with the first round of questions even when the user's prompt asks for a change or creation.";

  assert.ok(grilling.includes(openingGuard));
  assert.ok(grilling.indexOf(openingGuard) < grilling.indexOf("Interview the user relentlessly"));
  assert.match(grilling, /When the frontier is empty, explicitly summarize the agreed decisions and stop\./i);
  assert.match(grilling, /Never execute the task or offer to execute it\./i);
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
