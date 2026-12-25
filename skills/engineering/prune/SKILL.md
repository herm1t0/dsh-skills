---
name: prune
description: "Audit GLOSSARY, ADRs, tests, and documentation for stale, duplicated, or contradictory content, report findings, and apply only the items you approve."
disable-model-invocation: true
---

# Prune

Audit and revise the artifacts that accumulate after grilling, implementation, and documentation edits. This skill is instruction-only: it adds no helper scripts and no runtime dependency.

## Scope

With no arguments, audit the whole repository. The optional selectors are `adr`, `glossary`, `tests`, and `docs`, alone or combined. A selector narrows the audit and its completion condition; the report names everything it excluded. An argument outside the selector vocabulary is a question, not an implicit run.

Keep no state between runs: audit the current repository every time. Do not narrow the audit to a commit range. Dead code is out of scope. Missing GLOSSARY or ADR files are skipped, not findings.

Use the lowercase `skill` tool to load `domain-modeling` for the GLOSSARY and ADR formats, the ADR threshold, and the ADR replacement rules; do not copy those rules here. Treat it as the source of standards, not as a new interview. The approval gate below still governs every write. Read `docs/agents/domain.md` when it exists for the project's GLOSSARY and ADR layout; otherwise use conventional locations.

## 1. Collect findings

Read only. Do not edit files in this step. Read the artifacts in scope together with the code and documents they describe.

### GLOSSARY

Report dead terms, duplicate or overlapping terms, definitions that disagree with the code, and definitions that carry implementation detail. A merge names the canonical term and records the avoided names.

### ADRs

Report contradictions, partial replacements, stale facts, and ADRs that fail the domain-modeling threshold. Keep a surviving decision only if it still passes that threshold, rewrite the old record to that decision, and add a new ADR for the replacement with the retired approach in `Considered Options`. When no decision survives, delete the old ADR. Do not leave a partly superseded banner as an end state.

### Tests

A test is a removal candidate only when the failure it catches can be named and either another test catches that same failure or the failure can no longer occur. Duplicate coverage, tautological assertions, and tests for removed behavior are evidence types, not automatic deletions.

### Documentation

Report broken links, repetitions that can drift, and divergence from the repository. Cover current hand-maintained Markdown documentation and instructions: README files, documentation folders, reference documents, agent instructions, and skill instructions. Exclude GLOSSARY and its map, ADRs, tests, generated output, historical material such as changelogs and release notes, legal and attribution text, vendored material, and code comments. Treat a repetition as a finding only when the copies can drift without a repository check keeping one canonical source. Check relative links and document anchors locally; check external URLs only when a repository check or a successful fetch proves breakage, and otherwise record external links as not checked. An ambiguous class (historical versus current) becomes a question before the final report.

For each finding, record its file, evidence, proposed action, and risk. The proposed action is `delete`, `merge`, or `rewrite`.

Ask unresolved doubts and classification questions before the final report. Do not delete, merge, or rewrite anything on a guess.

Step complete when every ADR and every GLOSSARY term in scope has a verdict, including keep, and test and documentation coverage names what was checked and what was not.

## 2. Report and wait for approval

Present the findings. The report includes every verdict and the coverage, not only the proposed changes. Make no file changes before approval. Wait for explicit approval. Apply only the items the human approves; silence is not approval.

Step complete when the human has named which findings to apply.

## 3. Apply approved items

For each approved `delete`, `merge`, or `rewrite`, update incoming links and references. Re-read each target immediately before editing. If it changed after the report, stop that item and return it for fresh approval. Work in the current working tree; no clean-status precondition. Never commit, push, open a pull request, or change anything outside the approved items.

After applying, run the repository's declared or discoverable check command. If no runnable check exists, report that none ran. If a check fails, show the output and leave the approved changes in place; do not roll them back and fix nothing beyond the approved scope.

Step complete when every approved item is applied, incoming links are updated, and checks have run or their absence is reported.
