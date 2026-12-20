---
name: implement
description: "Implement a piece of work based on a spec or set of tickets."
disable-model-invocation: true
---

Implement the work described by the user in the spec or tickets.

Run one implement session per checkout. Never run two implement sessions concurrently in one checkout: they share one working directory, one index, and one HEAD, so one session can commit another's staged work, amend the wrong commit, or lose a stash. Stashes are shared across worktrees too. For parallel tickets, tell the user to run `/implement-spec`.

If the user passes a ticket reference, fetch it (and its spec, if any) from the issue tracker and state its title before starting. If the reference is ambiguous, ask.

Agree the seams with the user before writing any tests. If the spec or ticket already names them, restate them; otherwise propose the public seams and wait for confirmation.

One run covers one ticket sized to fit one fresh context window. If the ticket is bigger, split it before starting instead of pushing through.

Call the `skill` tool with "tdd" where possible, at pre-agreed seams.

Run typechecking regularly, single test files regularly, and the full test suite once at the end.

Never claim or close a ticket or tick an acceptance criterion unless it is actually done and verified. If you cannot finish, report exactly what remains and why.

Once done, commit your work to the current branch.

Then call the `skill` tool with "code-review" to review all commits made in this session. Commit any fixes on top.

Closing the issue is a separate explicit step. When the user asks to close it, call the `skill` tool with "close-issue". Do not push, tick acceptance criteria, post a closing comment, or close the issue on your own.
