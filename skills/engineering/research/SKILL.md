---
name: research
description: Investigate a question against high-trust primary sources and capture the findings as a Markdown file in the repo. Use when the user wants a topic researched, docs or API facts gathered, or reading legwork delegated to a background agent.
---

Delegate the reading to one fresh-context DSH `subagent`, so you keep working while it reads. It runs asynchronously: wait for its completion notice and collect its cited file before concluding.

Its job:

1. Investigate the question against **primary sources** (official docs, source code, specs, first-party APIs), not a secondary write-up of them. Follow every claim back to the source that owns it.
2. Write the findings to a single Markdown file, citing each claim's source.
3. Save it where the repo already keeps such notes; match the existing convention, and if there is none, put it somewhere sensible and say where.
4. Do the work directly. The research subagent does not delegate again or spawn additional agents.

Keep the question narrow (one API, one behaviour, one version claim). Stop once that question is answered and the cited file is written; do not drift into an unbounded survey.

If subagents are unavailable or forbidden in this environment, do the research directly in this session instead of stalling, using the same primary-source, citation, and output rules.
