# Repository guidance

This repository is a DSH-only native bundle of agent skills for DeepSeek Harness 0.3.0-rc.4. All repository artifacts stay in English.

## Buckets and shipped membership

Skills live in bucket folders under `skills/`:

- `engineering/`: daily code work, promoted and shipped
- `productivity/`: daily non-code workflow tools, promoted and shipped
- `misc/`: maintained tools kept around but rarely used, source-only
- `in-progress/`: beta skills shared for feedback, source-only
- `deprecated/`: retired skills, currently empty, source-only

The promoted buckets are exactly `engineering/` and `productivity/`. Every skill in a promoted bucket is shipped by the native bundle; bucket membership defines the shipped set of 27 skills. Skills in `misc/`, `in-progress/`, and `deprecated/` remain valid DSH skills but are source-only: never add them to the bundle, the top-level `README.md`, or the installed catalog.

## Native bundle contract

The package is `dsh-skills`, a configuration-only native DSH bundle targeting 0.3.0-rc.4 through `engines.dsh`. It has no runtime entry point, private provider, or runtime dependencies. Its `cordis.patch.yml` inserts one independent host-level filesystem skill provider named `dsh-skills` (`@deepseek-ai/dsh-skill-filesystem`) with `includeDefaultRoots: false` and exactly two `customSkillDirs` that resolve package-anchored to `skills/engineering` and `skills/productivity`.

Keep the base `skill-filesystem` provider row untouched: Web disables it and presets mount their own scoped providers, while the added host-level provider contributes to every preset scope. Do not point the provider at the shared `skills/` parent because DSH scans skill roots only one level deep. Removing or replacing the added provider must not disable project-level, user-level, or DSH-bundled skills from other providers.

## Catalogs

The top-level `README.md` lists exactly the 27 promoted skills, grouped into `User-invoked` and `Model-invoked`, with each skill name linked to its `SKILL.md`. Each bucket `README.md` lists every skill in that bucket with a one-line description and a link from the skill name to its `SKILL.md`. Promoted bucket catalogs group entries into `User-invoked` and `Model-invoked`; source-only bucket catalogs use flat lists. Source-only skills never appear in the top-level catalog.

## Invocation metadata

DSH frontmatter is the single source of truth for invocation. A **user-invoked** skill sets `disable-model-invocation: true` and leaves user invocation permitted: DSH hides it from the model catalog and the `skill` tool, so only the human can run it as `/name`. A **model-invoked** skill omits the invocation controls, so it is discoverable through `skill` and can also be run as `/name`. All promoted skills remain user-invocable; do not set `user-invocable: false` on them. The current split is 16 user-invoked and 11 model-invoked skills. See [.agents/invocation.md](./.agents/invocation.md) for the working rules and [writing-for-agents mechanics](./skills/productivity/writing-for-agents/SKILL-MECHANICS.md) for DSH's independent `disable-model-invocation` and `user-invocable` controls, description limits, and ignored metadata.

Unknown frontmatter keys are ignored by DSH. Keep triggers in `description` within DSH's 500-character model-catalog limit, and keep argument guidance in the instruction body.

## Router synchronization

[`ask-matt`](./skills/engineering/ask-matt/SKILL.md) is the router that maps every user-reachable skill and how they relate. Whenever you add, rename, remove, or change how a user-reachable skill fits the flows, re-read `ask-matt`'s `SKILL.md` and its `PHASE-BOUNDARIES.md`, then update them so the map stays accurate. The router routes from skill names and concise descriptions. It never reads the bodies of hidden user-invoked skills and never claims to load them.

## Invocation and delegation

Operative steps call the lowercase `skill` tool with one skill name per call, for example: Call the `skill` tool with "grilling". A step that needs two skills makes two calls. Only model-invoked skills can be loaded with `skill`; when a step depends on a user-invoked skill, tell the human to run its `/name` command. Do not use deep links to another skill's files or a bare `/name` that the model is expected to interpret.

Every skill that dispatches a subagent says to start it with a fresh context window. Use DSH's `subagent` tool, not `subagent_fork`, for fresh-context delegation. Delegation is asynchronous: issue independent calls together, then wait for completion notices and collect the results before concluding.

## Dependency policy

The dependency policy in [ADR 0001](./.agents/adr/0001-explicit-setup-pointer-only-for-hard-dependencies.md) is retained. Skills with a hard dependency on per-repo setup config (`to-tickets`, `to-spec`, `triage`) include an explicit `/setup-matt-pocock-skills` pointer. Soft-dependency skills reference the project's domain glossary and ADRs in general prose and degrade gracefully without them. Record new durable architecture decisions as ADRs under `.agents/adr/`.

## Prose rule

No em-dashes anywhere in this repo's prose (`SKILL.md` files, `README.md`, ADRs, code comments). Where a sentence reaches for one, rewrite it with a comma, colon, period, parentheses, or a conjunction, whichever the sentence actually wants; never do a blind character substitution.

## Checks

Run `npm test` from the repository root before committing.

## Agent skills

### Triage labels

Canonical names, unchanged. See [docs/agents/triage-labels.md](./docs/agents/triage-labels.md).
