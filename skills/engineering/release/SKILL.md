---
name: release
description: "Prepare and publish a Release through the repository's Versioning policy and Release runbook, with local preparation and one explicit Publish gate before any remote change."
disable-model-invocation: true
---

# Release

Prepare and publish a Release only when the maintainer invokes `/release`. This is a prompt-driven skill and adds no helper scripts. It follows the Versioning policy recorded by `/setup-versioning` and the Release runbook recorded by `/setup-release`; it never guesses repository release steps.

## Global invariants

These apply to every run and cannot be weakened by the runbook:

- Releases are started manually by the maintainer. No automatic path starts one.
- One Versioned artifact and Final releases only. Stop for multiple Versioned artifacts and for any Pre-release.
- No push, tag, or publication happens before one explicit Publish gate. The skill makes no remote change before the maintainer confirms that gate.
- After confirmation, stop at the first failed Publish or Verify step and report the exact partial state. Never retry, resume, or roll back. A later `/release` detects the partial state and stops with a fix-forward instruction.
- Published tags and Releases are never moved or deleted, and never rewritten. Fix forward with a new Version.
- Release notes follow the recorded source: `host-generated`, `maintainer-provided`, or `agent-drafted`. Never invent release notes silently, and show a complete reviewable draft for `agent-drafted` notes at the gate.
- The runbook may add stricter repository gates, but it cannot remove the Publish gate or weaken any invariant here. Treat a conflicting runbook as incomplete and stop.

## Process

### 1. Require the Versioning policy and Release runbook

Read `docs/agents/versioning.md`, `docs/agents/releasing.md`, and the instruction file before exploring or changing repository state. Use `AGENTS.md` when it exists, otherwise `CLAUDE.md`. If neither instruction file exists, treat the pointer as missing.

Stop without changing any file, commit, tag, or Release, and tell the user to run `/setup-versioning`, when:

- `docs/agents/versioning.md` is missing, or it does not have a complete `## Default` section. Treat `## Default` as complete only when it records the Versioning scheme, Version source, Tag format, Pre-release convention, and Starting Version, plus the CalVer date timezone when the scheme is CalVer, and the explicit scheme-switch fields when a switch is recorded.
- The instruction file is missing, has no top-level `## Versioning` section that points to `docs/agents/versioning.md`, or that section sits inside `## Agent skills`.

Stop without changing any file, commit, tag, or Release, and tell the user to run `/setup-release`, when:

- `docs/agents/releasing.md` is missing, lacks any required section `## Release plan`, `## Preflight`, `## Version selection`, `## Prepare`, `## Publish`, `## Verify`, or `## Do not`, or has an unfilled template placeholder or missing repository-specific content in a required section.
- `## Release plan` does not record one Versioned artifact, the target branch, the release channel, the manual trigger, and a release-notes source of `host-generated`, `maintainer-provided`, or `agent-drafted`.
- The instruction file has no top-level `## Releases` section that points to `docs/agents/releasing.md`, or that section sits inside `## Agent skills`.
- The runbook removes the Publish gate or weakens any global invariant in this skill.

On either setup stop path, do not run Preflight, Prepare, Publish, or Verify commands. Do not create setup files, edit the policy or runbook, or fill in missing release decisions yourself.

### 2. Validate the repository shape

Read the release runbook and identify the Versioned artifacts covered by the policy and repository facts. Stop without changing anything when:

- The repository has more than one Versioned artifact. Count the artifacts named by the policy, its Exceptions, and the repository facts, and do not guess which one to release.
- The user requests a Pre-release, the runbook Version selection produces a Pre-release, or the candidate Version carries a Pre-release suffix; do not turn a Pre-release request into a Final release.

### 3. Select the Version

Resolve the effective Versioning policy for the single Versioned artifact from `## Default` plus any `## Exceptions` rows that apply to it. Use the effective Versioning scheme, Version source, Tag format, Starting Version, CalVer date timezone, and explicit scheme-switch fields for selection and all later checks.

Read the runbook's `## Version selection` rule. Propose the next Version and explain how the policy and the runbook produced it:

