# Target only DSH 0.4.0-rc.1

`@herm1t/dsh-skills` targets only DeepSeek Harness 0.4.0-rc.1 through `engines.dsh: ^0.4.0-rc.1`. The range admits later 0.4.0 prereleases, the 0.4.0 final release, and 0.4.x, so the bundle stays on the same line when the final release ships. Support for DSH 0.3.0-rc.5 ends with Version 2026.12.26. The transition needs no runtime code because the skill filesystem provider configuration and the skill invocation semantics are unchanged in 0.4.0-rc.1.

## Considered Options

- **Support both DSH 0.3.0-rc.5 and 0.4.0-rc.1 with `^0.3.0-rc.5 || ^0.4.0-rc.1` and test both lines**: rejected because a configuration-only bundle gains no coverage worth a doubled probe matrix, and the maintainer runs one DSH installation at a time.
- **Wait for the 0.4.0 final release and declare `^0.4.0`**: rejected because `^0.4.0-rc.1` already covers the final release, and preparation happens against the running release candidate.
- **Allow runtime code if 0.4.0-rc.1 requires adaptation**: rejected because the configuration-only native bundle shape is a fixed boundary; an incompatibility stops the transition and returns to a decision.

## Consequences

- `package.json` declares `engines.dsh: ^0.4.0-rc.1`; the manifest compatibility test accepts 0.4.0-rc.1 and 0.4.0 and rejects 0.5.0 and 0.3.0-rc.5.
- The repository checks and the deterministic DSH probes target DSH 0.4.0-rc.1 rather than 0.3.0-rc.5.
- The README records the supported DSH line, the last bundle Version for 0.3.0-rc.5, and the order: upgrade DSH first, then the bundle.
- [ADR 0002](./0002-ship-as-a-dsh-native-bundle.md) records the native-bundle shape without a DSH version and points here for the supported line.
