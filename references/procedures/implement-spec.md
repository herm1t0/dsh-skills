
You have been provided a spec. This spec should have tickets associated with it, describing how to implement the spec.

The issue tracker should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.

The goal is the entire spec implemented on a single **integration branch**, with every ticket resolved the way the issue tracker closes work.

The tickets are not a list of steps. They are a **task graph** with blocking relationships between them. This means there is always a **frontier** of tickets which are ready to be grabbed.

The tracker's open blocked-by count is not the frontier. Compute the frontier from tickets whose blockers have actually merged into the integration branch, and update it as merges land. A tracker's blocked-by count often drops only when a ticket closes, which may not happen until the end of the run.

Delegate all hands-on work, including debugging, to fresh-context DSH `subagent` calls.

Communication to and from subagents should be sparse. Communicate primarily through **context pointers**: to the spec, tickets, research notes, and previous commits. Don't duplicate information already available via pointers.

**Implementer subagents** run asynchronously. Issue independent calls together and wait for completion notices, allowing maximum concurrency.

## Steps

1. Read the spec and tickets to understand the task graph. The spec and every ticket must name the required seams. If any is missing, agree the seam and add it to the spec or ticket before dispatching that ticket; do not let an implementer choose a seam on its own.

2. (optional) Use an **exploration subagent** to conduct any exploration required by the tickets - relevant codebase files or external documentation. Ensure the exploration subagent can save files - it should save its markdown notes in a directory outside the repo, accessible by all future subagents. This lets **implementer subagents** focus on implementation rather than exploration.

3. Create the integration branch. If the issue tracker closes work through PRs, or the user asks for one, open a draft PR after the first merge in step 5 (a branch with no commits ahead of main can't open one), marked as closing the spec and tickets.

4. Before dispatching tickets in parallel, account for shared-file collisions and name conflicts. If two frontier tickets touch one shared file (a message catalogue, a config registry, a shared type), either add a blocking edge between them so they run one after the other, or fix the exact names each ticket adds in the shared exploration notes. Worktrees postpone collisions to merge time; they do not remove them.

   Use a fresh **implementer subagent** for each ticket, each in its own worktree on its own branch. Each implementer subagent:
   - confirms its worktree is based on the integration branch before starting, and resets onto it if not;
   - calls the `skill` tool with `tdd` to build the ticket;
   - handles verification carefully: a worktree only holds tracked files, so a test that needs gitignored fixtures, a local database, credentials, or other untracked material can silently skip there. Run that verification in the main checkout instead;
   - merges the integration branch tip into its own branch before reporting done

5. Once an **implementer subagent** completes, merge its work to the integration branch with a **merger subagent**. A ticket is landed only once its work is actually merged into the integration branch.

6. Recompute the **frontier** from the tickets whose blockers have actually merged into the integration branch, not from tracker blocked-by counts. If this changes the frontier of available tickets, kick off more **implementer subagents** to work on the new tickets. This allows for maximum concurrency.

7. Once all tickets are complete, call the `skill` tool with `code-review` once as one broad review on the integration branch. Send every finding to one fresh **implementer subagent** to fix. After that, limit follow-up to focused verification of the fixed findings, such as rerunning the affected tests and inspecting the specific hunks. Do not start a second broad review. Once the findings are addressed, stop.

8. If a draft PR exists, rewrite its body (keeping the closing references), comment the code review's reports on it and mark it ready for review. Do not tick acceptance criteria or post closing comments for a PR: its body and closing references own that path, and its merge closes the issues. Otherwise, call the `skill` tool with "close-issue" for each child issue, then once for the spec. Each call lands the verified work as the tracker instructions allow before ticking criteria, posting the closing comment, or closing. Report what landed and the integration branch state.

9. Clean up all **implementer subagent** worktrees.
