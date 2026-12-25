# Release runbook

This runbook is the maintainer procedure for releasing `@herm1t/dsh-skills` through GitHub Releases only. [ADR 0005](../../.agents/adr/0005-release-through-github-releases.md) fixes the channel and [the Versioning policy](./versioning.md) fixes the Versioning scheme. Releases are started manually by the maintainer. The repository has no GitHub Actions, changeset tooling, release helper, npm publication, or custom Release assets.

## Release plan

- **Versioned artifact:** `@herm1t/dsh-skills` at the repository root, with its Version in the root `package.json` `version` field.
- **Target branch:** `main`
- **Release channel:** GitHub Releases on `herm1t0/dsh-skills`, using the tag pushed to `origin`.
- **Manual trigger:** The maintainer starts the Release manually; no merge, CI, schedule, or other automatic path starts it.
- **Release-notes source:** `host-generated`

## Preflight

Decide to release a batch of merged work from `main`. Every Release is a Final release. Never publish a Pre-release, a backport, or a Version older than the latest Release, and never publish an older line after a newer Release.

The tag `v<version>` and the root `package.json` must carry the same Version, and the manifest name must be `@herm1t/dsh-skills`.

1. Start from a clean `main` that matches the remote:

   ```sh
   test "$(git branch --show-current)" = "main"
   test -z "$(git status --porcelain)"
   test "$(git rev-parse HEAD)" = "$(git ls-remote origin refs/heads/main | cut -f1)"
   ```

   If any command fails, stop. If you are not on `main`, or `HEAD` differs from the remote `main`, resolve that outside `/release` and rerun; do not prepare a Release from a different branch or commit.

2. Run the full test suite:

   ```sh
   npm test
   ```

   Stop if any check fails.

3. Review existing Releases and tags:

   ```sh
   gh release list --repo herm1t0/dsh-skills --limit 10
   git tag --list 'v*' --sort=-version:refname | head -n 10
   ```

   The new Version must be later than the latest Release and tag. Stop if it is not.

## Version selection

Use the recorded Versioning policy in [the Versioning policy](./versioning.md) for the Versioning scheme, Version source, tag format, date format, CalVer date timezone, and Pre-release convention. The command below computes the next Version for the currently recorded timezone and date format:

```sh
VERSION="$(node -p "(() => { const d = new Date(); return d.getUTCFullYear() + '.' + (d.getUTCMonth() + 1) + '.' + d.getUTCDate(); })()")"
TAG="v$VERSION"
printf '%s\n' "$VERSION" "$TAG"
```

A given date in the recorded CalVer timezone carries at most one Final release. If a Release or tag already uses that date, wait until the next date in that timezone. The Version must be newer than the latest Release and tag.

Carry `VERSION` and `TAG` through Prepare, Publish, and Verify. Confirm that neither the local nor the remote tag exists and that the Release does not exist:

```sh
git tag --list "$TAG"
git ls-remote --tags origin "refs/tags/$TAG"
gh release view "$TAG" --repo herm1t0/dsh-skills
```

The local and remote tag listings must be empty, and the Release lookup must fail with not found. Stop if either exists.

## Prepare

Prepare changes the repository locally only. Do not push, tag, or publish in this section.

1. Set the Version in the root manifest and sync the lockfile:

   ```sh
   npm pkg set version="$VERSION"
   npm install --package-lock-only --ignore-scripts
   git diff -- package.json package-lock.json
   ```

   Confirm that `package.json` and `package-lock.json` both carry the name `@herm1t/dsh-skills` and the Version `$VERSION`. Stop if either file differs.

2. Commit the Version bump on `main`:

   ```sh
   git add package.json package-lock.json
   git commit -m "Release $TAG"
   test -z "$(git status --porcelain)"
   ```

3. Verify the release commit before tagging:

   ```sh
   npm test
   ```

   The full suite must pass again on the commit that will be tagged. Stop if it fails.

4. Build the plan and diff for the Publish gate:

   ```sh
   git show --stat --oneline HEAD
   git diff HEAD^ HEAD -- package.json package-lock.json
   ```

   Note the target commit and changed files for the gate.

## Publish

Run these commands only after the maintainer confirms the Publish gate.

1. Push the release commit:

   ```sh
   git push origin main
   test "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)"
   ```

2. Tag the release commit and push the tag:

   ```sh
   git tag -a "$TAG" -m "Release $TAG"
   git push origin "$TAG"
   test "$(git rev-parse "$TAG^{commit}")" = "$(git rev-parse HEAD)"
   ```

   Confirm that the tag resolves to the release commit on `main` before publishing.

3. Publish the GitHub Release without custom assets:

   ```sh
   gh release create "$TAG" --repo herm1t0/dsh-skills --title "$TAG" --generate-notes
   ```

   Do not pass `--prerelease`, do not pass `--draft`, and do not pass any asset paths. The Release body carries the generated release notes.

4. Stop at the first failed command and report the exact partial state. Do not retry, resume, or roll back. Do not move, delete, or rewrite a tag or Release. Fix forward with a new Version.

## Verify

1. Verify the published Release:

   ```sh
   gh release view "$TAG" --repo herm1t0/dsh-skills --json tagName,isDraft,isPrerelease,assets,url
   ```

   The Release must be published and not a Pre-release, its tag must equal `$TAG`, and its assets must be empty.

2. Check the update path after the Release. In a scratch DSH Web profile with `dsh-update-checker` installed and enabled, install an older scoped package state. For a later Release, use the previous scoped Release tag. For the first Release, use the commit on `main` immediately before the Release commit, because the earlier SemVer tags predate the scoped bundle:

   ```sh
   dsh plugin --profile <scratch-profile> add github:herm1t0/dsh-skills#<older-scoped-ref>
   ```

   Start DSH and confirm that `dsh-update-checker` offers the new Version from the published GitHub Release. If the check fails, do not move or delete the tag or Release; fix forward with a new Version.

3. Stop at the first failed verification and report the exact partial state. Do not retry, resume, or roll back.

## Do not

- Publish to npm or create an npm package placeholder.
- Publish a Pre-release or leave a draft as the final Release state.
- Publish more than one Final release for the same UTC date.
- Publish a backport or an older Version after a newer Release.
- Move, delete, or rewrite an existing tag or Release.
- Upload custom Release assets.
- Add GitHub Actions, changesets, a changelog, or a release helper.
- Rewrite the existing tags or the earlier SemVer history, including `v1.3.2`.
- Release automatically from a merge, CI, schedule, or other automatic path.
- Continue after a failed Publish or Verify step by retrying, resuming, or rolling back.
