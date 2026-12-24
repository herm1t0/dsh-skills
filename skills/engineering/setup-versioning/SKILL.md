---
name: setup-versioning
description: "Configure this repo's Versioning policy: inspect existing Versions, tags, manifests, and release plans, recommend SemVer, CalVer, Sequential Versioning, or ZeroVer, then write the Default policy, per-artifact Exceptions, and an instruction-file pointer after confirmation."
disable-model-invocation: true
---

# Setup Versioning

Record the repository's Versioning policy for its Versioned artifacts. This is a prompt-driven skill and adds no helper scripts. Explore the repository, present what you found, recommend a Versioning scheme with a reason, ask only about decisions the repository cannot settle, show the complete draft, and write only after the user confirms.

The skill records the policy only. It does not change Versions, manifests, tags, or release automation, and it does not create a Version source. It works standalone: it does not require `/setup-matt-pocock-skills` to have run, and it creates the agent docs directory and instruction file when they are missing.

## Process

### 1. Explore

Inspect the repository and summarise what you found. Do not assume:

- **Versioned artifacts**: packages, applications, images, and other release artifacts that carry a Version or are intended to carry one. Look at manifests and build or publish configuration. In a repository with several artifacts, note how one differs from the others rather than building a full package inventory.
- **Version sources**: manifest `version` fields, `VERSION` files, or Versions that exist only as tags. Note any locating convention, such as each artifact's own manifest.
- **Existing tags and Releases**: the tag format and prefix (`v1.2.3`, `release-1.2.3`, or none), the newest Version, and any published Releases. Read them; do not create, move, or delete them.
- **Release plans**: release tags, publish or deploy configuration, release workflows, changelogs, and documented release processes. If none of these appear, the current conversation can supply the plan, but do not invent one.
- **Ecosystem constraints**: the package manager or distribution ecosystem for each Versioned artifact, and the Version formats it can store.
- **Existing policy and pointer**: `docs/agents/versioning.md`, the instruction file (`AGENTS.md`, otherwise `CLAUDE.md`, otherwise a new `AGENTS.md`), any `## Agent skills` block, and any top-level `## Versioning` section.
- **Agent-doc language**: the language of the target repository's existing agent docs. When there is no precedent, use the language of the current conversation.

### 2. Stop when there is no versioning work

Stop without writing a Versioning policy or an instruction-file block when the repository has no Versioned artifacts, or when it has Versioned artifacts but no release plans from repository facts or the current conversation. A repository with a Versioned artifact but no Version source yet is not a stop case; propose the planned source in step 3.

Say why you stopped and tell the user to run `/setup-versioning` again before the first versioned Release. Do not create `docs/agents/versioning.md` or add a `## Versioning` block on this path.

### 3. Recommend and ask

An explicit user preference outranks these heuristics. Otherwise use the evidence from step 1:

- A public API or library with a compatibility promise leads to **SemVer**.
- A date-driven product without an API compatibility promise leads to **CalVer**.
- A single build number without a public API leads to **Sequential Versioning**.
- A deliberate permanent major `0` leads to **ZeroVer**.
- Conflicting signals or insufficient facts produce no invented default: ask the user. SemVer is never a silent default.

Ecosystem constraints are hard and apply per Versioned artifact. Exclude any scheme the ecosystem cannot store. If the user requests one, explain the constraint and ask the user to choose a valid alternative.

Ask only about decisions that repository facts and the recommendation do not settle. Settle these fields before drafting:

- **Versioning scheme**: one of SemVer, CalVer, Sequential Versioning, or ZeroVer.
- **Version source**: the manifest field, version file, tag, or locating convention that holds the current Version. If there is no Version source yet, propose the obvious one and mark it as planned. Do not create or modify the file. Without a chosen Version source, do not write the policy.
- **Tag format**: preserve the existing tag prefix or convention. Otherwise, default to `v<version>` for all four schemes. Manifests store the bare Version without `v`.
- **Pre-release convention**: by default, record that Pre-releases are not used. If the repository uses them, SemVer and ZeroVer use `-alpha.N`, `-beta.N`, and `-rc.N`; CalVer uses `YYYY.M.D-rc.N`; Sequential Versioning has no universal Pre-release form, so the user must define one explicitly.
- **Starting Version**: for a new Versioned artifact, SemVer starts at `0.1.0`, with `1.0.0` only by explicit decision; ZeroVer starts at `0.1.0`; Sequential Versioning starts at `1`; CalVer starts at the date of the first Release. Existing Versions are not reset.
- **CalVer date timezone**: for CalVer, record the timezone that applies. The date comes from UTC unless the repository documents another convention.

Keep the `Default` repository-level and list only artifacts that differ as `Exceptions`. The Default Version source can be a convention such as the artifact's own manifest; record an exception only where an artifact stores its Version elsewhere or overrides another Default field. Do not require a full package inventory, and do not enumerate every package. Every Versioned artifact without an exception inherits the Default, and a new Versioned artifact inherits the Default unless an exception is added. An exception inherits every field it does not override. When an exception overrides the Versioning scheme, check that the inherited Starting Version, Pre-release convention, and CalVer date timezone still fit the new scheme, and record overrides for any that do not.

