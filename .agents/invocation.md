# Invocation in this repo

The DSH authoring rules have one home: [`writing-for-agents` SKILL-MECHANICS.md](../skills/productivity/writing-for-agents/SKILL-MECHANICS.md). Use it as the source of truth for DSH's independent `disable-model-invocation` and `user-invocable` frontmatter controls, the 500-character model-catalog description limit, ignored metadata, and the lowercase `skill` tool.

In this repository:

- **User-invoked** means user-only: set `disable-model-invocation: true` and leave user invocation permitted (omit `user-invocable`, which defaults to true). The 19 user-invoked skills are absent from the model catalog and hidden from the `skill` tool, and a human reaches them only by typing `/name`.
- **Model-invoked** means available to both: omit both invocation controls so model invocation and user invocation remain permitted. The 12 model-invoked skills are discoverable through `skill` and can also be typed as `/name`.
- All 31 promoted skills remain user-invocable. Never set `user-invocable: false` on a promoted skill.
- Invocation metadata lives in `SKILL.md` frontmatter as the single source of truth. The top-level and bucket catalogs mirror what the frontmatter declares; they do not create a second invocation list.

## Dependencies between them

Operative steps call the lowercase `skill` tool with one named skill per call, for example: Call the `skill` tool with "grilling". A step that needs two skills is two calls, for example: Call the `skill` tool twice, for "grilling" and "domain-modeling". Do not use deep links to another skill's files or a bare `/name` the model is expected to interpret.

Only model-invoked skills can be loaded through `skill`. A user-invoked skill is hidden during operative skill use: a model workflow must not read its `SKILL.md` to follow it, nor claim to verify or load its body. When a step depends on a user-invoked skill, instruct the human to run its `/name` command. Router prose that only names skills for a human to pick from keeps `/name` labels as plain mentions, and a router never reads or claims to load the hidden bodies it names. Editing these files as repository maintenance is not skill loading and may read them.

## Delegation

A fresh context window is DSH's `subagent` tool: it starts a separate agent with fresh context. `subagent_fork` inherits the current conversation and is not fresh-context delegation, so do not use it where a skill calls for a fresh-context subagent. Every skill that dispatches a subagent says to start it with a fresh context window.

Delegation is asynchronous. Issue independent calls together, then wait for completion notices and collect the results before concluding.

## Passive vs active domain work

Merely _reading_ `GLOSSARY.md` for vocabulary is a one-line prose pointer, not the `domain-modeling` skill. Only the active build/sharpen discipline (challenge terms, edge-case scenarios, write ADRs, update `GLOSSARY.md` inline) is `domain-modeling`.
