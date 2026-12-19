---
name: grill-with-docs
description: A relentless interview to sharpen a plan or design, which also creates docs (ADR's and glossary) as we go.
disable-model-invocation: true
---

Call the `skill` tool twice, for "grilling" and "domain-modeling".

Before proceeding, confirm that both `grilling` and `domain-modeling` actually loaded. If either did not load, call the `skill` tool for it again; do not proceed on a guess. Partial loading (`grilling` without `domain-modeling`) produces an interview with no glossary or ADR paper trail.

When the interview ends, stay in the same context window. Do not clear or start a fresh session. Point the user to `/to-spec` for multi-session work, or `/implement` when the change fits one session.

`GLOSSARY.md` and ADRs are written as terms and decisions settle, but they are not a complete decision record: most answers stay only in the conversation. If the user generates a spec, re-read the generated spec against the interview answers before trusting it; check that precise answers were not softened or dropped.
