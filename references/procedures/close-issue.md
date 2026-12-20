# Close an issue

Close only an **Issue** whose work is complete and verified: a work **Issue** or a spec after `/implement` or `/implement-spec`. This procedure does not cover `wontfix`, duplicates, wayfinder decision tickets, other closure reasons, or an issue that a merged pull request auto-closes.

The issue tracker instructions should have been provided to you. If not, tell the user to run `/setup-matt-pocock-skills`.

## Steps

### 1. Confirm the target and the landing path

Read the issue, its state, and the repository's issue tracker instructions. If the issue reference is ambiguous, ask. If the issue is already closed, report it and leave it untouched.

- For a work **Issue**, read every acceptance criterion from the issue body exactly as written. If the issue has no acceptance criteria, stop and report that it cannot pass the closing gate.
- For a **spec**, read every child issue. Do not invent acceptance criteria for the spec.
- Follow the tracker instructions for how work lands. If the issue closes through a pull request that auto-closes it on merge, do not tick criteria, post a closing comment, or close the issue before the merge. The pull request body shaped by `/pr` and its closing references own that path. In a PR-based repository, a spec and its child issues close on merge, never when a draft becomes ready.

### 2. Land the verified work

Landing happens before anything is marked or closed. In a direct-to-main workflow where the user asked to close and the tracker instructions allow it, push the verified commits to main first. Never force-push or bypass branch protection.

If landing is blocked, a push is rejected, or direct push is forbidden, stop before ticking any criterion, posting any comment, or closing anything. Report exactly what landed, what remains, and what blocked it.

Nothing is marked or closed until the work is on the branch the tracker treats as landed. If landing changes the commit, use the landed commit as the closing commit.

### 3. Verify on the closing commit

Evidence comes from the closing commit, after the last change to the code. A green run from before later edits is stale and cannot close the issue. Use only observations you actually have for that commit.

For a work **Issue**, verify every acceptance criterion against the landed work. For each criterion, record an observation and its result:

- **Executable check:** name the exact command or test and give the result, for example `` `npm test` -> 67 passed, 0 failed ``. "Tests passed" or "all green" is not evidence.
- **Inspection:** name the artifact inspected, such as a file path or a diff, and state what you observed at the named commit. "Verified" or "checked" alone is not evidence.
- **CI run or screenshot:** counts only when it is unambiguously tied to the named commit. Link long logs; do not paste them.

When one check proves several criteria, repeat that check in the evidence of each criterion it proves and say what it establishes there. Do not leave a criterion covered only by an implicit reference to a grouped check.

Keep each acceptance criterion exactly as written. If a criterion cannot be verified or its check fails, leave its box unticked, leave the issue open, and report exactly what remains. Do not reword the criterion to fit the evidence.

For a spec, verify every child issue is closed and that the final integrated verification passes on the final HEAD. Final verification proves the integration that closing each child separately does not prove. If any child is open or the final verification fails, leave the spec open and report the remaining work.

### 4. Tick the work Issue's acceptance criteria

Use the issue body as the only place that holds acceptance status. The closing comment never repeats checkboxes.

For each verified criterion, change its issue body box from `[ ]` to `[x]` by editing the issue. Keep the criterion text exactly as written. On GitHub and GitLab this means editing the issue description; on local markdown it means editing the issue file, as the tracker instructions describe.

Tick a criterion only after it is verified on the closing commit. Leave every failed or unverifiable criterion unticked.

Specs have no acceptance checklist. Tick nothing for a spec.

### 5. Write and post the one closing comment

An issue has exactly one closing comment. Check the existing comments first. If a closing comment already exists, update that comment instead of posting a second one.

The closing comment uses the fixed skeleton for its kind. The headings, their order, and their markup are fixed. Wording inside a section is free. Do not add other level-two headings.

A work **Issue**'s closing comment has four level-two headings, in this order: `Summary`, `Acceptance criteria`, `Verification`, `Commits`.

- `Summary`: state what changed in one or two sentences.
- `Acceptance criteria`: quote every acceptance criterion verbatim, in the issue's order, as a plain bullet. It is not a second task list and carries no checkboxes. Directly beneath each criterion, add a nested bullet beginning `**Evidence:**` that gives the observation and its result.
- `Verification`: list whole-change checks, not per-criterion evidence, such as the full test run and the code-review result. Use bullets of the form `` `<command>` on `<short sha>`: <result> `` and a code-review bullet.
- `Commits`: list the landed commits as Markdown links: `[<short sha>](<commit URL>) <subject>`.

```markdown
## Summary

<what changed, one or two sentences>

## Acceptance criteria

- <criterion verbatim>
  - **Evidence:** <observation> -> <result>
...

## Verification

- `<command>` on `<short sha>`: <result>
- Code review: <result>

## Commits

- [<short sha>](<commit URL>) <subject>
```

A spec's closing comment has four level-two headings, in this order: `Summary`, `Child issues`, `Final verification`, `Commits`.

- `Summary`: state what the spec delivered.
- `Child issues`: list every child issue as `- #N <title>: <link to its closing comment>`. Do not copy child evidence; the link is the pointer to it.
- `Final verification`: record the integrated checks on the final HEAD as bullets of the form `` `<command>` on `<short sha>`: <result> ``, plus the code-review result.
- `Commits`: use the same linked-commit form as a work **Issue**.

```markdown
## Summary

<what the spec delivered>

## Child issues

- #N <title>: <link to its closing comment>
...

## Final verification

- `<command>` on `<short sha>`: <result>
- Code review: <result>

## Commits

- [<short sha>](<commit URL>) <subject>
```

Post the comment only after the self-check below passes. Post it before closing the issue.

### 6. Close the issue and report

Close only after the closing comment is posted successfully. Follow the tracker instructions for the closing action.

- On GitHub, post with `gh issue comment` first, then close with `gh issue close`. Do not use a form that drops the comment on an already-closed issue.
- On GitLab, post the note first, then close.
- On local markdown, tick the criteria in the issue file, append the closing comment under `## Comments`, and set `Status: closed`.

For any other tracker, follow its issue tracker instructions. If that tracker cannot keep a closing comment and an explicit closed state, say the standard cannot be applied and do not imitate it.

Report what landed: the closing commit, the criteria ticked (or the child issues rolled up), the closing comment, and the resulting issue state.

## One record and corrections

Typos and incorrect links are corrected by editing the same closing comment. New information discovered after closure is a follow-up comment. Removing a previously made claim must be visible as a correction; never silently edit a false or unsupported claim out of the record.

## Self-check before posting

Do not post or close until every applicable check passes:

- The issue is open, and this is a completed work **Issue** or spec, not a `wontfix`, duplicate, decision ticket, other closure reason, or pull-request auto-closure.
- The work is landed on the closing commit, and the landing gate did not fail.
- The work **Issue**'s criteria are quoted verbatim and in order; every verified criterion is ticked in the issue body, and no unverified criterion is ticked.
- Every criterion has its own evidence line with an observation and a result from the closing commit.
- Shared checks are repeated under every criterion they prove, with what each establishes.
- Verification names each command and its short SHA and result, and records the code-review result. Commits are linked.
- A spec has every child issue closed with a link to its closing comment, and the final integrated verification passed on the final HEAD. No spec criteria were invented.
- The comment uses the fixed heading order for its kind, has no second checklist, and is the only closing comment on the issue.
- The comment exists before the issue is closed.

This procedure and this self-check are the enforcement. Do not add a separate validator, runtime script, bot, or CI check that parses closing comments.
