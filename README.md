# dsh-skills

Matt Pocock's original agent skills and fork-local skills, packaged as the configuration-only native bundle `@herm1t/dsh-skills` for DeepSeek Harness 0.3.0-rc.4.

This repository is a DSH-only fork of [mattpocock/skills](https://github.com/mattpocock/skills). DSH-only describes the supported harness, not the origin of every skill in the bundle.

### Fork-local skills

A **Fork-local skill** is a skill authored in this fork rather than inherited from the upstream repository. Editing an inherited skill does not make it fork-local. The bundle currently ships five fork-local skills: [close-issue](./skills/engineering/close-issue/SKILL.md), which closes completed work with an evidence-backed record, [setup-versioning](./skills/engineering/setup-versioning/SKILL.md), which records the repository's Versioning policy and instruction-file pointer, [setup-release](./skills/engineering/setup-release/SKILL.md), which records the repository's Release runbook and a `## Releases` pointer, [release](./skills/engineering/release/SKILL.md), which prepares and publishes a Release through that runbook at one explicit Publish gate, and [prune](./skills/engineering/prune/SKILL.md), which audits accumulated GLOSSARY, ADR, test, and documentation drift and applies only approved findings.

The remaining promoted skills originate upstream. Matt Pocock holds copyright in the original skills, and herm1t holds copyright in the fork-local skills. Both categories are licensed under the [MIT license](./LICENSE); see [PR credits](./skills/engineering/pr/CREDITS.md) for upstream attribution.

## Installation

Install `@herm1t/dsh-skills` into a DSH profile with the standard plugin manager. `dsh plugin` forwards its arguments to pnpm in the profile directory, so `pnpm` must be available on `PATH`.

### From npm

```sh
dsh plugin --profile <profile> add @herm1t/dsh-skills
```

To install a specific Version, append `@<version>`.

### Local checkout

Use a local checkout for development. From the directory that contains the checkout:

```sh
dsh plugin --profile <profile> add ./dsh-skills
```

Or pass the path to the checkout from anywhere:

```sh
dsh plugin --profile <profile> add /path/to/dsh-skills
```

### Remove

Remove the bundle from the profile with:

```sh
dsh plugin --profile <profile> remove @herm1t/dsh-skills
```

### Migrate from Git or the unscoped package

Earlier profiles installed the bundle from Git as `github:herm1t0/dsh-skills`, or under the unscoped package name `dsh-skills`. DSH does not replace an installed package with a package from another source, and a Git install does not receive Native updates. Remove the old package and add the npm package once. Run only the remove command that matches the package currently in the profile:

```sh
dsh plugin --profile <profile> remove @herm1t/dsh-skills
dsh plugin --profile <profile> remove dsh-skills
dsh plugin --profile <profile> add @herm1t/dsh-skills
```

## Updating

Install the bundle from npm and update it through DSH's Native update path. Open Plugins, open `@herm1t/dsh-skills`, and use Update in the Versions section when a newer Version is offered. GitHub Releases record the tag and generated release notes for the same Version. A Git install shows no Versions section and receives no Native updates; migrate it as described under Installation.

## Use

Start DSH with the profile you installed into. Run `/setup-matt-pocock-skills` once per repository to configure its issue tracker, triage labels, and domain docs, then run `/ask-matt` to choose a flow. When the repository releases Versioned artifacts, run the optional `/setup-versioning` to record its Versioning policy, then optionally run `/setup-release` to record its Release runbook. Run `/release` only when you choose to prepare and publish a Release through that runbook; it stops at one explicit Publish gate before any remote change.

Every skill is user-invocable with `/name`. User-invoked skills are reachable only that way. Model-invoked skills can also be selected by the model through the `skill` tool.

## What ships

The bundle inserts one separate host-level filesystem skill provider named `dsh-skills`. The provider disables its own default filesystem roots and reads two package-anchored roots, `skills/engineering` and `skills/productivity`, so the 32 promoted skills are available in headless, SDK, and Web sessions without copying files. The base filesystem provider is untouched, so project, user, and DSH-bundled skills from other providers keep working.

The 32 skills split into 20 user-invoked skills, hidden from the model catalog, and 12 model-invoked skills. The bundle is configuration-only: it adds no runtime entry point, custom provider code, or runtime dependency.

The four user-invoked procedures (`implement-spec`, `retro`, `to-spec`, and `to-tickets`) and the model-invoked `close-issue` skill share canonical plain reference documents under [`references/procedures`](./references/procedures). Those files are not skills and do not add to the 32-skill catalog.

## User-invoked

Reachable only when you type them as `/name` (`disable-model-invocation: true` in the skill's frontmatter).

- **[ask-matt](./skills/engineering/ask-matt/SKILL.md)**: Ask which skill or flow fits your situation. A router over the skills in this repo.
- **[grill-with-docs](./skills/engineering/grill-with-docs/SKILL.md)**: Grilling session that also builds your project's domain model, sharpening terminology and updating `GLOSSARY.md` and ADRs inline.
- **[triage](./skills/engineering/triage/SKILL.md)**: Move issues through a state machine of triage roles.
- **[improve-codebase-architecture](./skills/engineering/improve-codebase-architecture/SKILL.md)**: Scan a codebase for deepening opportunities, present them as a visual HTML report, then grill through whichever one you pick.
- **[prune](./skills/engineering/prune/SKILL.md)**: Audit GLOSSARY, ADRs, tests, and documentation for stale, duplicated, or contradictory content, report findings, and apply only the items you approve.
- **[setup-matt-pocock-skills](./skills/engineering/setup-matt-pocock-skills/SKILL.md)**: Configure this repo for the engineering skills (issue tracker, triage labels, domain doc layout). Run once per repo before using the other engineering skills.
- **[setup-versioning](./skills/engineering/setup-versioning/SKILL.md)**: Configure this repo's Versioning policy (a Default plus per-artifact Exceptions covering scheme, Version source, tag format, Pre-release convention, and starting Version). Optional setup step; needs no other setup to run.
- **[setup-release](./skills/engineering/setup-release/SKILL.md)**: Configure this repo's Release runbook in `docs/agents/releasing.md` (Release plan, Preflight, Version selection, Prepare, Publish, Verify, and Do not) with a `## Releases` pointer. Requires the Versioning policy.
- **[release](./skills/engineering/release/SKILL.md)**: Prepare and publish a Release through the repository's Versioning policy and Release runbook, with local preparation and one explicit Publish gate before any push, tag, or publication. Supports one Versioned artifact and Final releases only. Requires `/setup-versioning` and `/setup-release`.
- **[to-spec](./skills/engineering/to-spec/SKILL.md)**: Turn the current conversation into a spec and publish it to the issue tracker. No interview, just synthesizes what you've already discussed.
- **[to-tickets](./skills/engineering/to-tickets/SKILL.md)**: Break any plan, spec, or conversation into a set of tracer-bullet tickets, each declaring its blocking edges, written as text in a local file, or as native blocking links on a real tracker.
- **[implement](./skills/engineering/implement/SKILL.md)**: Build the work described by a spec or set of tickets, driving `/tdd` at pre-agreed seams and closing out with `/code-review` before committing.
- **[implement-spec](./skills/engineering/implement-spec/SKILL.md)**: Implement a whole spec on one integration branch. Works the tickets as a task graph, running implementer subagents across the ready frontier for maximum concurrency, then closes out with `/code-review`.
- **[wayfinder](./skills/engineering/wayfinder/SKILL.md)**: Plan a huge chunk of work, more than one agent session can hold, as a shared map of decision tickets on the issue tracker, and resolve them one at a time until the way to the destination is clear.
- **[retro](./skills/engineering/retro/SKILL.md)**: Suggest improvements to the coding agent's environment (navigation, automated checks, coding standards, steering files, tooling) after a session, most severe first.
- **[grill-me](./skills/productivity/grill-me/SKILL.md)**: Get relentlessly interviewed about a plan or design until every branch of the design tree is resolved.
- **[handoff](./skills/productivity/handoff/SKILL.md)**: Compact the current conversation into a handoff document so another agent can continue the work.
- **[teach](./skills/productivity/teach/SKILL.md)**: Teach the user a new skill or concept over multiple sessions, in a dedicated teaching workspace it confirms before writing.
- **[to-questionnaire](./skills/productivity/to-questionnaire/SKILL.md)**: Turn a decision you can't answer alone into a Markdown questionnaire for the one person who can, filled in async, or together over a meeting. It grills you about the send (who it's for, what you need back), not the subject.
- **[wait-what](./skills/productivity/wait-what/SKILL.md)**: Fire this the moment a message doesn't land. The agent re-pitches it with the context you're missing, in plain English, using your `GLOSSARY.md` vocabulary when one exists.

## Model-invoked

Model- or user-reachable through the `skill` tool or `/name`.

- **[prototype](./skills/engineering/prototype/SKILL.md)**: Build a throwaway prototype to answer a design question, either a single shareable HTML file for state/logic questions, or several radically different UI variations toggleable from one route.
- **[diagnosing-bugs](./skills/engineering/diagnosing-bugs/SKILL.md)**: Disciplined diagnosis loop for hard bugs and performance regressions: build a feedback loop that goes red on this bug, minimise, hypothesise, instrument, fix, and regression-test.
- **[research](./skills/engineering/research/SKILL.md)**: Investigate a question against high-trust primary sources and capture the findings as a cited Markdown file in the repo, run as a background subagent.
- **[tdd](./skills/engineering/tdd/SKILL.md)**: Test-driven development with a red-green-refactor loop. Builds features or fixes bugs one vertical slice at a time.
- **[domain-modeling](./skills/engineering/domain-modeling/SKILL.md)**: Actively build and sharpen a project's domain model: challenge terms against the glossary, stress-test with edge-case scenarios, and update `GLOSSARY.md` and ADRs inline.
- **[codebase-design](./skills/engineering/codebase-design/SKILL.md)**: Shared discipline and vocabulary for designing deep modules: a lot of behaviour behind a small interface, placed at a clean seam, testable through that interface.
- **[code-review](./skills/engineering/code-review/SKILL.md)**: Two-axis review of the diff since a fixed point: **Standards** (does it follow the repo's coding standards, plus a Fowler smell baseline?) and **Spec** (does it faithfully implement the originating issue/spec?), run as parallel subagents so neither pollutes the other.
- **[pr](./skills/engineering/pr/SKILL.md)**: The shape a pull request body should take: a summary as the smallest visual that makes the change clear, before/after evidence that it works, and a merge-danger call (one-way or two-way door, plus blast radius).
- **[close-issue](./skills/engineering/close-issue/SKILL.md)**: Close a completed work issue or spec with the standard evidence-backed record: land verified work, tick acceptance criteria, post the one closing comment, and close the issue.
- **[wizard](./skills/engineering/wizard/SKILL.md)**: Generate an interactive bash wizard that walks a human through steps only they can perform: provisioning infrastructure, setting up credentials or CI secrets, walking an unfamiliar third-party dashboard, or running a one-off migration or cutover.
- **[grilling](./skills/productivity/grilling/SKILL.md)**: Interview the user relentlessly about a plan, decision, or idea until every branch of the design tree is resolved. The reusable interview primitive behind `grill-me`, `grill-with-docs`, `triage`, `wayfinder` and `improve-codebase-architecture`.
- **[writing-for-agents](./skills/productivity/writing-for-agents/SKILL.md)**: Writing documents for agents: skills, AGENTS.md, and any doc an agent reaches by a pointer.
