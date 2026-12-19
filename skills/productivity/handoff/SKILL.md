---
name: handoff
description: Compact the current conversation into a handoff document for another agent to pick up.
disable-model-invocation: true
---

Write a handoff document summarising the current conversation so a fresh agent can continue the work. Save to the temporary directory of the user's OS (`$TMPDIR`, else `/tmp`; `%TEMP%` on Windows) - not the current workspace. Return the actual file path.

Treat temporary locations as volatile: they can be cleared between sessions or on reboot. If the handoff will be delayed or consumed in a different session, warn the user to copy it to a durable location, or copy it there yourself and return that path instead.

Start the document with the date and time you wrote it, and tell the next agent that every claim was true then but may have moved on: check any state (branches, PRs, issues) before acting on it. Label any assumption you did not verify as unverified, and keep it separate from facts you checked.

Include a "suggested skills" section in the document, naming the model-invocable skills the next agent should load with the `skill` tool and any user-invoked skills the human can start with `/name`.

Do not duplicate content already captured in other artifacts (specs, plans, ADRs, issues, commits, diffs). Reference them by path or URL instead.

Redact any sensitive information, such as API keys, passwords, or personally identifiable information.

Tell the next agent to read the file at the path instead of interpolating the summary into a shell command; shell syntax such as backticks or `$(...)` can mangle it.

If the user passed arguments, treat them as a description of what the next session will focus on and tailor the doc accordingly.
