# Preserve the DSH-only boundary when syncing upstream

The fork consumes changes from `mattpocock/skills`, but it ships only as a native DSH bundle. Upstream commits can contain content that the fork deliberately does not keep, including site documentation, release metadata, and packaging for other harnesses. Merging upstream solely for ancestry would silently restore those artifacts and break the repository contract.

When the fork syncs with upstream, it merges `upstream/main` into `main` to record that the history was reviewed. Conflict resolutions keep the fork's deletions and exclusions. The merge result accepts only content that fits the DSH-only boundary, such as an improvement to a skill that ships here. Content aimed at artifacts the fork does not carry stays out of the result, even when the upstream commit is recorded in ancestry. [ADR 0002](./0002-ship-as-a-dsh-native-bundle.md) defines that boundary.

## Considered Options

- **Cherry-pick only relevant commits**: rejected because the fork would still report as behind upstream after every relevant change was adopted, and each sync would require deciding which commits to port.
- **Merge upstream without resolving retired content**: rejected because it would restore artifacts the bundle deliberately removed and fail the repository contract.
- **Merge upstream and keep retired content out of the result**: chosen. History records the reviewed upstream point while the tree keeps the DSH-only boundary.
- **Rebase the fork onto upstream**: rejected because it would rewrite commits already published to `origin` without a need for linear history.

## Consequences

- A merge from upstream can be recorded while some upstream commits contribute nothing to the tree; this ADR explains that shape.
- Every upstream sync requires checking the merge result against the DSH-only boundary before committing it.
- Upstream changes that serve only retired artifacts stay out of the fork. Changes to shared skills are kept and merge normally.
- Repository checks continue to enforce the absence of retired paths.
