---
name: setup-release
description: "Record this repo's Release runbook: inspect manifests, release configuration, tags, and Releases, recommend GitHub Releases or a described channel, then write docs/agents/releasing.md and a ## Releases pointer after confirmation."
disable-model-invocation: true
---

# Setup Release

Record the repository's Release runbook for its Versioned artifacts. This is a prompt-driven skill and adds no helper scripts. It does not require `/setup-matt-pocock-skills` to have run, but it requires the Versioning policy and pointer recorded by `/setup-versioning`.

The skill records the Release runbook only. It does not change Versions, manifests, tags, Releases, or release automation, and it does not prepare or publish a Release.

## Process

### 1. Require the Versioning policy

Before exploring or writing anything, read `docs/agents/versioning.md` and the instruction file: `AGENTS.md`, otherwise `CLAUDE.md`, or nothing when neither exists.

Stop without writing anything when:

- `docs/agents/versioning.md` is missing, or it does not have a complete `## Default` section. Treat `## Default` as complete only when it records the Versioning scheme, Version source, Tag format, Pre-release convention, and Starting Version, plus the CalVer date timezone when the scheme is CalVer, and the explicit scheme-switch fields when a switch is recorded.
- The instruction file is missing, or it has no top-level `## Versioning` section that points to `docs/agents/versioning.md`, or that section sits inside `## Agent skills`.

On either stop path, tell the user to run `/setup-versioning` first. Do not create `docs/agents/`, `docs/agents/releasing.md`, or an instruction file, and do not add a `## Releases` section. This runbook builds on the recorded Version source, Tag format, and Pre-release convention, so it must not guess them.

### 2. Explore

Inspect the repository and summarise what you found. Do not assume:

- **Versioned artifacts and their Version sources**: manifests, `VERSION` files, and build or publish configuration. The runbook covers the single Versioned artifact only.
- **Release configuration**: release scripts, workflows, publish or deploy configuration, changelogs, and documented release steps.
- **Existing tags and Releases**: the tag format and prefix, the newest Version, and any published Releases. Read them; do not create, move, or delete them.
- **Current Release runbook**: `docs/agents/releasing.md`, if it exists, and the instruction file's top-level `## Releases` section.
- **Release channel**: where Releases are published today, such as GitHub Releases from the repository remote, and which publish and verify commands the channel uses. Read the repository facts before recommending a channel.
- **Agent-doc language**: the language of the target repository's existing agent docs. When there is no precedent, use the language of the current conversation.

### 3. Recommend and ask

An explicit user preference outranks these heuristics. Otherwise use the evidence from step 2:

- When the repository remote is GitHub, or existing tags and Releases show GitHub for publication, recommend **GitHub Releases** and seed the runbook's commands from the repository's facts.
- Otherwise ask the user to describe the release channel and its publish and verify commands, and record what they describe.

Ask only about release decisions that repository facts and the current conversation do not settle. Settle these fields before drafting:

- **Versioned artifact**: the single Versioned artifact the runbook releases, and its Version source from the Versioning policy.
- **Target branch**: the branch a Release starts from.
- **Release channel**: GitHub Releases, or the user-described channel with its publish and verify commands.
- **Manual trigger**: Releases are always started manually by the maintainer. Record that a merge, CI, schedule, or other automatic path never starts a Release.
- **Release-notes source**: one of `host-generated`, `maintainer-provided`, or `agent-drafted`. Ask the user when the repository does not already settle it. Never leave it implicit or invent a source.
- **Preflight, Version selection, Prepare, Publish, Verify, and Do not content**: the repository-specific commands and rules for each required section. Base each on repository facts or the user's description.

Existing tags, Releases, and history are left unchanged. Do not infer a channel or commands from habit.

### 4. Stop when no Release runbook can be established

After the user answers, evaluate these stop conditions. Stop without writing `docs/agents/releasing.md` or adding a `## Releases` pointer when the repository still has no Versioned artifact, no target branch, no release channel, or no publish and verify commands for the channel. Also stop when the repository has several Versioned artifacts or no release-notes source can be chosen. Do not invent a channel, commands, or a release-notes source.

Say why you stopped and tell the user what is missing. Do not create `docs/agents/releasing.md` or add a `## Releases` section on this path.

### 5. Draft and confirm

Show the complete draft before writing anything:

- The Release runbook for `docs/agents/releasing.md`
- The `## Releases` block for the instruction file

Write the runbook and the block content in the target repository's agent-doc language. Keep the structural headings `## Release plan`, `## Preflight`, `## Version selection`, `## Prepare`, `## Publish`, `## Verify`, `## Do not`, and `## Releases`, the Release plan field labels, and the paths `docs/agents/releasing.md` and `docs/agents/versioning.md` in English even when the surrounding language differs.

Let the user edit the draft. Write only after they confirm.

On a re-run, read the existing runbook and instruction file first. Show a diff of the proposed changes against what is there, and preserve the user's manual edits. Do not overwrite them silently, and do not add a duplicate `## Releases` section. Keep existing section content and record only missing or changed facts.

#### Release runbook

The runbook has these required sections:

```markdown
# Release runbook

## Release plan

- **Versioned artifact:** <the single Versioned artifact and its Version source>
- **Target branch:** <the branch a Release starts from>
- **Release channel:** <GitHub Releases, or the user-described channel>
- **Manual trigger:** <the maintainer starts the Release; no automatic path starts it>
- **Release-notes source:** <host-generated | maintainer-provided | agent-drafted>

## Preflight

<repository-specific checks and commands that run before preparation>

## Version selection

<the rule that selects the next Version from the Versioning policy>

## Prepare

<commands that update the Version source, sync the lockfile when applicable, commit the Version bump, run the configured checks, and build the plan and diff; no remote changes>

## Publish

<commands that push the commit, create and push the tag, and publish the Release>

## Verify

<commands that verify the published Release and its channel state>

## Do not

<repository-specific prohibitions; they may add stricter rules but never weaken the global safety invariants>
```

Write the prose inside each section in the target repository's language. Keep the headings and field labels as shown. Include every required section and fill it with repository-specific content; do not leave a placeholder. The runbook may add optional sections for stricter repository gates, but it cannot weaken the global safety invariants: releases stay manual, published tags and Releases are never moved or deleted, a publish never happens without the Publish gate, and a failed publish is never retried, resumed, or rolled back.

#### Instruction-file block

Step 1 selected the instruction file: `AGENTS.md` when it exists, otherwise `CLAUDE.md`. Update that file in place; do not create a competing instruction file.

Add the block as a top-level `## Releases` section outside any `## Agent skills` block. If a top-level `## Releases` section already exists, update it in place. Never nest the section under `## Agent skills`.

```markdown
## Releases

The repository's Release runbook is in `docs/agents/releasing.md`. Read that runbook before preparing or publishing a Release. Releases are started manually and publish only through the Publish gate.
```

The block points to the runbook, requires reading it before preparing or publishing a Release, and records the manual trigger and Publish gate. Do not repeat the channel, commands, Version source, tag format, or release-notes source in the block.

### 6. Write and report

Write `docs/agents/releasing.md` and update the selected instruction file in place. Do not create a competing instruction file or change the Versioning policy pointer. Do not change Versions, manifests, tags, Releases, or release automation. Report which files changed and what stayed untouched.
