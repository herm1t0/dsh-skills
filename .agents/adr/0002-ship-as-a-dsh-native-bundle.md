# Ship as a DSH-only native bundle

**Partly superseded by [ADR 0005](./0005-release-through-github-releases.md):** the fork now publishes GitHub Releases as update signals, while Git remains the installation path and npm publication remains rejected. The native bundle shape and provider decisions below still apply.

`dsh-skills` targets only DeepSeek Harness 0.3.0-rc.4. The repository itself is a configuration-only native DSH bundle: `package.json` declares `dsh.bundle.patch` pointing at `cordis.patch.yml`, and that patch inserts one host-level filesystem skill provider alongside the base provider instead of replacing it. The provider uses a unique name (`dsh-skills`), disables its default filesystem roots, and receives two package-anchored absolute skill roots, `skills/engineering` and `skills/productivity`, from one `!!js` expression that resolves the package root once. Pointing at the shared `skills/` parent would fail because DSH discovery scans only one level deep; resolving from the installed package location keeps the paths valid from any working directory.

Adding a separate host-level provider, rather than overriding the base `skill-filesystem` row, matters because DSH Web disables the base host provider and its presets own scoped providers, while an added host-level provider contributes to every preset scope. The bundle has no runtime entry point, private provider, or runtime dependencies, and removing it leaves project-level, user-level, and DSH-bundled skills from other providers untouched. The 32 promoted skills in the two promoted buckets ship; the 11 non-promoted skills remain source-only in the repository.

## Considered Options

- **Manual copies into a DSH profile or skill directory**: rejected because installed files drift from the repository, every update is manual, and the user's own profile and existing skill copies would be mutated outside the plugin manager.
- **Symlink installation**: rejected because it is platform-dependent, still bypasses the plugin manager, and is not a managed bundle installation.
- **A custom runtime or private skill provider**: rejected because a native filesystem provider configured through the bundle patch already supplies the skills, so code would add another program to audit and maintain for no behavior gain.
- **Supporting other harnesses, or retaining upstream packaging, site documentation, and release automation**: rejected because the fork targets only DSH 0.3.0-rc.4, and those artifacts would carry stale instructions, metadata, and maintenance obligations.
- **Publishing to npm or maintaining a hosted distribution channel**: rejected because installation from a local checkout or Git through the standard DSH plugin manager is the only distribution promise.

## Consequences

- Shipped membership is bucket membership: adding or removing a skill in `engineering/` or `productivity/` changes the installed catalog without editing the patch.
- Shared plain reference documents live under `references/procedures` and ship as package files outside the skill roots; they are not additional skills.
- Removing or replacing the `dsh-skills` provider must not disable base filesystem or other providers.
- Compatibility is declared through `engines.dsh` for the installed 0.3.0-rc.4 harness.
- The accepted dependency policy for setup pointers stays in [ADR 0001](./0001-explicit-setup-pointer-only-for-hard-dependencies.md).
