# Release through GitHub Releases without npm

The fork publishes `@herm1t/dsh-skills` as a native DSH bundle through GitHub Releases only. A GitHub Release is the update signal for `dsh-update-checker`, which reads the installed `package.json.version`, queries the latest non-prerelease GitHub Release, and downloads the tag's source tree. It does not read release assets. The package is never published to npm. Installation stays a Git install through the DSH plugin manager.

The package name becomes `@herm1t/dsh-skills`. The unscoped name `dsh-skills` exists on npm under another owner, and `dsh-update-checker` compares npm and GitHub versions by package name. A higher unrelated npm version could therefore be selected as an update. The npm account `herm1t` owns the `@herm1t` scope, which keeps the new name out of another owner's reach.

Releases are created manually by the maintainer at chosen moments, not by GitHub Actions. Each release has a tag `v<version>` on a commit whose root `package.json` carries the same version and the name `@herm1t/dsh-skills`, plus a published GitHub Release object with auto-generated release notes. Release versions increase over time. The fork does not publish a backport of an older line after a newer release, because GitHub's latest-release endpoint returns the most recent release by creation date and would hide the newer version. Pre-releases are not used. The repository keeps its retired release automation and changelog artifacts absent.

The Versioning scheme is chosen through `/setup-versioning` and recorded in `docs/agents/versioning.md`. The Version source is the root `package.json` `version` field, and the tag is derived from it. This ADR fixes the release channel and process. [ADR 0002](./0002-ship-as-a-dsh-native-bundle.md) records the native bundle shape.

## Considered Options

- **Publishing to npm**: rejected because the fork has no npm distribution promise, the package is private, and the unscoped name is owned by another project on npm.
- **No hosted release signal or release notes** (the earlier stance): rejected because `dsh-update-checker` needs a published GitHub Release as its update signal, while installation stays on Git; release notes now live only in the GitHub Release body.
- **GitHub Releases with a custom tarball asset**: rejected because `dsh-update-checker` ignores assets and installs the tag's source archive.
- **GitHub Actions release workflow**: rejected for now because the update checker needs a published Release, not automation; the repository retires `.github` workflows, and a manual release keeps the version and notes under maintainer control.
- **Keeping the unscoped `dsh-skills` name**: rejected because the update checker would compare the fork against an unrelated npm package and could offer that package as an update.
- **A single install-and-release channel**: rejected because installation stays a Git install through the DSH plugin manager; the GitHub Release is the version publication and update signal, not a separate installation format.

## Consequences

- Release tags are `v<version>`. `dsh-update-checker` accepts only a three-component version, so the recorded Versioning scheme must produce `MAJOR.MINOR.PATCH` or `YYYY.M.D`.
- The existing tags and earlier SemVer history, including `v1.3.2`, remain unchanged. The first GitHub Release under the CalVer policy uses its release date as its Version.
- The repository checks continue to forbid GitHub workflow files, changeset configuration, changelog files, and the retired changeset scripts and dependencies.
- README install instructions, the package manifest, and repository checks must use the scoped package name. The repository name and the provider name `dsh-skills` do not change.
- The repository stays public. `dsh-update-checker` downloads the tag archive without credentials.
- Release notes live only in the GitHub Release body. `dsh-update-checker` shows the first 600 characters.