- When an explicit scheme switch is recorded and the current Version is the last Version under the previous scheme, use the recorded `First Version under new scheme`. If that field is `determined by the release date` for CalVer, compute the date in the recorded CalVer date timezone; otherwise use the fixed recorded value. Old Versions keep their old scheme and are not converted.
- When the single Versioned artifact has no Version yet, use the recorded `Starting Version`; for CalVer, that is the date of the first Release.
- For CalVer, compute the date in the recorded CalVer date timezone using the effective policy's format, and respect the rule that a date carries at most one Final release.
- For Sequential Versioning, increment the latest Version by one.
- For SemVer and ZeroVer, use a rule recorded in the runbook when it defines the increment. When the runbook does not define an increment rule, ask the human to choose the increment: MAJOR, MINOR, or PATCH for SemVer, and MINOR or PATCH for ZeroVer. Never choose the increment silently.

Reject a proposed Version that:

- the effective policy does not allow, including a wrong scheme or format, a Pre-release, a ZeroVer major other than 0, a CalVer date that violates the recorded timezone or the one-Final-release-per-date rule, or a value that violates the recorded scheme-switch or Starting Version rule;
- is not newer than the latest published Release or existing tag; or
- already exists as a local or remote tag, or as a Release.

### 4. Run Preflight and global checks

Before any change, run the runbook's `## Preflight` commands and these global checks:

- The working tree is clean.
- The current branch is the runbook's target branch.
- The Version source matches the policy: the source named by the effective policy exists and records the current Version. A recorded last Version under the previous scheme is valid while its scheme switch is pending.
- The proposed Version is allowed by the effective policy and the runbook's Version selection rule.
- The proposed Version is newer than the latest published Release and every existing tag.
- No local or remote tag and no Release already exists for the proposed Version or tag.
- No partial state from an earlier run exists: a tag without its Release, a Release without its tag, an inconsistent tag and Release pair, or an unpublished Release preparation left behind. If you find partial state, stop and report it with a fix-forward instruction.

If any global check or Preflight command fails, stop before changing any file, commit, tag, or Release. Report the failing check or command and leave the repository unchanged. Do not run Prepare, Publish, or Verify commands before these checks pass.

### 5. Prepare locally

Once the checks pass, execute the runbook's `## Prepare` section. It updates the Version in the recorded Version source, syncs the lockfile when applicable, commits the Version bump locally, runs the configured checks, and builds the plan and diff. Make no push, tag, or Release in Prepare, and create no remote change.

Record the target commit, target branch, changed files, exact Publish and Verify commands, any stricter repository gates, and the release-notes source for the gate. If a Prepare step fails, stop and report the exact local state; do not push, tag, or publish.

Use the recorded release-notes source:

- `host-generated`: use the host's generation command from the runbook.
- `maintainer-provided`: use the maintainer's supplied text; do not draft it yourself.
- `agent-drafted`: draft the notes and show the complete reviewable draft at the Publish gate for editing and approval.

If the source is missing or not one of these values, stop and point the user to `/setup-release`.

### 6. Present the Publish gate

Present one Publish gate after Prepare completes and before any push, tag, or publication. Show:

```markdown
## Publish gate

- **Version:** <the proposed Version>
- **Tag:** <the proposed tag>
- **Target commit:** <the local Version bump commit>
- **Target branch:** <the branch from the runbook>
- **Channel:** <the release channel from the runbook>
- **Changed files:** <the files changed by Prepare>
- **Commands:** <the Publish and Verify commands and any stricter gates>
- **Release-notes source:** <host-generated | maintainer-provided | agent-drafted>
- **Release notes:** <the maintainer-provided text, or the complete agent draft for review; omit for host-generated>
- **Stricter repository gates:** <additional gates from the runbook, or none>
```

The human can override the proposed Version at the gate. Validate the override against the policy, the latest Release and tags, existing tags and Releases, and the runbook rule; reject an invalid override.

Wait for explicit confirmation. Anything other than explicit confirmation is not approval.

If the plan changes before confirmation, including a new commit, changed file, new tag, failed check, edited Version, edited notes, changed command, or changed channel, stop and re-prepare the Release, then present a fresh Publish gate. Never publish under stale approval.

### 7. Publish and Verify

After explicit confirmation only, execute the runbook's `## Publish` section, then `## Verify`, in order and without further prompts. Follow the runbook commands exactly.

Stop at the first failed step and report the exact partial state: which step failed, what was already pushed or published, and what remains. Do not continue to a later step; apply the post-failure invariants under Global invariants.

When Verify passes, report the published Version, tag, Release URL, and verification result. The Release is complete.
