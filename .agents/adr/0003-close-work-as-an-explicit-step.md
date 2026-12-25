# Close work as an explicit step

`/implement` ends with verified and reviewed commits on the current branch. It does not push, tick acceptance criteria, write a closing comment, or close the issue on its own. Closing completed work is an explicit step governed by the model-invoked `close-issue` skill and its canonical procedure. The user asks for it, or `/implement-spec` calls it at its finale; in both cases the procedure applies the repository's landing gate before it marks or closes anything.

The split keeps "implemented and verified" distinct from "landed and closed". Push policy, branch protection, and pull-request workflows belong to the repository, not to implementation. Making closure automatic would either bypass those rules or make `/implement` unusable where work lands through a pull request. A pull request that auto-closes its issues carries its evidence in the pull request body; an issue closing comment belongs to the explicit comment-then-close path.

## Considered Options

- **Close at the end of `/implement`**: rejected because it makes direct push and issue closure the default behavior of an implementation skill, regardless of the repository's landing policy.
- **Leave closure to ad hoc prompts**: rejected because the closing record then varies in structure, evidence, and markup from issue to issue.
- **A separate model-invoked `close-issue` skill**: chosen. A plain request to close loads the same canonical procedure as `/close-issue`, and `/implement-spec` can call it at the end.

## Consequences

- The closing comment's required structure, evidence rules, and tracker mechanics live in the closing procedure and the repository's issue tracker instructions, not in `/implement`.
- Only explicit closures of completed work use the closing comment. Triage closures, decision tickets, and pull-request auto-closure keep their own conventions.
- Adding the skill adds one model-invoked skill to the shipped catalog, while every promoted skill remains user-invocable.
