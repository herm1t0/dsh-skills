# Model-invoked vs user-invoked

Every `SKILL.md` in this repo is a DSH skill. Invocation lives solely in its frontmatter, through two independent controls:

| Model catalog and `skill` | Human `/name` | Frontmatter |
| --- | --- | --- |
| yes | yes | Omit both controls (the default) |
| yes | no | `user-invocable: false` |
| no | yes | `disable-model-invocation: true` |
| no | no | Set both controls |

In this repo:

- **User-invoked** means user-only. Set `disable-model-invocation: true` and leave `user-invocable` permitted. The skill is absent from the model catalog and cannot be loaded with `skill`; only the human typing `/name` can inject it. Its `description` is a concise human-facing summary for the command picker.
- **Model-invoked** means available to both. Omit `disable-model-invocation` and `user-invocable`. The model sees the `description` in the session catalog and can load the skill with `skill`, while the human can still type `/name`. The description is model-facing and must fit within DSH's 500-character model-catalog limit after whitespace normalization.

The two controls are independent. Do not infer user reach from model reach or the reverse. Unknown frontmatter metadata is ignored, and DSH omits `whenToUse` from both the model catalog and the loaded skill wrapper. See [`writing-for-agents`](../skills/productivity/writing-for-agents/SKILL-MECHANICS.md) for the full authoring rules.

Bucket `README.md`s and the top-level `README.md` group entries into **User-invoked** and **Model-invoked**.

## Dependencies between them

Dependencies are expressed as an explicit instruction to call the lowercase `skill` tool with the named skill (say "Call the `skill` tool with 'grilling'"), not deep `../other-skill/FILE.md` cross-references, and not a bare `/name` mention left for the model to interpret. Naming the tool gets the skill loaded. Shared reference docs live inside the skill that owns them; other skills reach that material by calling `skill`, not by linking across folders.

This is about **operative** instructions: a skill's own steps telling the agent to go run another skill right now. Router prose that just names skills for a human to pick from (`ask-matt`, bucket `README.md`s) is not invoking anything, so it keeps `/name`-style names as plain labels.

The `skill` tool takes one skill per call. A step that needs two skills is two calls, not one call with two names: say so ("Call the `skill` tool twice, for 'grilling' and 'domain-modeling'"), not "call it with X and Y," which reads as a single call taking both.

Only skills with model invocation enabled can be reached this way. A user-invoked skill can never be reached by another skill through `skill`; phrase it as an instruction for the human to act on: "tell the user to run `/setup-matt-pocock-skills`", never as a `skill` tool call.

## Passive vs active domain work

Merely _reading_ `GLOSSARY.md` for vocabulary is a one-line prose pointer, not the `domain-modeling` skill. Only the active build/sharpen discipline (challenge terms, edge-case scenarios, write ADRs, update `GLOSSARY.md` inline) is `domain-modeling`.
