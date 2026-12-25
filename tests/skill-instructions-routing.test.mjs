import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, relative } from "node:path";
import {
  bucketSkillNames,
  markdownFiles,
  procedureNames,
  readSkill,
  repoRoot,
  skillDirectories,
} from "./helpers/skills.mjs";

test("promoted instructions contain none of the known stale DSH wording", () => {
  const files = [
    ...skillDirectories().flatMap((directory) => markdownFiles(directory)),
    ...procedureNames.map((name) => join(repoRoot, "references", "procedures", `${name}.md`)),
  ];
  for (const path of files) {
    const content = readFileSync(path, "utf8");
    const where = relative(repoRoot, path);
    assert.doesNotMatch(content, /Skill tool/, `${where} still names the old capitalized Skill tool`);
    assert.doesNotMatch(content, /\/clear\b/, `${where} still recommends /clear`);
    assert.doesNotMatch(content, /\bforeground\b/i, `${where} still assumes foreground subagents`);
    assert.doesNotMatch(content, /\bsubagent_fork\b/, `${where} still uses subagent_fork`);
    assert.doesNotMatch(content, /argument-hint/i, `${where} still relies on ignored argument-hint metadata`);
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

test("ask-matt routes every completed grilling through to-spec before implementation", () => {
  const router = readSkill("ask-matt");
  const boundaries = readFileSync(join(repoRoot, "skills", "engineering", "ask-matt", "PHASE-BOUNDARIES.md"), "utf8");

  assert.match(router, /`\/to-spec`[\s\S]{0,80}after every completed grilling, even when the change fits one session/i);
  const mainFlow = router.slice(router.indexOf("## The main flow"), router.indexOf("### Context hygiene"));
  const stepThree = mainFlow.match(/^3\. [\s\S]*?(?=^4\. )/m)?.[0] ?? "";
  const branches = stepThree
    .split(/\r?\n/)
    .filter((line) => line.startsWith("   - "))
    .map((line) => line.match(/^   - \*\*(.+?)\*\*/)?.[1]);

  assert.match(stepThree, /`\/to-spec`/);
  assert.deepEqual(branches, ["Multi-session", "Single-session"]);
  assert.match(stepThree, /\*\*Multi-session\*\*[\s\S]{0,200}\/to-tickets[\s\S]{0,300}\/implement/);
  assert.match(stepThree, /\*\*Single-session\*\*[\s\S]{0,160}\/implement/);
  assert.match(
    router,
    /`\/grilling`[\s\S]{0,500}explicit summary[\s\S]{0,180}never implements or offers to implement[\s\S]{0,180}\/to-spec` handoff/i,
  );
  assert.doesNotMatch(boundaries, /Grilling\s*→\s*implementation is the standard yes/i);
  assert.match(boundaries, /Grilling\s*→\s*`\/to-spec` is the standard yes/i);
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

test("setup-release and release hard-depend on setup-versioning, and setup-matt points only to setup-versioning", () => {
  const setup = readSkill("setup-matt-pocock-skills");
  const router = readSkill("ask-matt");
  const versioning = readSkill("setup-versioning");
  const setupRelease = readSkill("setup-release");
  const release = readSkill("release");

  assert.match(
    setup,
    /`\/setup-versioning`[\s\S]{0,200}optional next step|optional next step[\s\S]{0,200}`\/setup-versioning`/i,
  );
  assert.match(setup, /Do not run it automatically/i);
  assert.doesNotMatch(
    setup,
    /\/setup-release\b/,
    "setup-matt-pocock-skills must still point only to /setup-versioning",
  );

  assert.match(
    versioning,
    /`\/setup-release`[\s\S]{0,160}optional next step|optional next step[\s\S]{0,160}`\/setup-release`/i,
    "setup-versioning must mention /setup-release as an optional next step",
  );
  assert.match(
    setupRelease,
    /`\/setup-versioning`/,
    "setup-release must carry an explicit /setup-versioning pointer",
  );
  assert.match(
    release,
    /`\/setup-versioning`/,
    "release must carry an explicit /setup-versioning pointer",
  );
  assert.match(
    release,
    /`\/setup-release`/,
    "release must carry an explicit /setup-release pointer",
  );

  const precondition = router.slice(router.indexOf("## Precondition"));
  assert.match(precondition, /`\/setup-versioning`/);
  assert.match(precondition, /optional/i);
  assert.match(precondition, /needs no other setup/i);
  assert.doesNotMatch(
    precondition,
    /no other skill depends on it/i,
    "ask-matt must not claim that no other skill depends on the Versioning policy",
  );
  assert.match(
    precondition,
    /`\/setup-release`[\s\S]{0,300}`\/setup-versioning`|`\/setup-versioning`[\s\S]{0,300}`\/setup-release`/i,
  );
  assert.match(precondition, /hard/i);
  assert.match(
    precondition,
    /`\/release`[\s\S]{0,120}hard-depends[\s\S]{0,120}Versioning policy/i,
    "ask-matt must record that /release hard-depends on the Versioning setup",
  );
  assert.match(
    precondition,
    /`\/release`[\s\S]{0,260}Release runbook[\s\S]{0,180}`\/setup-release`/i,
    "ask-matt must record that /release hard-depends on the Release runbook",
  );
  assert.match(
    precondition,
    /`\/release`[\s\S]{0,360}`\/setup-versioning`[\s\S]{0,160}`\/setup-release`/i,
    "ask-matt must record both setup pointers for /release",
  );

  const releasingStart = router.indexOf("## Releasing");
  assert.notEqual(releasingStart, -1, "ask-matt must have a Releasing section");
  const nextHeading = router.indexOf("\n## ", releasingStart + 1);
  const releasing = router.slice(releasingStart, nextHeading === -1 ? undefined : nextHeading);
  assert.match(releasing, /`\/setup-release`/);
  assert.match(releasing, /`\/release`/);
  assert.match(releasing, /standalone|on demand/i);
  assert.match(releasing, /Versioning policy and Release runbook/i);
  assert.match(releasing, /one explicit Publish gate/i);

  const mainFlow = router.slice(router.indexOf("## The main flow"), router.indexOf("## On-ramps"));
  assert.doesNotMatch(
    mainFlow,
    /\/setup-release\b/,
    "release setup must stay outside the main flow",
  );
  assert.doesNotMatch(
    mainFlow,
    /\/release\b/,
    "release execution must stay outside the main flow",
  );

  const allowed = new Set([
    "setup-matt-pocock-skills",
    "ask-matt",
    "setup-versioning",
    "setup-release",
    "release",
  ]);
  const files = [];
  for (const bucket of ["engineering", "productivity", "in-progress", "misc", "deprecated"]) {
    for (const name of bucketSkillNames(bucket)) {
      if (allowed.has(name)) continue;
      const directory = join(repoRoot, "skills", bucket, name);
      files.push(...markdownFiles(directory));
    }
  }
  for (const name of procedureNames) {
    files.push(join(repoRoot, "references", "procedures", `${name}.md`));
  }
  for (const file of files) {
    const content = readFileSync(file, "utf8");
    assert.doesNotMatch(
      content,
      /\/setup-versioning\b/,
      `${relative(repoRoot, file)} must not depend on setup-versioning`,
    );
  }

  const releaseAllowed = new Set(["ask-matt", "release"]);
  const releaseFiles = [];
  for (const bucket of ["engineering", "productivity", "in-progress", "misc", "deprecated"]) {
    for (const name of bucketSkillNames(bucket)) {
      if (releaseAllowed.has(name)) continue;
      const directory = join(repoRoot, "skills", bucket, name);
      releaseFiles.push(...markdownFiles(directory));
    }
  }
  for (const name of procedureNames) {
    releaseFiles.push(join(repoRoot, "references", "procedures", `${name}.md`));
  }
  for (const file of releaseFiles) {
    const content = readFileSync(file, "utf8");
    assert.doesNotMatch(
      content,
      /\/release\b/,
      `${relative(repoRoot, file)} must not depend on /release`,
    );
  }
});

test("shipped subagent guidance describes asynchronous completion", () => {
  const cases = [
    ["grilling", readSkill("grilling")],
    [
      "codebase-design",
      readSkill("codebase-design") +
        readFileSync(
          join(repoRoot, "skills", "engineering", "codebase-design", "DESIGN-IT-TWICE.md"),
          "utf8",
        ),
    ],
    ["wayfinder", readSkill("wayfinder")],
    ["improve-codebase-architecture", readSkill("improve-codebase-architecture")],
    ["research", readSkill("research")],
    ["implement-spec", readSkill("implement-spec")],
    ["code-review", readSkill("code-review")],
  ];

  for (const [name, content] of cases) {
    assert.match(content, /`subagent`/, `${name} must name DSH's subagent tool`);
    assert.match(content, /asynchronous|asynchronously/i, `${name} must describe asynchronous execution`);
    assert.match(content, /completion notices?/i, `${name} must say to collect completion notices`);
  }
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

test("the router maps prune as human-invoked upkeep and phase guidance keeps it separate", () => {
  const router = readSkill("ask-matt");
  const boundaries = readFileSync(
    join(repoRoot, "skills", "engineering", "ask-matt", "PHASE-BOUNDARIES.md"),
    "utf8",
  );
  const healthStart = router.indexOf("## Codebase health");
  const releasingStart = router.indexOf("## Releasing");
  assert.ok(
    healthStart !== -1 && releasingStart > healthStart,
    "ask-matt must keep a Codebase health section before Releasing",
  );
  const health = router.slice(healthStart, releasingStart);

  assert.match(health, /`\/prune`/);
  assert.match(health, /GLOSSARY, ADR, test, and documentation drift/i);
  assert.match(health, /applies only the items you approve/i);
  assert.match(health, /after grilling, implementation, or documentation edits/i);
  assert.doesNotMatch(
    health,
    /skill` tool[\s\S]{0,100}prune|load `prune`|read `prune`/i,
    "the router must point at the human command without loading the hidden skill body",
  );

  assert.match(boundaries, /## Pruning is an explicit upkeep phase/i);
  assert.match(boundaries, /`\/prune`[\s\S]{0,300}own phase/i);
  assert.match(boundaries, /read-only report[\s\S]{0,120}approv/i);
  assert.match(boundaries, /hidden body/i);
});
