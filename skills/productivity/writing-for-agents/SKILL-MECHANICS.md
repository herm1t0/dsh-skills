# Skill mechanics

The skill-specific branch of [`writing-for-agents`](SKILL.md): what changes when the document is a DSH skill (frontmatter, the independent invocation controls, catalog limits, and router skills). Everything else about writing it is the universal reference in `SKILL.md`.

## Frontmatter

DSH's filesystem skill provider reads a small frontmatter surface:

- `name` and `description` are required.
- `disable-model-invocation: true` keeps the skill out of the model-facing catalog and the `skill` tool.
- `user-invocable: false` keeps the skill out of the human-facing `/name` commands.
- `whenToUse` is optional provider metadata.
- `metadata` is optional provider metadata.

The invocation controls default to permitted when omitted. Unknown frontmatter fields are ignored: they are not surfaced to the model and cannot change routing or execution. Keep instructions in the body and routing cues in `description`. `metadata` is provider metadata, not model-rendered content.

The optional `whenToUse` field is provider metadata and is omitted from both the model-facing catalog and the loaded skill wrapper (`<skill_content>`). A trigger written only in `whenToUse` will not guide model selection. Put trigger branches in `description` or the body.

For a model-invocable skill, `description` is the always-loaded catalog pointer. DSH normalizes whitespace and caps catalog descriptions at 500 characters by default, truncating longer text with `...`. Front-load the triggers so the useful part survives within that 500-character model-catalog description limit.

## Invocation

DSH has two independent controls, so model reach and human reach are separate choices:

| Model catalog and `skill` | Human `/name` | Frontmatter |
| --- | --- | --- |
| yes | yes | Omit both controls (the default) |
| yes | no | `user-invocable: false` |
| no | yes | `disable-model-invocation: true` |
| no | no | Set both controls |

In this repository, a **model-invoked** skill is available to both the model and the human: the model sees its description in the catalog and can load it with `skill`, while the human can still invoke it with `/name`. Its description is a permanent context load in exchange for discoverability.

A **user-invoked** skill is user-only: `disable-model-invocation: true` hides it from the model catalog and the `skill` tool, so only the human typing `/name` can inject its body. It adds zero model-context load, but it spends cognitive load because the human must remember it exists. Its `description` is a concise human-facing summary for the command picker.

Pick model invocation only when the agent must reach the skill on its own, or another skill must load it. If it only ever fires by hand, disable model invocation and pay no model-context load. A skill whose content is all reference is one home for shared reference when other skills need to load it with `skill`; keep human invocation available when people should also be able to type `/name`.

Shared reference that two user-only skills both need can live in neither: with model invocation disabled, neither can load the other. Push it to a plain file outside the skill system: external reference any skill can point at.

## Dependencies between skills

A dependency is an explicit instruction to call the lowercase `skill` tool with the named skill, for example: Call the `skill` tool with "grilling". Do not use deep relative links to another skill's files or leave a bare `/name` for the model to interpret. Naming the tool gets the skill loaded. The `skill` tool takes one skill name per call. A step that needs two skills is two calls: say "Call the `skill` tool twice, for 'grilling' and 'domain-modeling'", not one call with both names.

Only skills with model invocation enabled can be loaded this way. A user-only skill cannot be called by another skill with `skill`. When a step depends on one, instruct the human to run its `/name` command.

Router prose that names skills for a human to pick from is not invoking anything, so it keeps `/name` labels as plain mentions. An operative step that tells the agent to run another skill right now uses the `skill` tool. Shared reference docs live inside the skill that owns them; other skills reach that material by calling `skill`, not by linking across folders.

## Splitting by invocation

The invocation cut of splitting (the sequence cut lives in `SKILL.md`): split off a model-invocable skill when you have a distinct leading word that should trigger it on its own (a trigger word you actually use in your prompts), or another skill must reach it. You pay context load for the new always-loaded description, so that independent reach has to be worth it.

## Router skills

When user-only skills multiply past what you can remember, that piled-up cognitive load is cured by a **router skill**: one user-only skill that names the others and when to reach for each, so the human has one skill to remember instead of many. It routes from skill names and concise descriptions. It cannot read user-only skill bodies or load them with `skill`; for a user-only skill it points the human at `/name`. For a model-invocable skill, it may call `skill` when the task needs the full instructions.
