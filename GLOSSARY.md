# dsh-skills glossary

dsh-skills is a DSH-only skills repository: a configuration-only native bundle for DeepSeek Harness 0.3.0-rc.4. It ships the 28 promoted skills from the `engineering` and `productivity` buckets through a host-level filesystem skill provider. The collection is a fork of [mattpocock/skills](https://github.com/mattpocock/skills); the MIT license and upstream attribution remain in force.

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
A DSH package that contributes configuration through the `dsh.bundle.patch` field of its package manifest, here `cordis.patch.yml`. `dsh-skills` is configuration-only: it adds no runtime entry point, private provider, or runtime dependency.

**Provider**:
A DSH service that contributes skills to the skill registry. The bundle inserts a separate host-level filesystem provider named `dsh-skills` with default roots disabled and two package-anchored skill roots, so the base filesystem provider and other skill sources keep working.

**User-invoked skill**:
A skill with `disable-model-invocation: true`. DSH hides it from the model catalog and the `skill` tool; only the human can start it with `/name`.

**Model-invoked skill**:
A skill whose invocation controls are left permitted. The model sees its description in the public catalog and can load it with the `skill` tool; the human can still invoke it with `/name`.

**Router skill**:
A user-invoked skill that maps every user-reachable skill and when to use it. `ask-matt` is this repository's router. It routes from skill names and public descriptions and never reads hidden skill bodies.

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
- An **Issue tracker** holds many **Issues**
- An **Issue** carries one **Triage role** at a time
- A **Decision ticket** is an **Issue** (a child of a `wayfinder:map`)
- A work **Issue** that closes through the explicit closing procedure carries one **Closing comment**

## Flagged ambiguities

- "backlog" was previously used to mean both the *tool* hosting issues and the *body of work* inside it. Resolved: the tool is the **Issue tracker**; "backlog" is no longer used as a domain term.
- "backlog backend" / "backlog manager". Resolved: collapsed into **Issue tracker**.
