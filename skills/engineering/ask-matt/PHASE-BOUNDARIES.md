# Phase boundaries

A **phase** is a chunk of work inside a session: the grilling, the implementation, the QA. The definition is fuzzy on purpose: a phase ends when you think *"ok, we're done with that"*.

The **phase boundary** is the gap between two phases, and it is the only place this decision belongs. Mid-phase there is no decision to make: continue, or split the work that's left into subagents. Compacting mid-phase makes the agent lose the thread.

## The five options

| Option         | What it does                                                        |
| -------------- | ------------------------------------------------------------------- |
| **Continue**   | Stay in the session. No context switch at all.                      |
| **New session** | Start a fresh session when nothing here matters to what comes next. |
| **`/handoff`** | Write a portable markdown file and seed a session anywhere with it. |
| **Subagent**   | Send the task to its own context window and get a report back.       |
| **`/compact`** | Compact the current session: older history becomes a summary while recent history stays. |

## The tree

Work top to bottom at the boundary. The first **yes** wins.

**1. Can you continue in this session?** Two things make the answer yes: the next phase needs this phase as a **primary source**, or you have enough [smart zone](https://www.aihero.dev/ai-coding-dictionary/smart-zone) left (~150k tokens) for the next phase to fit. Grilling → `/to-spec` is the standard yes: the spec wants the reasoning verbatim, not a summary of it. Continue costs nothing and loses nothing, so rule it out before anything else.

**2. Is the context irrelevant to what comes next?** Is everything in this session (the exploration, the decisions, the dead ends) disposable? If so, **start a new session**. It is the cheapest move on the board: it takes no time and hands back the whole window.

The cost of getting this wrong is one-way. Start a new session over a *relevant* context and you lose the **why** behind what you built, and no amount of reading the diff back gets it returned.

**3. Do you need to hand off?** `/handoff` is narrow. You need it only when you are:

- swapping to a **new harness**,
- moving to a **new directory** or repo,
- sending the work to a **colleague**,
- or forking a side task you found **mid-phase** without derailing what you're doing.

That list is the whole clause. What `/handoff` buys is **portability**: a file that travels. If nothing is travelling, you don't need it.

**4. Can the task be done AFK?** Is it scoped tightly enough to run with you away from the keyboard, no steering? Then send it to a **subagent** and leave this session untouched. Automated review is the standard case: the agent reads the diff and reports, and you aren't needed while it does.

**5. Otherwise, `/compact`.** Relevant context, same session, same directory, and you need to stay in the loop: this is where the tree lands, and it lands here often. `/compact` takes no arguments and compacts the current session in place: older history becomes a summary while recent history stays.

`/compact` is the **default, not the first reach**. It sits at the bottom because the four questions above it are all cheaper or more precise. The failure mode when people start here is a compacted session that is confidently wrong about a decision the summary flattened.

## Primary and secondary sources

Every move except **Continue** turns a **primary source** into a **secondary source**: the session as it happened, replaced by a summary of it. The trade is always the same shape:

| Source                            | Information | Noise | Room to move |
| --------------------------------- | ----------- | ----- | ------------ |
| Primary (Continue)                | Full        | Lots  | Little       |
| Secondary (`/compact`, `/handoff`) | Lossy       | Less  | Lots         |

This is why question 1 comes first. You only pay the lossiness when staying costs more than it saves.

## These are judgement calls

The questions are not objective: each has taste in it, and the same boundary can go two ways on two days. The value is in asking them **in order**, at the boundary rather than in the middle of the work.

## Closing the issue is an explicit step

`/implement` ends at verified, reviewed commits on the current branch; closing is not part of it. Closing is a separate phase after implementation and final review. The user triggers the model-invoked `close-issue` skill with a request or `/close-issue #N`; in the direct-landing path with no draft PR, `/implement-spec` calls it at its finale. The procedure lands the verified work as the tracker instructions allow before it ticks criteria, posts the closing comment, or closes anything.

Treat closing as its own phase at the boundary: continue when this session holds the verification evidence you would otherwise repeat, or start a new session when the issue, its acceptance criteria, and the commits are enough to verify it afresh. When implementation is done and the user has not asked to close, stop there.

## Pruning is an explicit upkeep phase

`/prune` audits accumulated GLOSSARY, ADR, test, and documentation drift after grilling, implementation, or documentation edits. It is its own phase, started by the human on demand, not a step inside `/implement`, `/code-review`, or `/retro`. It stops after the read-only report until the human approves items.

At the boundary, continue when the report needs the session that produced the artifacts; start a new session when the repository artifacts and their code are enough to audit afresh. The router points at `/prune` without reading its hidden body.
