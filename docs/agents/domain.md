# Domain Docs

How the engineering skills should consume this repo's domain documentation when exploring the codebase.

## Before exploring, read these

- **`GLOSSARY.md`** at the repo root.
- **`.agents/adr/`**: read ADRs that touch the area you're about to work in.

If any of these files don't exist, **proceed silently**. Don't flag their absence; don't suggest creating them upfront. The domain-modeling workflow creates them lazily when terms or decisions actually get resolved.

## File structure

Single-context repo:

```
/
├── GLOSSARY.md
├── .agents/adr/
│   ├── 0001-explicit-setup-pointer-only-for-hard-dependencies.md
│   ├── 0002-ship-as-a-dsh-native-bundle.md
│   ├── 0003-close-work-as-an-explicit-step.md
│   ├── 0004-preserve-dsh-only-boundary-when-syncing-upstream.md
│   ├── 0005-release-through-github-releases.md
│   └── 0006-release-skill-with-runbook-and-publish-gate.md
├── skills/
└── ...
```

This repository records durable architecture decisions under `.agents/adr/`, as required by `AGENTS.md`.

## Use the glossary's vocabulary

When your output names a domain concept (in an issue title, a refactor proposal, a hypothesis, a test name), use the term as defined in `GLOSSARY.md`. Don't drift to synonyms the glossary explicitly avoids.

If the concept you need isn't in the glossary yet, that's a signal: either you're inventing language the project doesn't use (reconsider) or there's a real gap (note it for domain modeling).

## Flag ADR conflicts

If your output contradicts an existing ADR, surface it explicitly rather than silently overriding:

> _Contradicts ADR-NNNN (decision title), but worth reopening because..._
