# Invocation in this repo

The DSH authoring rules have one home: [`writing-for-agents` SKILL-MECHANICS.md](../skills/productivity/writing-for-agents/SKILL-MECHANICS.md). Use it as the source of truth for the independent `disable-model-invocation` and `user-invocable` controls, description limits, ignored metadata, and the `skill` tool.

In this repository:

- **User-invoked** means user-only: set `disable-model-invocation: true` and leave user invocation permitted. The 16 user-invoked skills are absent from the model catalog and reachable only by `/name`.
- **Model-invoked** means available to both: model invocation is enabled and user invocation remains permitted. The 11 model-invoked skills are discoverable through `skill` and can also be typed as `/name`.
- All 27 promoted skills remain user-invocable. Bucket `README.md`s and the top-level `README.md` group entries into **User-invoked** and **Model-invoked**.

## Dependencies between them

Operative steps call the lowercase `skill` tool with one named skill per call, for example: Call the `skill` tool with "grilling". A step that needs two skills is two calls, for example: Call the `skill` tool twice, for "grilling" and "domain-modeling". Do not use deep links to another skill's files or a bare `/name` the model is expected to interpret.

Router prose that only names skills for a human to pick from keeps `/name` labels as plain mentions. Only skills with model invocation enabled can be loaded through `skill`. When a step depends on a user-invoked skill, instruct the human to run its `/name` command.

## Passive vs active domain work

Merely _reading_ `GLOSSARY.md` for vocabulary is a one-line prose pointer, not the `domain-modeling` skill. Only the active build/sharpen discipline (challenge terms, edge-case scenarios, write ADRs, update `GLOSSARY.md` inline) is `domain-modeling`.
