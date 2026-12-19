import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { bucketSkillNames, repoRoot } from "./helpers/skills.mjs";

test("retired upstream scaffolding is gone and governance remains", () => {
  for (const retired of [
    ".agents/adr/0002-ship-as-a-claude-code-plugin.md",
    ".agents/install-block.md",
    ".agents/writing-docs.md",
    ".changeset",
    ".claude-plugin",
    ".github",
    ".out-of-scope",
    "CHANGELOG.md",
    "CONTRIBUTING.md",
    "SCOPE.md",
    "docs/engineering",
    "docs/productivity",
    "scripts/link-skills.sh",
    "scripts/sync-plugin-version.mjs",
  ]) {
    assert.equal(
      existsSync(join(repoRoot, retired)),
      false,
      `retired upstream artifact ${retired} must be removed`,
    );
  }

  const skillBuckets = readdirSync(join(repoRoot, "skills"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  for (const bucket of skillBuckets) {
    for (const name of bucketSkillNames(bucket)) {
      const metadata = join(repoRoot, "skills", bucket, name, "agents", "openai.yaml");
      assert.equal(existsSync(metadata), false, `${bucket}/${name} still has Codex UI metadata`);
    }
  }

  for (const kept of [
    ".agents/adr/0001-explicit-setup-pointer-only-for-hard-dependencies.md",
    ".agents/invocation.md",
    "docs/agents/triage-labels.md",
    "LICENSE",
    "skills/engineering/pr/CREDITS.md",
  ]) {
    assert.equal(
      existsSync(join(repoRoot, kept)),
      true,
      `retained governance artifact ${kept} must stay`,
    );
  }

  const triage = readFileSync(join(repoRoot, "docs", "agents", "triage-labels.md"), "utf8");
  assert.doesNotMatch(triage, /SCOPE\.md/, "triage labels must not point at the removed scope policy");
});
