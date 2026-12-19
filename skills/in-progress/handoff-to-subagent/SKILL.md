---
name: handoff-to-subagent
description: Hand the current conversation off to a fresh DSH subagent that picks up the work in the background.
disable-model-invocation: true
---

Write a handoff summary of the current conversation so a fresh subagent can continue the work.

If the user passed an argument, treat it as the focus for the next session and put it at the top of the summary. If not, infer a one-line focus from the work in progress.

The summary should cover the goal, current state, decisions already made, next steps, and relevant file paths or URLs. Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs); reference them by path or URL instead. Label any assumption you did not verify as unverified. Redact sensitive information such as API keys, passwords, or personally identifiable information, since the summary becomes the subagent's prompt.

Include a "suggested skills" section naming the model-invocable skills the next agent should call with the lowercase `skill` tool, one name per call. Mention user-invoked skills by `/name` for the human only.

Launch a fresh DSH `subagent`, not `subagent_fork`, so it starts with a fresh context window instead of inheriting this conversation. Call `subagent` with a descriptive `name` such as "Fix login bug", a short `description`, and the complete handoff summary as `prompt`.

Do not use `subagent_fork`: it inherits this conversation instead of using the handoff summary. The subagent runs asynchronously. Tell the user its descriptive name and that DSH will notify this session when it completes, then end your turn instead of waiting.
