# Repository guidance

This repository is a DSH-only native bundle of agent skills for DeepSeek Harness 0.3.0-rc.5. All repository artifacts stay in English.

## Buckets and shipped membership

Skills live in bucket folders under `skills/`:

- `engineering/`: daily code work, promoted and shipped
- `productivity/`: daily non-code workflow tools, promoted and shipped
- `misc/`: maintained tools kept around but rarely used, source-only
- `in-progress/`: beta skills shared for feedback, source-only
- `deprecated/`: retired skills, currently empty, source-only

The promoted buckets are exactly `engineering/` and `productivity/`. Every skill in a promoted bucket is shipped by the native bundle; bucket membership defines the shipped set of 32 skills. Skills in `misc/`, `in-progress/`, and `deprecated/` remain valid DSH skills but are source-only: never add them to the bundle, the top-level `README.md`, or the installed catalog.

## Provenance

DSH-only is the supported-harness boundary, not an upstream-only membership rule. A skill authored in this fork rather than inherited from the upstream repository is a **Fork-local skill**; editing an inherited skill does not make it fork-local. Every shipped fork-local skill must be disclosed in a dedicated section near the top of the top-level `README.md`, with a link to its skill file. Add future shipped fork-local skills to that disclosure when they enter a promoted bucket. Source-only skills remain absent from the top-level `README.md`.

## Native bundle contract

The package is `@herm1t/dsh-skills`, a configuration-only native DSH bundle targeting 0.3.0-rc.5 through `engines.dsh`. It has no runtime entry point, private provider, or runtime dependencies. Its `cordis.patch.yml` inserts one independent host-level filesystem skill provider named `dsh-skills` (`@deepseek-ai/dsh-skill-filesystem`) with `includeDefaultRoots: false` and exactly two `customSkillDirs` that resolve package-anchored to `skills/engineering` and `skills/productivity` from one `!!js` expression resolving the package root once. [ADR 0002](./.agents/adr/0002-ship-as-a-dsh-native-bundle.md) records why this shape was chosen.

Keep the base `skill-filesystem` provider row untouched: Web disables it and presets mount their own scoped providers, while the added host-level provider contributes to every preset scope. Do not point the provider at the shared `skills/` parent because DSH scans skill roots only one level deep. Removing or replacing the added provider must not disable project-level, user-level, or DSH-bundled skills from other providers.

## Upstream sync

When syncing with the upstream repository, merge `upstream/main` into `main`. The merge result keeps only content that fits the DSH-only bundle: changes to shipped skills can be accepted, while upstream artifacts this fork has excluded stay deleted even when their commits are recorded in ancestry. [ADR 0004](./.agents/adr/0004-preserve-dsh-only-boundary-when-syncing-upstream.md) records the policy.

## Catalogs

The top-level `README.md` lists exactly the 32 promoted skills, grouped into `User-invoked` and `Model-invoked`, with each skill name linked to its `SKILL.md`. Each bucket `README.md` lists every skill in that bucket with a one-line description and a link from the skill name to its `SKILL.md`. Promoted bucket catalogs group entries into `User-invoked` and `Model-invoked`; source-only bucket catalogs use flat lists whose entries end with `User-invoked.` or `Model-invoked.` to match frontmatter. Source-only skills never appear in the top-level catalog.

Canonical procedure bodies shared by skills and `ea` live as plain references under `references/procedures/` and ship through package `files`, outside the skill roots. Keep one canonical copy there. A skill that owns a shared procedure keeps its `SKILL.md` body as a small pointer; `close-issue` is model-invoked and points to its shared closing procedure. `ea` keeps small internal pointers under its own `references/` folder, and model workflows never load hidden user-invoked `SKILL.md` files.

## Invocation metadata

DSH `SKILL.md` frontmatter is the single source of truth for invocation. A **user-invoked** skill sets `disable-model-invocation: true` and leaves `user-invocable` permitted; DSH hides it from the model catalog and the `skill` tool. A **model-invoked** skill omits both controls, so the model can load it through `skill` and the human can run it as `/name`. All promoted skills remain user-invocable; do not set `user-invocable: false` on them. The split is 20 user-invoked and 12 model-invoked skills.

