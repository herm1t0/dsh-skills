# Release runbook

This runbook is the maintainer procedure for releasing `@herm1t/dsh-skills` through the npm registry and GitHub Releases. [ADR 0007](../../.agents/adr/0007-release-through-npm-and-github-releases.md) fixes the two Release channels and [the Versioning policy](./versioning.md) fixes the Versioning scheme. Releases are started manually by the maintainer. The repository has no GitHub Actions, changeset tooling, release helper, or custom Release assets.

## Release plan

- **Versioned artifact:** `@herm1t/dsh-skills` at the repository root, with its Version in the root `package.json` `version` field.
- **Target branch:** `main`
- **Release channel:** the npm registry, and GitHub Releases on `herm1t0/dsh-skills` using the tag pushed to `origin`.
- **Manual trigger:** The maintainer starts the Release manually; no merge, CI, schedule, or other automatic path starts it.
- **Release-notes source:** `host-generated`

## Preflight

Decide to release a batch of merged work from `main`. Every Release is a Final release. Never publish a Pre-release, a backport, or a Version older than the latest Release, and never publish an older line after a newer Release.

The tag `v<version>`, the root `package.json`, and the published npm package must carry the same Version, and the manifest name must be `@herm1t/dsh-skills`. The root manifest must not be private and must record public access in its publish configuration.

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

3. Review existing Releases, tags, and npm publications:

   ```sh
   gh release list --repo herm1t0/dsh-skills --limit 10
   git tag --list 'v*' --sort=-version:refname | head -n 10
   npm view @herm1t/dsh-skills versions --json
   npm view @herm1t/dsh-skills dist-tags --json
   ```

   The new Version must be later than the latest Release, tag, and published npm Version. Before the first npm Release, the package lookups fail with not found; treat that as no published npm Version and continue. Stop on any other failure or if the new Version is not later.

4. Check npm authentication:

   ```sh
   npm whoami
   ```

   The command must print the maintainer's npm account. Stop if it fails; log in outside the Release and rerun.

## Version selection

Use the recorded Versioning policy in [the Versioning policy](./versioning.md) for the Versioning scheme, Version source, tag format, date format, CalVer date timezone, and Pre-release convention. The command below computes the next Version for the currently recorded timezone and date format:

```sh
VERSION="$(node -p "(() => { const d = new Date(); return d.getUTCFullYear() + '.' + (d.getUTCMonth() + 1) + '.' + d.getUTCDate(); })()")"
TAG="v$VERSION"
printf '%s\n' "$VERSION" "$TAG"
```

A given date in the recorded CalVer timezone carries at most one Final release. If a Release, tag, or published npm Version already uses that date, wait until the next date in that timezone. The Version must be newer than the latest Release, tag, and published npm Version.

Carry `VERSION` and `TAG` through Prepare, Publish, and Verify. Confirm that neither the local nor the remote tag exists, that the Release does not exist, and that the Version is not published to npm:

```sh
git tag --list "$TAG"
git ls-remote --tags origin "refs/tags/$TAG"
gh release view "$TAG" --repo herm1t0/dsh-skills
npm view "@herm1t/dsh-skills@$VERSION" version
```

The local and remote tag listings must be empty, the Release lookup must fail with not found, and the npm Version lookup must fail with not found. Stop if any exists.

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

4. Show the npm tarball contents and the plan and diff for the Publish gate:

   ```sh
   npm pack --dry-run
   git show --stat --oneline HEAD
   git diff HEAD^ HEAD -- package.json package-lock.json
   ```

   Confirm that the tarball contains `cordis.patch.yml`, `references`, both promoted skill roots, `README.md`, and `LICENSE`, and no unshipped skill bucket. Note the target commit, tarball contents, and changed files for the gate.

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

3. Publish the npm package:

   ```sh
   npm publish --access public
   ```

   The package publishes as the public `@herm1t/dsh-skills` package with the default `latest` dist-tag. Publish from the tagged release commit.

4. Publish the GitHub Release without custom assets:

   ```sh
   gh release create "$TAG" --repo herm1t0/dsh-skills --title "$TAG" --generate-notes
   ```

   Do not pass `--prerelease`, do not pass `--draft`, and do not pass any asset paths. The Release body carries the generated release notes.

5. Stop at the first failed command and report the exact partial state. Do not retry, resume, or roll back in the same run. Do not move, delete, or rewrite a tag, GitHub Release, or published npm Version. For a failure before npm publication, the next attempt uses a new Version. When npm publication has already succeeded and only the GitHub Release is missing, the maintainer creates the missing GitHub Release for the existing tag without touching npm or rerunning `/release` for that Version.

## Verify

1. Verify the published GitHub Release:

   ```sh
   gh release view "$TAG" --repo herm1t0/dsh-skills --json tagName,isDraft,isPrerelease,assets,url
   ```

   The Release must be published and not a Pre-release, its tag must equal `$TAG`, and its assets must be empty.

2. Verify the npm publication:

   ```sh
   npm view "@herm1t/dsh-skills@$VERSION" version dist-tags
   ```

   The Version must be published and the `latest` dist-tag must point to it.

3. Check the Native update path after the Release. For a Release after the first npm Release, install the previous npm Version in a scratch DSH Web profile:

   ```sh
   dsh plugin --profile <scratch-profile> add "@herm1t/dsh-skills@<previous-version>"
   ```

   Start DSH with that scratch profile, open the Plugins page for `@herm1t/dsh-skills`, confirm that the Versions section offers the new Version, and apply Update. Confirm that the installed Version becomes `$VERSION`.

   For the first npm Release, there is no previous npm Version. Install the new Version in a scratch DSH Web profile:

   ```sh
   dsh plugin --profile <scratch-profile> add "@herm1t/dsh-skills@$VERSION"
   ```

   Start DSH with that scratch profile and open the Plugins page for `@herm1t/dsh-skills`. Confirm that it is recognized as a registry-installed bundle and that no update is offered.

4. Stop at the first failed verification and report the exact partial state. Do not retry, resume, or roll back. Do not move, delete, or rewrite a tag, GitHub Release, or npm Version. Fix forward with a new Version.

## Do not

- Unpublish, republish, or rewrite a published npm Version.
- Publish a Pre-release or leave a draft as the final Release state.
- Publish more than one Final release for the same UTC date.
- Publish a backport or an older Version after a newer Release.
- Move, delete, or rewrite an existing tag or GitHub Release.
- Upload custom Release assets.
- Add GitHub Actions, changesets, a changelog, or a release helper.
- Rewrite the existing tags or the earlier SemVer history, including `v1.3.2`.
- Release automatically from a merge, CI, schedule, or other automatic path.
- Backfill `2026.12.25` or publish an npm Version that does not match the tag.
- Publish under a package name other than `@herm1t/dsh-skills`.
- Continue after a failed Publish or Verify step by retrying, resuming, or rolling back, except the manual completion of a missing GitHub Release for an already-published npm Version described in Publish.
