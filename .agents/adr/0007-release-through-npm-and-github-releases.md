# Release through npm and GitHub Releases with native DSH updates

`@herm1t/dsh-skills` is published to the public npm registry and recorded as a GitHub Release at the same Version. A Release uses two Release channels: the npm registry for installation and update, and GitHub Releases for the tag, the generated release notes, and the release record. Both channels carry one Version from the root `package.json`, and GitHub Releases keep no custom assets.

DSH 0.3.0-rc.4 offers its native update path only for a third-party bundle installed from a registry under its own package name. Its Plugins page shows no Versions section for a bundle installed from Git, a path, a link, or a tarball. The supported installation therefore becomes `dsh plugin --profile <profile> add @herm1t/dsh-skills`, and updating happens through the Plugins page. The README keeps local checkout installation for development and documents migration from the former Git install and from the unscoped package name by removing the old package and adding the npm package. The repository takes no dependency on a third-party update plugin.

Releases remain manual and pass through one Publish gate. After the gate, Publish pushes the release commit, pushes the `v<version>` tag, publishes the npm package, and creates the GitHub Release with generated notes. Preflight checks npm authentication and confirms that the Version is new to both npm and GitHub. A failure stops at the first failed step and reports the partial state; `/release` does not retry, resume, or roll back. Published npm Versions are immutable and are never unpublished or republished. A failure before npm publication stops the Release and the next attempt uses a new Version. When npm publication has already succeeded and only the GitHub Release is missing, the maintainer creates the missing GitHub Release for the existing tag without touching npm or rerunning `/release` for that Version.

The first npm publication is the next new Version after this decision. The existing `v2026.12.25` tag stays GitHub-only because its commit still carries `private: true`; publishing that Version would need different content from the tag or a rewritten tag. The recorded CalVer `YYYY.M.D` format stays valid for npm and for DSH's semver check.

## Considered Options

- **Keep the Git install and GitHub Releases as the only release channel**: dropped because DSH's native update does not cover Git-installed bundles, and the separate update plugin is an unwanted dependency.
- **Publish to npm but keep Git as the documented install channel**: rejected because a Git install would not receive native updates and users would need a manual reinstall again on every Version.
- **Publish to npm only and stop creating GitHub Releases**: rejected because the repository keeps GitHub Releases as the tag and release-notes record, and the maintainer asked for npm in addition to GitHub Releases.
- **Add GitHub Actions or trusted npm publishing**: rejected because Releases stay manual and the repository keeps no release automation.
- **Backfill `2026.12.25` to npm**: rejected because the tagged commit is private and the tag must not be rewritten.

## Consequences

- The root manifest is no longer private and publishes as a public scoped package. Repository checks require the npm publication setup, the npm install instructions, and the native update instructions, and no longer require the previous GitHub-only contract.
- README installation and updating instructions move from Git to npm. Existing Git installs and the unscoped package name migrate by removing the old package and adding the npm package.
- The release runbook records both Release channels, publishes to npm before creating the GitHub Release, verifies npm metadata and the native update path in a scratch profile, and handles the first npm Release separately.
- ADR 0006's note that the release channel was GitHub Releases only is replaced by this ADR's two-channel decision.
- Release notes remain only in the GitHub Release body. The repository stays public, and GitHub Release assets remain empty.