See [.agents/invocation.md](./.agents/invocation.md) for hidden-target rules, lowercase `skill` calls, and delegation. [writing-for-agents mechanics](./skills/productivity/writing-for-agents/SKILL-MECHANICS.md) owns DSH's independent `disable-model-invocation` and `user-invocable` controls, the 500-character model-catalog description limit, and ignored metadata. Keep triggers in `description` and argument guidance in the instruction body.

## Router synchronization

[`ask-matt`](./skills/engineering/ask-matt/SKILL.md) is the router that maps every user-reachable skill and how they relate. Whenever you add, rename, remove, or change how a user-reachable skill fits the flows, re-read `ask-matt`'s `SKILL.md` and its `PHASE-BOUNDARIES.md`, then update them so the map stays accurate. That edit-time read is repository maintenance, not skill loading. The router routes from skill names and concise descriptions; during routing it never reads the bodies of hidden user-invoked skills and never claims to load them.

## Invocation and delegation

Operative steps call the lowercase `skill` tool with one skill name per call, only for model-invoked skills; when a step depends on a user-invoked skill, tell the human to run its `/name` command. For fresh-context delegation use DSH's `subagent` tool, not `subagent_fork`. Every skill that dispatches a subagent says to start it with a fresh context window. Issue independent calls together and collect their asynchronous completion notices before concluding. The working rules live in [.agents/invocation.md](./.agents/invocation.md).

## Dependency policy

The dependency policy in [ADR 0001](./.agents/adr/0001-explicit-setup-pointer-only-for-hard-dependencies.md) is retained. Skills with a hard dependency on per-repo setup config (`to-tickets`, `to-spec`, `triage`, `close-issue`) include an explicit `/setup-matt-pocock-skills` pointer. Soft-dependency skills reference the project's domain glossary and ADRs in general prose and degrade gracefully without them. `setup-versioning` remains optional for repositories that do not release, but it is a hard dependency of `/setup-release` and `/release`. `/setup-release` hard-depends on the Versioning policy and its instruction-file pointer, so it includes an explicit `/setup-versioning` pointer. `/release` hard-depends on the same Versioning setup and on the Release runbook and its `## Releases` pointer, so it includes explicit `/setup-versioning` and `/setup-release` pointers. `setup-versioning` mentions `/setup-release` as an optional next step. Record new durable architecture decisions as ADRs under `.agents/adr/`.

## Prose rule

No em-dashes anywhere in this repo's prose (`SKILL.md` files, `README.md`, ADRs, code comments). Where a sentence reaches for one, rewrite it with a comma, colon, period, parentheses, or a conjunction, whichever the sentence actually wants; never do a blind character substitution.

## Checks

Run `npm test` from the repository root before committing. It runs the repository contract check, the deterministic DSH 0.3.0-rc.5 skill-registry probe, and the isolated installed-profile integration test. Run `npm run check-repository` for the static contract check alone. The DSH probes in `npm test` need DSH 0.3.0-rc.5 and `pnpm` on `PATH`, make no live model requests, and never touch the real profile or existing skill copies.

## Versioning

The repository's Versioning policy is in `docs/agents/versioning.md`. Read that policy before creating or changing a Version. Use the recorded Versioning scheme; do not assume SemVer.

## Releases

Releases are created manually by the maintainer through the npm registry and GitHub Releases. The maintainer starts `/release` to prepare and publish a Release through the [release runbook](./docs/agents/releasing.md), stopping at its Publish gate. Read that runbook before preparing or publishing a Release. The tag, root manifest, and published npm package carry the same Version, the tag format is `v<version>`, and no Release is published by GitHub Actions.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues on `herm1t0/dsh-skills`. See [docs/agents/issue-tracker.md](./docs/agents/issue-tracker.md).

### Triage labels

The five canonical triage roles use the same label strings. See [docs/agents/triage-labels.md](./docs/agents/triage-labels.md).

### Domain docs

Single-context: one root glossary and ADRs under `.agents/adr/`. See [docs/agents/domain.md](./docs/agents/domain.md).