Build metadata is not added to the policy unless the repository already uses it.

Preserve an existing Versioning scheme, Version source, and tag convention by default. Existing tags, Releases, and history are left unchanged. Do not infer a new scheme from habit.

#### Explicit scheme switches

A scheme switch happens only when the user explicitly chooses another scheme.

On an explicit switch:

- Record in the policy the previous Versioning scheme, the last Version issued under it, and the first Version under the new scheme when that value is fixed. For CalVer, record that the release date determines the first new-scheme Version.
- Old Version numbers keep the scheme they were issued under, and are not converted to the new scheme.
- If the current Version already conforms to the new scheme, keep it and do not reset it. Leaving ZeroVer for SemVer is the exception: recommend `1.0.0` as the first Version under SemVer.
- Otherwise propose a first Version under the new scheme.
- Check every proposed first Version, including the ZeroVer to SemVer recommendation, against existing tags and published Releases. If it is already used by a tag or published Release, reject it and ask the user to choose another value.
- Let the user confirm or change the proposed first Version.

Record these fields in the `Default` block when the switch applies to the repository Default. When an exception switches an artifact's scheme, record the previous scheme, the last Version under it, and the first new-scheme Version for that artifact in the `Exceptions` table, using the same field names.

#### Scheme rules

- **SemVer**: `MAJOR.MINOR.PATCH` with the standard increment rules: MAJOR for breaking changes, MINOR for backwards-compatible features, PATCH for backwards-compatible fixes.
- **ZeroVer**: SemVer syntax and ordering, with the major component permanently `0`. Increment MINOR for breaking changes and new features, and PATCH for fixes. A move to `1.0.0` requires an explicit policy revision.
- **Sequential Versioning**: a single integer that increments by one per Release.
- **CalVer**: the release date in `YYYY.M.D` form, with no leading zeros. A date carries at most one Final release. Pre-release Versions with explicit suffixes may share that date before the Final release; after the Final release, no new Pre-release or second Final release may use that date. If the project needs more than one Final release in a day, reject date-only CalVer and propose another scheme or an explicitly different format.

### 4. Draft and confirm

Show the complete draft before writing anything:

- The Versioning policy for `docs/agents/versioning.md`
- The `## Versioning` block for the instruction file

Write the policy and the block content in the target repository's agent-doc language. Keep the structural heading `## Versioning` and the path `docs/agents/versioning.md` in English even when the surrounding language differs.

Let the user edit the draft. Write only after they confirm.

On a re-run, read the existing policy and instruction file first. Show a diff of the proposed changes against what is there, and preserve the user's manual edits. Do not overwrite them silently or add a duplicate `## Versioning` section.

#### Versioning policy

The policy's `Default` block records the repository-level choice:

```markdown
# Versioning policy

## Default

- **Versioning scheme:** <SemVer | CalVer | Sequential Versioning | ZeroVer>
- **Version source:** <path and field, tag, or locating convention such as each artifact's own manifest; mark a proposed source as planned>
- **Tag format:** <tag format>
- **Pre-release convention:** <Not used, or the convention that applies>
- **Starting Version:** <the starting Version for a new Versioned artifact>
- **CalVer date timezone:** <timezone>
- **Previous Versioning scheme:** <previous scheme>
- **Last Version under previous scheme:** <last Version issued under the previous scheme>
- **First Version under new scheme:** <fixed first Version, or `determined by the release date` for CalVer>

## Exceptions

Versioned artifacts without an exception inherit the Default. New Versioned artifacts inherit the Default unless an exception is added.

| Artifact path | Field | Override |
| --- | --- | --- |
| <artifact path> | <Default field> | <override value> |
```

Include the `CalVer date timezone` bullet only for CalVer. Include the switch bullets only after an explicit scheme switch.

Include the `Exceptions` section only when at least one Versioned artifact overrides the Default. List one row per overridden `Default` field, and only artifacts that override the Default; an exception can override the Versioning scheme, Version source, Tag format, Pre-release convention, Starting Version, CalVer date timezone, or the switch fields.

#### Instruction-file block

Pick the instruction file with the same precedence as `/setup-matt-pocock-skills`:

- If `AGENTS.md` exists, edit it.
- Else if `CLAUDE.md` exists, edit it rather than creating a competing file.
- If neither exists, create `AGENTS.md`.

Add the block as a top-level `## Versioning` section outside any `## Agent skills` block. If a top-level `## Versioning` section already exists, update it in place. Never nest the section under `## Agent skills`.

```markdown
## Versioning

The repository's Versioning policy is in `docs/agents/versioning.md`. Read that policy before creating or changing a Version. Use the recorded Versioning scheme; do not assume SemVer.
```

The block points to the policy, requires reading it before creating or changing a Version, and rejects a SemVer assumption. Do not repeat the scheme, tag format, Pre-release convention, starting Versions, or any per-artifact details in the block.

### 5. Write and report

Create `docs/agents/` when it is missing, and write `docs/agents/versioning.md`. Update the chosen instruction file in place. Do not change Versions, manifests, tags, or release automation, and do not create or modify a Version source. Report which files changed and what stayed untouched.
