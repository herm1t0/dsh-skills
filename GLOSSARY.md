# dsh-skills glossary

dsh-skills is a DSH-only skills repository: a configuration-only native bundle for DeepSeek Harness 0.3.0-rc.5. It ships the 32 promoted skills from the `engineering` and `productivity` buckets through a host-level filesystem skill provider. The collection is a fork of [mattpocock/skills](https://github.com/mattpocock/skills); the MIT license and upstream attribution remain in force.

## Language

**Skill**:
A directory containing a `SKILL.md` instruction file with DSH frontmatter. A skill is either user-invoked or model-invoked.

**Fork-local skill**:
A skill authored in this fork rather than inherited from the upstream repository. Editing or adapting an inherited skill does not make it fork-local. Fork-local skills follow the same bucket membership and invocation rules as every other skill.

**Bucket**:
A folder under `skills/` that classifies skills by role and promotion status: `engineering`, `productivity`, `misc`, `in-progress`, or `deprecated`.

**Promoted bucket**:
The `engineering` or `productivity` bucket. Every skill in a promoted bucket is shipped by the bundle and listed in the top-level catalog. The `misc`, `in-progress`, and `deprecated` buckets are source-only and are never shipped.

**Native bundle**:
A DSH package that contributes configuration only and carries no runtime entry point, private provider, or runtime dependency. `@herm1t/dsh-skills` is this repository's native bundle.

**Provider**:
A DSH service that contributes skills to the skill registry. The bundle adds its own provider beside the base filesystem provider, so other skill sources keep working.

**User-invoked skill**:
A skill with `disable-model-invocation: true`. DSH hides it from the model catalog and the `skill` tool; only the human can start it with `/name`.

**Model-invoked skill**:
A skill whose invocation controls are left permitted. The model sees its description in the public catalog and can load it with the `skill` tool; the human can still invoke it with `/name`.

**Router skill**:
A user-invoked skill that maps every user-reachable skill and when to use it. `ask-matt` is this repository's router. It routes from skill names and public descriptions and never reads hidden skill bodies.

**Versioning scheme**:
The numbering rule a **Versioned artifact** follows for its **Versions**. The four schemes are SemVer, CalVer, Sequential Versioning, and ZeroVer.
_Avoid_: versioning type, versioning system

**Versioned artifact**:
A package, application, image, or other release artifact that carries a **Version**. A **Versioning policy** assigns it a **Versioning scheme**.

**Versioning policy**:
The repository-level record of how its **Versioned artifacts** are versioned: the default **Versioning scheme**, **Version source**, tag format, **Pre-release** convention, starting **Version**, and any explicit per-artifact exceptions.

**Version**:
The identifier a **Versioned artifact** receives under its **Versioning scheme**.

**Version source**:
The place where a **Versioned artifact**'s **Version** is recorded, such as a manifest field, a version file, or a tag.

**Release**:
A publication of a **Versioned artifact** at a particular **Version** through its recorded **Release channels**.

**Release channel**:
A destination where a **Release** is published, such as the npm registry or GitHub Releases. One **Release** publishes the same **Version** through every recorded **Release channel**.

**Release plan**:
The repository's record of how a **Versioned artifact** becomes a **Release**: the artifact and its **Version source**, target branch, **Release channels**, manual trigger, and release-notes source.

**Release runbook**:
The repository-specific procedure for executing a **Release**, from its preflight checks through publication and verification. It implements the repository's **Release plan**.
_Avoid_: release procedure, release process

**Native update**:
DSH's built-in replacement of a registry-installed bundle with a newer published **Version**, offered from the Plugins page. A **Native update** requires the bundle to be installed from a registry by package name.

**Publish gate**:
The explicit human decision that authorizes a prepared **Release** to publish.
_Avoid_: approval step, release confirmation

**Final release**:
A **Release** that is not a **Pre-release**.

**Pre-release**:
A **Version** that marks a candidate before its **Final release**.

**SemVer**:
A **Versioning scheme** of numeric `MAJOR.MINOR.PATCH` components.

**ZeroVer**:
A **Versioning scheme** that uses SemVer syntax and commits to a major version of 0 permanently.

**CalVer**:
A **Versioning scheme** whose version components name a calendar date, preferably in the `YYYY.M.D` format without leading zeros.

**Sequential Versioning**:
A **Versioning scheme** of a single integer that increments by one per release.

**Issue tracker**:
The tool that hosts a repo's issues: GitHub Issues, Linear, a local `.scratch/` markdown convention, or similar. Skills like `to-tickets`, `to-spec`, and `triage` read from and write to it.
_Avoid_: backlog manager, backlog backend, issue host

**Issue**:
A single tracked unit of work inside an **Issue tracker**: a bug, task, spec, or slice produced by `to-tickets`.
_Avoid_: ticket (use only when quoting external systems that call them tickets, or for a **Decision ticket**, see below)

**Decision ticket**:
A `wayfinder` unit: a child **Issue** of a `wayfinder:map` holding a *question* whose resolution is a decision, not a slice of a build to execute. The **decision** qualifier is what keeps it distinct from an implementation ticket; `wayfinder` introduces the term, then uses "ticket".

**Acceptance criterion**:
A falsifiable statement attached to an **Issue** that names an observation proving the delivered work satisfies it.

**Closing comment**:
The single comment on an **Issue** that records evidence that its work is complete and precedes an explicit closure. A work **Issue**'s closing comment pairs each **Acceptance criterion** with the observation that proves it; a spec's closing comment rolls up its child **Issues** and the final integration verification.

**Triage role**:
A canonical state-machine label applied to an **Issue** during triage (e.g. `needs-triage`, `ready-for-agent`). Each role maps to a real label string in the **Issue tracker** via `docs/agents/triage-labels.md`.

## Relationships

- A **Bucket** holds many **Skills**
- A **Promoted bucket** ships every **Skill** in it through the **Native bundle**
- A **Router skill** names every user-reachable **Skill**
- A **Versioning policy** records the default versioning fields for a repository's **Versioned artifacts**, with explicit exceptions
- A **Version source** records the current **Version** of a **Versioned artifact**
- A **Release plan** records how a **Version** becomes a **Release**
- A **Release runbook** implements a repository's **Release plan**
- A **Release** uses one or more **Release channels**
- A **Release** passes through a **Publish gate** before publication
- A **Native update** replaces a registry-installed bundle with a newer **Version**
- **SemVer** and **ZeroVer** share a syntax, while **ZeroVer** keeps the major version at 0
- A **Release** publishes one **Version** of a **Versioned artifact**
- A **Pre-release** precedes its **Final release**
- An **Issue tracker** holds many **Issues**
- An **Issue** carries one **Triage role** at a time
- A **Decision ticket** is an **Issue** (a child of a `wayfinder:map`)
- A work **Issue** that closes through the explicit closing procedure carries one **Closing comment**

## Flagged ambiguities

- "backlog" was previously used to mean both the *tool* hosting issues and the *body of work* inside it. Resolved: the tool is the **Issue tracker**; "backlog" is no longer used as a domain term.
- "backlog backend" / "backlog manager". Resolved: collapsed into **Issue tracker**.
- "versioning type" and "versioning system". Resolved: use **Versioning scheme**.
- "repository versioning" was loose language: a **Version** belongs to a **Versioned artifact**, while the **Versioning policy** is repository-wide. Resolved: use **Versioned artifact** for the thing that carries a version and **Versioning policy** for the repository-level choice.
- "release procedure" and "release process" were used for the repository-specific steps. Resolved: use **Release runbook**, while **Release plan** records the artifact, branch, channel, trigger, and release-notes source.
