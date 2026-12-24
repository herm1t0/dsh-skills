# Release runbook

This runbook is the maintainer procedure for releasing `@herm1t/dsh-skills` through GitHub Releases only. [ADR 0005](../../.agents/adr/0005-release-through-github-releases.md) fixes the channel and [the Versioning policy](./versioning.md) fixes the Versioning scheme. Releases are created manually; the repository has no GitHub Actions, changeset tooling, release helper, npm publication, or custom Release assets.

## Preflight

Decide to release a batch of merged work from `main`. Every Release is a Final release. Never publish a Pre-release, a backport, or a Version older than the latest Release, and never publish an older line after a newer Release.

The tag `v<version>` and the root `package.json` must carry the same Version, and the manifest name must be `@herm1t/dsh-skills`.

1. Start from a clean `main` that matches the remote:

   ```sh
   git switch main
   git pull --ff-only origin main
   test -z "$(git status --porcelain)"
   ```

   If any file is listed by the cleanliness check, stop and resolve it before continuing.

2. Run the full test suite:

   ```sh
   npm test
   ```

   The Release must not be prepared unless every check passes.

3. Review the existing Releases and tags:

   ```sh
   gh release list --repo herm1t0/dsh-skills --limit 10
   git tag --list 'v*' --sort=-version:refname | head -n 10
   ```

   The new Version must be later than the latest Release and tag. Choose the current UTC date in `YYYY.M.D` form without leading zeros:

   ```sh
   VERSION="$(node -p "(() => { const d = new Date(); return d.getUTCFullYear() + '.' + (d.getUTCMonth() + 1) + '.' + d.getUTCDate(); })()")"
   TAG="v$VERSION"
   printf '%s\n' "$VERSION" "$TAG"
   ```

   At most one Final release may use a given UTC date. If a Release or tag already uses that date, wait until the next UTC date.

4. Confirm that the tag and Release do not already exist:

   ```sh
   git tag --list "$TAG"
   git ls-remote --tags origin "refs/tags/$TAG"
   gh release view "$TAG" --repo herm1t0/dsh-skills
   ```

   The local tag listing and remote tag lookup must be empty, and the Release lookup must fail with not found. Stop if either exists.

5. Set the Version in the root manifest and sync the lockfile:

   ```sh
   npm pkg set version="$VERSION"
   npm install --package-lock-only --ignore-scripts
   git diff -- package.json package-lock.json
   ```

   Confirm that `package.json` and `package-lock.json` both carry the name `@herm1t/dsh-skills` and Version `$VERSION`. Stop if either file differs.

6. Commit the Version bump on `main`:

   ```sh
   git add package.json package-lock.json
   git commit -m "Release $TAG"
   test -z "$(git status --porcelain)"
   git push origin main
   ```

7. Verify the release commit before tagging:

   ```sh
   npm test
   test -z "$(git status --porcelain)"
   ```

   The full suite must pass again on the commit that will be tagged.

8. Tag the release commit and push the tag:

   ```sh
   git tag -a "$TAG" -m "Release $TAG"
   git push origin "$TAG"
   test "$(git rev-parse "$TAG^{commit}")" = "$(git rev-parse HEAD)"
   ```

   Confirm that the tag resolves to the release commit on `main` before publishing.

9. Publish the GitHub Release without custom assets:

   ```sh
   gh release create "$TAG" --repo herm1t0/dsh-skills --title "$TAG" --generate-notes
   ```

   Do not pass `--prerelease`, do not pass `--draft`, and do not pass any asset paths. The Release body carries the generated release notes.

10. Verify the published Release:

   ```sh
   gh release view "$TAG" --repo herm1t0/dsh-skills --json tagName,isDraft,isPrerelease,assets,url
   ```

   The Release must be published and not a Pre-release, its tag must equal `$TAG`, and its assets must be empty.

11. Check the update path after the Release. In a scratch DSH Web profile with `dsh-update-checker` installed and enabled, install an older scoped package state. For a later Release, use the previous scoped Release tag. For the first Release, use the commit on `main` immediately before the Release commit, because the earlier SemVer tags predate the scoped bundle:

    ```sh
    dsh plugin --profile <scratch-profile> add github:herm1t0/dsh-skills#<older-scoped-ref>
    ```

    Start DSH and confirm that `dsh-update-checker` offers the new Version from the published GitHub Release. If the check fails, do not move or delete the tag or Release; fix forward with a new Version.

## Do not

- Publish to npm or create an npm package placeholder.
- Publish a Pre-release or leave a draft as the final Release state.
- Publish more than one Final release for the same UTC date.
- Publish a backport or an older Version after a newer Release.
- Move, delete, or rewrite an existing tag or Release.
- Upload custom Release assets.
- Add GitHub Actions, changesets, a changelog, or a release helper.
- Rewrite the existing tags or the earlier SemVer history, including `v1.3.2`.
