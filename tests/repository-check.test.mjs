import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { copyTree } from "../scripts/repository-check/copy-tree.mjs";

const repoRoot = fileURLToPath(new URL("..", import.meta.url));
const checkScript = join(repoRoot, "scripts", "check-repository.mjs");

function copyRepo() {
  const directory = mkdtempSync(join(tmpdir(), "dsh-skills-contract-"));
  copyTree(repoRoot, directory);
  return directory;
}

function runCheck(root, cwd = repoRoot) {
  return spawnSync(process.execPath, [checkScript, root], {
    cwd,
    encoding: "utf8",
    timeout: 120000,
  });
}

function mutateFile(root, path, mutate) {
  const file = join(root, path);
  writeFileSync(file, mutate(readFileSync(file, "utf8")), "utf8");
}

function runMutatedCheck(t, path, mutate) {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, path, mutate);
  return runCheck(root);
}

function setCustomSkillDirs(root, expression) {
  mutateFile(root, "cordis.patch.yml", (text) => {
    const lines = text.split(/\r?\n/);
    const index = lines.findIndex((line) => line.trimStart().startsWith("customSkillDirs:"));
    assert.notEqual(index, -1, "cordis.patch.yml must define customSkillDirs");
    lines[index] = `        customSkillDirs: !!js ${JSON.stringify(expression)}`;
    return lines.join("\n");
  });
}

function outputOf(result) {
  return `status: ${String(result.status)}\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`;
}

test("repository contract check passes on the current tree", () => {
  const result = runCheck(repoRoot);
  assert.equal(result.status, 0, `repository contract check failed:\n${outputOf(result)}`);
  assert.match(result.stdout, /32 promoted/i);
  assert.match(result.stdout, /20 user-invoked/i);
  assert.match(result.stdout, /12 model-invoked/i);
});

test("repository contract check rejects a missing fork-local glossary term", (t) => {
  const result = runMutatedCheck(t, "GLOSSARY.md", (text) =>
    text.replace("**Fork-local skill**", "**Local skill**"),
  );

  assert.equal(result.status, 1, `the check must reject a missing fork-local term:\n${outputOf(result)}`);
  assert.match(result.stderr, /GLOSSARY\.md/);
  assert.match(result.stderr, /Fork-local skill/);
});

test("repository contract check rejects a glossary definition that loses the fork-local origin rule", (t) => {
  const result = runMutatedCheck(t, "GLOSSARY.md", (text) =>
    text.replace(
      /A skill authored in this fork rather than inherited from the upstream repository\.[^\n]+/,
      "A skill kept in a promoted bucket.",
    ),
  );

  assert.equal(result.status, 1, `the check must reject an incorrect fork-local definition:\n${outputOf(result)}`);
  assert.match(result.stderr, /GLOSSARY\.md/);
  assert.match(result.stderr, /Fork-local skill definition/);
});

test("repository contract check rejects a missing fork-local README disclosure", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replace("### Fork-local skills", "### Local additions"),
  );

  assert.equal(result.status, 1, `the check must reject a missing fork-local disclosure:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /Fork-local/);
});

test("repository contract check accepts a reworded fork-local disclosure heading", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replace("### Fork-local skills", "### Fork-local provenance"),
  );

  assert.equal(result.status, 0, `a compliant disclosure heading must remain valid:\n${outputOf(result)}`);
});

test("repository contract check rejects a missing shipped fork-local skill in the README disclosure", (t) => {
  for (const name of ["close-issue", "prune", "release", "setup-release", "setup-versioning"]) {
    const result = runMutatedCheck(t, "README.md", (text) =>
      text.replace(`[${name}](./skills/engineering/${name}/SKILL.md)`, name),
    );

    assert.equal(
      result.status,
      1,
      `the check must reject an incomplete fork-local disclosure for ${name}:\n${outputOf(result)}`,
    );
    assert.match(result.stderr, /README\.md/);
    assert.match(result.stderr, new RegExp(name));
  }
});

test("repository contract check rejects missing or misattributed fork-local copyright or MIT in README", (t) => {
  for (const [label, mutate] of [
    ["Matt Pocock copyright", (text) => text.replace("Matt Pocock holds copyright", "The original author holds copyright")],
    ["herm1t copyright", (text) => text.replace("herm1t holds copyright", "The fork holds copyright")],
    ["MIT license", (text) => text.replace("[MIT license](./LICENSE)", "project license")],
    [
      "swapped copyright holders and exclusive license",
      (text) => text.replace(
        "Matt Pocock holds copyright in the original skills, and herm1t holds copyright in the fork-local skills. Both categories are licensed under the [MIT license](./LICENSE)",
        "herm1t holds copyright in the original skills, and Matt Pocock holds copyright in the fork-local skills. Only fork-local skills are licensed under the [MIT license](./LICENSE); original skills are not",
      ),
    ],
  ]) {
    const result = runMutatedCheck(t, "README.md", mutate);
    assert.equal(result.status, 1, `the check must reject ${label}:\n${outputOf(result)}`);
    assert.match(result.stderr, /README\.md/);
    assert.match(result.stderr, /Fork-local skills disclosure/);
  }
});

test("repository contract check accepts reworded fork-local attribution when the facts remain", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replace(
      "Matt Pocock holds copyright in the original skills, and herm1t holds copyright in the fork-local skills. Both categories are licensed under the [MIT license](./LICENSE)",
      "Matt Pocock owns copyright in the original skills. herm1t owns copyright in the fork-local skills. Both categories are available under MIT.",
    ),
  );

  assert.equal(result.status, 0, `a compliant attribution rewording must remain valid:\n${outputOf(result)}`);
});

test("repository contract check rejects missing provenance guidance", (t) => {
  const result = runMutatedCheck(t, "AGENTS.md", (text) =>
    text.replace("## Provenance", "## Origin notes"),
  );

  assert.equal(result.status, 1, `the check must reject missing provenance guidance:\n${outputOf(result)}`);
  assert.match(result.stderr, /AGENTS\.md/);
  assert.match(result.stderr, /provenance/i);
});

test("repository contract check rejects contradictory or incomplete provenance guidance", (t) => {
  for (const [label, mutate] of [
    [
      "DSH-only described as upstream-only membership",
      (text) => text.replace(
        "DSH-only is the supported-harness boundary, not an upstream-only membership rule.",
        "DSH-only is the supported-harness boundary and an upstream-only membership rule.",
      ),
    ],
    [
      "incorrect fork-local definition",
      (text) => text.replace(
        "A skill authored in this fork rather than inherited from the upstream repository is a **Fork-local skill**; editing an inherited skill does not make it fork-local.",
        "A **Fork-local skill** is inherited from upstream and any edited skill becomes fork-local.",
      ),
    ],
    [
      "negated README disclosure",
      (text) => text.replace(
        "Every shipped fork-local skill must be disclosed in a dedicated section near the top of the top-level `README.md`, with a link to its skill file.",
        "Shipped fork-local skills are not disclosed in `README.md`.",
      ),
    ],
    [
      "missing future-addition instruction",
      (text) => text.replace(" Add future shipped fork-local skills to that disclosure when they enter a promoted bucket.", ""),
    ],
    [
      "contradictory source-only rule",
      (text) => text.replace(
        "Source-only skills remain absent from the top-level `README.md`.",
        "Source-only skills may appear in the top-level `README.md`.",
      ),
    ],
  ]) {
    const result = runMutatedCheck(t, "AGENTS.md", mutate);
    assert.equal(result.status, 1, `the check must reject ${label}:\n${outputOf(result)}`);
    assert.match(result.stderr, /AGENTS\.md/);
    assert.match(result.stderr, /provenance/i);
  }
});

test("repository contract check accepts reworded provenance guidance when the rule remains", (t) => {
  const result = runMutatedCheck(t, "AGENTS.md", (text) =>
    text.replace(
      "DSH-only is the supported-harness boundary, not an upstream-only membership rule. A skill authored in this fork rather than inherited from the upstream repository is a **Fork-local skill**; editing an inherited skill does not make it fork-local. Every shipped fork-local skill must be disclosed in a dedicated section near the top of the top-level `README.md`, with a link to its skill file. Add future shipped fork-local skills to that disclosure when they enter a promoted bucket. Source-only skills remain absent from the top-level `README.md`.",
      "DSH-only sets the supported-harness boundary; it is not an upstream-only membership rule. A **Fork-local skill** is written in this fork, not inherited from upstream; adapting an inherited skill does not make it fork-local. Every shipped fork-local skill must be listed in the top-level `README.md` disclosure, with a link to its skill file. Include future shipped fork-local skills in that disclosure when they enter a promoted bucket. Source-only skills never appear in the top-level `README.md`.",
    ),
  );

  assert.equal(result.status, 0, `a compliant guidance rewording must remain valid:\n${outputOf(result)}`);
});

test("repository contract check rejects a package description that erases fork-local provenance", (t) => {
  const result = runMutatedCheck(t, "package.json", (text) => {
    const pkg = JSON.parse(text);
    pkg.description = "Matt Pocock's agent skills as a native DeepSeek Harness bundle";
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

  assert.equal(result.status, 1, `the check must reject exclusive upstream attribution in the package description:\n${outputOf(result)}`);
  assert.match(result.stderr, /package\.json/);
  assert.match(result.stderr, /description.*fork-local/i);
});

test("repository contract check rejects the unscoped package name", (t) => {
  const result = runMutatedCheck(t, "package.json", (text) => {
    const pkg = JSON.parse(text);
    pkg.name = "dsh-skills";
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

  assert.equal(result.status, 1, `the check must reject the unscoped package name:\n${outputOf(result)}`);
  assert.match(result.stderr, /package\.json/);
  assert.match(result.stderr, /@herm1t\/dsh-skills/);
});

test("repository contract check accepts a scoped package name and a date-based three-component Version", (t) => {
  const result = runMutatedCheck(t, "package.json", (text) => {
    const pkg = JSON.parse(text);
    pkg.version = "2026.12.24";
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

  assert.equal(result.status, 0, `a scoped package with a three-component CalVer Version must remain valid:\n${outputOf(result)}`);
});

test("repository contract check rejects a Version that is not three numeric components", (t) => {
  for (const [label, mutate] of [
    ["too few components", (pkg) => { pkg.version = "1.3"; }],
    ["too many components", (pkg) => { pkg.version = "1.3.2.4"; }],
    ["a non-numeric component", (pkg) => { pkg.version = "1.3.x"; }],
    ["a missing Version", (pkg) => { delete pkg.version; }],
  ]) {
    const root = copyRepo();
    t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
    mutateFile(root, "package.json", (text) => {
      const pkg = JSON.parse(text);
      mutate(pkg);
      return `${JSON.stringify(pkg, null, 2)}\n`;
    });

    const result = runCheck(root);
    assert.equal(result.status, 1, `the check must reject a Version with ${label}:\n${outputOf(result)}`);
    assert.match(result.stderr, /package\.json/);
    assert.match(result.stderr, /three numeric components/i);
  }
});

test("repository contract check rejects a private package manifest", (t) => {
  const result = runMutatedCheck(t, "package.json", (text) => {
    const pkg = JSON.parse(text);
    pkg.private = true;
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

  assert.equal(result.status, 1, `the check must reject a private package:\n${outputOf(result)}`);
  assert.match(result.stderr, /package\.json/);
  assert.match(result.stderr, /private|publishable/i);
});

test("repository contract check rejects a missing public publish configuration", (t) => {
  const result = runMutatedCheck(t, "package.json", (text) => {
    const pkg = JSON.parse(text);
    delete pkg.publishConfig;
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

  assert.equal(result.status, 1, `the check must reject a missing public publish configuration:\n${outputOf(result)}`);
  assert.match(result.stderr, /package\.json/);
  assert.match(result.stderr, /publishConfig|public/i);
});

test("repository contract check rejects root lifecycle scripts", (t) => {
  for (const script of [
    "preinstall",
    "install",
    "postinstall",
    "prepare",
    "prepublish",
    "prepublishOnly",
  ]) {
    const root = copyRepo();
    t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
    mutateFile(root, "package.json", (text) => {
      const pkg = JSON.parse(text);
      pkg.scripts = { ...pkg.scripts, [script]: "echo blocked" };
      return `${JSON.stringify(pkg, null, 2)}\n`;
    });

    const result = runCheck(root);
    assert.equal(result.status, 1, `the check must reject the root lifecycle script ${script}:\n${outputOf(result)}`);
    assert.match(result.stderr, /package\.json/);
    assert.match(result.stderr, /lifecycle/i);
    assert.match(result.stderr, new RegExp(script));
  }
});

test("repository contract check rejects missing or altered license attribution", (t) => {
  for (const [label, mutate] of [
    ["fork-local copyright", (text) => text.replace(/^Copyright \(c\) 2026 herm1t\r?\n/m, "")],
    ["upstream copyright", (text) => text.replace("Copyright (c) 2026 Matt Pocock", "Copyright (c) 2026 Someone Else")],
    ["MIT license text", (text) => text.replace("MIT License", "Other License")],
    ["truncated license body", (text) => text.replace(/The above copyright notice[\s\S]*$/, "")],
  ]) {
    const result = runMutatedCheck(t, "LICENSE", mutate);
    assert.equal(result.status, 1, `the check must reject missing or altered ${label}:\n${outputOf(result)}`);
    assert.match(result.stderr, /LICENSE/);
    assert.match(result.stderr, /MIT license text and copyright attribution/);
  }
});

test("repository contract check rejects runtime dependencies in the package manifest", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "package.json", (text) => {
    const pkg = JSON.parse(text);
    pkg.dependencies = { "left-pad": "1.3.0" };
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject a runtime dependency:\n${outputOf(result)}`);
  assert.match(result.stderr, /package\.json/);
  assert.match(result.stderr, /dependencies/);
});

test("repository contract check rejects a private runtime entry point and non-promoted shipping roots", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "package.json", (text) => {
    const pkg = JSON.parse(text);
    pkg.main = "index.js";
    pkg.files.push("skills/misc");
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject private runtime code and extra shipping roots:\n${outputOf(result)}`);
  assert.match(result.stderr, /package\.json/);
  assert.match(result.stderr, /main/);
  assert.match(result.stderr, /skills\/misc|promoted skill roots/);
});

test("repository contract check rejects an open-ended DSH engine range", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "package.json", (text) => {
    const pkg = JSON.parse(text);
    pkg.engines.dsh = ">=0.3.0-rc.4";
    return `${JSON.stringify(pkg, null, 2)}\n`;
  });

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject an engine range that admits unsupported DSH versions:\n${outputOf(result)}`);
  assert.match(result.stderr, /engines\.dsh/);
  assert.match(result.stderr, /\^0\.3\.0-rc\.4/);
});

test("repository contract check rejects bundle wiring that keeps default roots enabled", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "cordis.patch.yml", (text) =>
    text.replace("includeDefaultRoots: false", "includeDefaultRoots: true"),
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject enabled default roots:\n${outputOf(result)}`);
  assert.match(result.stderr, /cordis\.patch\.yml/);
  assert.match(result.stderr, /includeDefaultRoots/);
});

test("repository contract check rejects overriding the base filesystem provider", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "cordis.patch.yml", (text) => `${text}\n- id: skill-filesystem\n  disabled: true\n`);

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject overriding the base provider:\n${outputOf(result)}`);
  assert.match(result.stderr, /cordis\.patch\.yml/);
  assert.match(result.stderr, /insert|override|disable/i);
});

test("repository contract check rejects a custom skill root that is not package-anchored", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  setCustomSkillDirs(
    root,
    "[process.getBuiltinModule('node:path').join(process.cwd(), 'skills', 'engineering'), process.getBuiltinModule('node:path').join(process.cwd(), 'skills', 'productivity')]",
  );

  const result = runCheck(root, root);
  assert.equal(result.status, 1, `the check must reject cwd-relative skill roots even when run from the checkout:\n${outputOf(result)}`);
  assert.match(result.stderr, /cordis\.patch\.yml/);
  assert.match(result.stderr, /customSkillDirs\[0\]/);
});

test("repository contract check rejects relative package roots", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  setCustomSkillDirs(
    root,
    "['node_modules/@herm1t/dsh-skills/skills/engineering', 'node_modules/@herm1t/dsh-skills/skills/productivity']",
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject relative skill roots:\n${outputOf(result)}`);
  assert.match(result.stderr, /customSkillDirs\[0\]/);
  assert.match(result.stderr, /absolute/);
});

test("repository contract check rejects absolute roots outside the installed package", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  setCustomSkillDirs(
    root,
    JSON.stringify([
      join(repoRoot, "skills", "engineering"),
      join(repoRoot, "skills", "productivity"),
    ]),
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject checkout paths outside the installed package:\n${outputOf(result)}`);
  assert.match(result.stderr, /customSkillDirs\[0\]/);
  assert.match(result.stderr, /package-anchored|installed package/i);
});

test("repository contract check accepts the two package-anchored skill roots in either order", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "cordis.patch.yml", (text) => {
    const updated = text.replace(/(return \[)([\s\S]*?)(\];)/, (_, start, body, end) => {
      const swapped = body
        .replaceAll("'engineering'", "'__SWAPPED_BUCKET__'")
        .replaceAll("'productivity'", "'engineering'")
        .replaceAll("'__SWAPPED_BUCKET__'", "'productivity'");
      return `${start}${swapped}${end}`;
    });
    assert.notEqual(updated, text, "the patch must resolve both roots from one return list");
    return updated;
  });

  const result = runCheck(root);
  assert.equal(result.status, 0, `the check must not require a fixed root order:\n${outputOf(result)}`);
});

test("repository contract check rejects unsupported frontmatter fields such as argument-hint", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "skills/productivity/wait-what/SKILL.md", (text) =>
    text.replace(/^---\r?\n/, "---\nargument-hint: [topic]\n"),
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject argument-hint:\n${outputOf(result)}`);
  assert.match(result.stderr, /wait-what[\\/]SKILL\.md/);
  assert.match(result.stderr, /argument-hint/);
});

test("repository contract check rejects legacy invocation keys with the canonical replacement", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "skills/engineering/tdd/SKILL.md", (text) =>
    text.replace(/^---\r?\n/, "---\ndisableModelInvocation: true\nmodelInvocable: true\n"),
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject legacy invocation keys:\n${outputOf(result)}`);
  assert.match(result.stderr, /tdd[\\/]SKILL\.md/);
  assert.match(result.stderr, /disableModelInvocation/);
  assert.match(result.stderr, /disable-model-invocation/);
  assert.match(result.stderr, /omit both invocation controls/);
});

test("repository contract check rejects descriptions over DSH's 500-character catalog limit", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "skills/engineering/tdd/SKILL.md", (text) =>
    text.replace(/^description:.*$/m, `description: ${"x".repeat(501)}`),
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject an overlong description:\n${outputOf(result)}`);
  assert.match(result.stderr, /tdd[\\/]SKILL\.md/);
  assert.match(result.stderr, /500/);
});

test("repository contract check scopes the 500-character catalog limit to model-visible skills", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "skills/productivity/wait-what/SKILL.md", (text) =>
    text.replace(/^description:.*$/m, `description: ${"x".repeat(501)}`),
  );

  const result = runCheck(root);
  assert.equal(result.status, 0, `a human-facing user-invoked description is not capped by the model catalog limit:\n${outputOf(result)}`);
});

test("repository contract check rejects a removed or renamed promoted skill", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  renameSync(join(root, "skills", "engineering", "tdd"), join(root, "skills", "engineering", "tdd-renamed"));
  mutateFile(root, "skills/engineering/tdd-renamed/SKILL.md", (text) =>
    text.replace(/^name: tdd$/m, "name: tdd-renamed"),
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject a renamed promoted skill:\n${outputOf(result)}`);
  assert.match(result.stderr, /"tdd"/);
  assert.match(result.stderr, /tdd-renamed/);
});

test("repository contract check rejects a promoted skill that changes its invocation profile", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "skills/engineering/ask-matt/SKILL.md", (text) =>
    text.replace(/^disable-model-invocation: true\r?\n/m, ""),
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject a user-invoked skill becoming model-visible:\n${outputOf(result)}`);
  assert.match(result.stderr, /ask-matt[\\/]SKILL\.md/);
  assert.match(result.stderr, /disable-model-invocation|user-invoked/);
});

test("repository contract check rejects a non-promoted skill leaking into a promoted bucket", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  cpSync(
    join(root, "skills", "misc", "scaffold-exercises"),
    join(root, "skills", "productivity", "scaffold-exercises"),
    { recursive: true },
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject a non-promoted skill shipping:\n${outputOf(result)}`);
  assert.match(result.stderr, /scaffold-exercises/);
  assert.match(result.stderr, /unexpected|promoted|shipped/i);
});

test("repository contract check rejects catalog membership and grouping drift", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "README.md", (text) =>
    text
      .replace(/^- \*\*\[tdd\]\(.*\r?\n/m, "")
      .replace("## User-invoked\n", "## User-invoked\n\n- **[ea](./skills/in-progress/ea/SKILL.md)**: Source-only leak.\n"),
  );
  mutateFile(root, "skills/productivity/README.md", (text) =>
    text.replace(/^- \*\*\[teach\]\(.*\r?\n/m, ""),
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject catalog drift:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /tdd/);
  assert.match(result.stderr, /ea/);
  assert.match(result.stderr, /skills\/productivity\/README\.md/);
  assert.match(result.stderr, /teach/);
});

test("repository contract check rejects top-level catalog description drift", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replace(
      "- **[tdd](./skills/engineering/tdd/SKILL.md)**: Test-driven development with a red-green-refactor loop. Builds features or fixes bugs one vertical slice at a time.",
      "- **[tdd](./skills/engineering/tdd/SKILL.md)**: Different description.",
    ),
  );

  assert.equal(result.status, 1, `the check must reject description drift:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /description/);
  assert.match(result.stderr, /tdd/);
});

test("repository contract check rejects broken relative links", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "AGENTS.md", (text) =>
    text.replaceAll("./.agents/invocation.md", "./.agents/missing-invocation.md"),
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject a broken relative link:\n${outputOf(result)}`);
  assert.match(result.stderr, /AGENTS\.md/);
  assert.match(result.stderr, /missing-invocation\.md/);
});

test("repository contract check rejects broken reference-style relative links", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "AGENTS.md", (text) =>
    `${text}\nA [broken reference][missing-target].\n\n[missing-target]: ./does-not-exist.md\n`,
  );

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject a broken reference-style link:\n${outputOf(result)}`);
  assert.match(result.stderr, /AGENTS\.md/);
  assert.match(result.stderr, /does-not-exist\.md/);
});

test("repository contract check rejects a README that omits npm installation", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replaceAll(
      "dsh plugin --profile <profile> add @herm1t/dsh-skills",
      "dsh plugin --profile <profile> add other-package",
    ),
  );

  assert.equal(result.status, 1, `the check must reject a README without npm installation:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /npm installation|@herm1t\/dsh-skills/i);
});

test("repository contract check rejects a README that omits local installation", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replaceAll(
      "dsh plugin --profile <profile> add ./dsh-skills",
      "dsh plugin --profile <profile> add ./other-checkout",
    ),
  );

  assert.equal(result.status, 1, `the check must reject a README without local installation:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /local checkout|local installation/i);
});

test("repository contract check rejects a README without an Updating section", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replace("## Updating", "## Notes"),
  );

  assert.equal(result.status, 1, `the check must reject a README without an Updating section:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /Updating/i);
});

test("repository contract check rejects a README that omits Native update guidance", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replaceAll("Plugins", "Settings"),
  );

  assert.equal(result.status, 1, `the check must reject a README without Native update guidance:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /Updating|Plugins|Versions|Update/i);
});

test("repository contract check rejects a README that states there is no npm package", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    `${text}\nThere is no npm package for this repository.\n`,
  );

  assert.equal(result.status, 1, `the check must reject a no-npm statement:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /no npm package/i);
});

test("repository contract check rejects a README that omits the migration from the Git and unscoped installs", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replace(
      "dsh plugin --profile <profile> remove dsh-skills",
      "dsh plugin --profile <profile> remove old-package",
    ),
  );

  assert.equal(result.status, 1, `the check must reject a README without the old unscoped migration:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /migration|dsh-skills/i);
});

test("repository contract check accepts a README that no longer presents Git as an install channel", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replaceAll("github:herm1t0/dsh-skills", "the old Git install"),
  );

  assert.equal(result.status, 0, `the check must not require the Git install spec:\n${outputOf(result)}`);
});

test("repository contract check rejects a README whose npm install appears only in migration", (t) => {
  const result = runMutatedCheck(t, "README.md", (text) =>
    text.replace(
      /### From npm\r?\n\r?\n```sh\r?\ndsh plugin --profile <profile> add @herm1t\/dsh-skills\r?\n```\r?\n\r?\nTo install a specific Version, append `@<version>`\.\r?\n\r?\n/,
      "",
    ),
  );

  assert.equal(result.status, 1, `the check must reject a README without a From npm section:\n${outputOf(result)}`);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /From npm/i);
});

test("repository contract check rejects a Release runbook without the npm Release channel", (t) => {
  const result = runMutatedCheck(t, "docs/agents/releasing.md", (text) =>
    text.replace(
      "**Release channel:** the npm registry, and GitHub Releases on `herm1t0/dsh-skills`",
      "**Release channel:** GitHub Releases on `herm1t0/dsh-skills`",
    ),
  );

  assert.equal(result.status, 1, `the check must reject a Release plan without npm:\n${outputOf(result)}`);
  assert.match(result.stderr, /docs\/agents\/releasing\.md/);
  assert.match(result.stderr, /Release plan|npm registry|Release channel/i);
});

test("repository contract check rejects a Release runbook without npm authentication", (t) => {
  const result = runMutatedCheck(t, "docs/agents/releasing.md", (text) =>
    text.replace("   npm whoami\n", ""),
  );

  assert.equal(result.status, 1, `the check must reject a Release runbook without npm authentication:\n${outputOf(result)}`);
  assert.match(result.stderr, /docs\/agents\/releasing\.md/);
  assert.match(result.stderr, /npm whoami|Preflight/i);
});

test("repository contract check rejects a Release runbook without the npm tarball check", (t) => {
  const result = runMutatedCheck(t, "docs/agents/releasing.md", (text) =>
    text.replace("   npm pack --dry-run\n", ""),
  );

  assert.equal(result.status, 1, `the check must reject a Release runbook without npm pack --dry-run:\n${outputOf(result)}`);
  assert.match(result.stderr, /docs\/agents\/releasing\.md/);
  assert.match(result.stderr, /npm pack --dry-run|Prepare/i);
});

test("repository contract check rejects a Release runbook without npm publication", (t) => {
  const result = runMutatedCheck(t, "docs/agents/releasing.md", (text) =>
    text.replace("   npm publish --access public\n", ""),
  );

  assert.equal(result.status, 1, `the check must reject a Release runbook without npm publication:\n${outputOf(result)}`);
  assert.match(result.stderr, /docs\/agents\/releasing\.md/);
  assert.match(result.stderr, /npm publish|Publish/i);
});

test("repository contract check rejects a Release runbook that creates the GitHub Release before npm publication", (t) => {
  const result = runMutatedCheck(t, "docs/agents/releasing.md", (text) =>
    text
      .replace("   npm publish --access public\n", "   __SWAP_NPM_PUBLISH__\n")
      .replace(
        '   gh release create "$TAG" --repo herm1t0/dsh-skills --title "$TAG" --generate-notes\n',
        "   npm publish --access public\n",
      )
      .replace(
        "   __SWAP_NPM_PUBLISH__\n",
        '   gh release create "$TAG" --repo herm1t0/dsh-skills --title "$TAG" --generate-notes\n',
      ),
  );

  assert.equal(result.status, 1, `the check must reject a GitHub Release created before npm publication:\n${outputOf(result)}`);
  assert.match(result.stderr, /docs\/agents\/releasing\.md/);
  assert.match(result.stderr, /publish to npm, then create the GitHub Release|Publish/i);
});

test("repository contract check rejects a Release runbook without the Native update verification", (t) => {
  const result = runMutatedCheck(t, "docs/agents/releasing.md", (text) =>
    text.replace(
      '   dsh plugin --profile <scratch-profile> add "@herm1t/dsh-skills@<previous-version>"\n',
      "",
    ),
  );

  assert.equal(result.status, 1, `the check must reject a Release runbook without Native update verification:\n${outputOf(result)}`);
  assert.match(result.stderr, /docs\/agents\/releasing\.md/);
  assert.match(result.stderr, /previous-version|Verify|Native update/i);
});

test("repository contract check rejects a Release runbook without the first npm Release case", (t) => {
  const result = runMutatedCheck(t, "docs/agents/releasing.md", (text) =>
    text.replaceAll("first npm Release", "first Release"),
  );

  assert.equal(result.status, 1, `the check must reject a Release runbook without the first npm Release case:\n${outputOf(result)}`);
  assert.match(result.stderr, /docs\/agents\/releasing\.md/);
  assert.match(result.stderr, /first npm Release/i);
});

test("repository contract check rejects a Release runbook without the npm publication failure rule", (t) => {
  const result = runMutatedCheck(t, "docs/agents/releasing.md", (text) =>
    text.replace(
      " When npm publication has already succeeded and only the GitHub Release is missing, the maintainer creates the missing GitHub Release for the existing tag without touching npm or rerunning `/release` for that Version.",
      "",
    ),
  );

  assert.equal(result.status, 1, `the check must reject a Release runbook without the npm failure rule:\n${outputOf(result)}`);
  assert.match(result.stderr, /docs\/agents\/releasing\.md/);
  assert.match(result.stderr, /missing GitHub Release|npm publication/i);
});

test("repository contract check rejects a Release runbook without the npm Do not rule", (t) => {
  const result = runMutatedCheck(t, "docs/agents/releasing.md", (text) =>
    text.replace("- Unpublish, republish, or rewrite a published npm Version.\n", ""),
  );

  assert.equal(result.status, 1, `the check must reject a Release runbook without the npm Do not rule:\n${outputOf(result)}`);
  assert.match(result.stderr, /docs\/agents\/releasing\.md/);
  assert.match(result.stderr, /Do not|Unpublish, republish/i);
});

test("repository contract check rejects an outdated Releases pointer", (t) => {
  const result = runMutatedCheck(t, "AGENTS.md", (text) =>
    text.replace("through the npm registry and GitHub Releases", "through GitHub Releases only"),
  );

  assert.equal(result.status, 1, `the check must reject an outdated Releases pointer:\n${outputOf(result)}`);
  assert.match(result.stderr, /AGENTS\.md/);
  assert.match(result.stderr, /Releases|npm registry|GitHub Releases/i);
});

test("repository contract check rejects missing or altered governance and attribution", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  writeFileSync(join(root, "LICENSE"), "All rights reserved.\n", "utf8");
  rmSync(join(root, ".agents", "adr", "0002-ship-as-a-dsh-native-bundle.md"), { force: true });
  writeFileSync(join(root, "GLOSSARY.md"), "# Glossary\n", "utf8");
  rmSync(join(root, "skills", "engineering", "pr", "CREDITS.md"), { force: true });
  mutateFile(root, "docs/agents/triage-labels.md", (text) => text.replaceAll("wontfix", "later"));
  writeFileSync(join(root, "README.md"), "# dsh-skills\n", "utf8");

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject missing governance:\n${outputOf(result)}`);
  assert.match(result.stderr, /LICENSE/);
  assert.match(result.stderr, /0002-ship-as-a-dsh-native-bundle\.md/);
  assert.match(result.stderr, /GLOSSARY\.md/);
  assert.match(result.stderr, /CREDITS\.md/);
  assert.match(result.stderr, /triage-labels\.md/);
  assert.match(result.stderr, /wontfix/);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /provenance|attribution/i);
});

test("repository contract check rejects stale skill totals in governance files", (t) => {
  for (const [label, path, mutate, expected] of [
    [
      "invocation guidance",
      ".agents/invocation.md",
      (text) =>
        text
          .replace("20 user-invoked skills", "19 user-invoked skills")
          .replace("32 promoted skills", "31 promoted skills"),
      /\.agents\/invocation\.md/,
    ],
    [
      "ADR 0002",
      ".agents/adr/0002-ship-as-a-dsh-native-bundle.md",
      (text) => text.replace("32 promoted skills", "31 promoted skills"),
      /0002-ship-as-a-dsh-native-bundle\.md/,
    ],
    [
      "GLOSSARY",
      "GLOSSARY.md",
      (text) => text.replace("32 promoted skills", "31 promoted skills"),
      /GLOSSARY\.md/,
    ],
    [
      "AGENTS guidance",
      "AGENTS.md",
      (text) => text.replace("32 promoted skills", "31 promoted skills"),
      /AGENTS\.md/,
    ],
  ]) {
    const result = runMutatedCheck(t, path, mutate);
    assert.equal(result.status, 1, `the check must reject stale ${label} totals:\n${outputOf(result)}`);
    assert.match(result.stderr, expected);
  }
});

test("repository contract check rejects stale harness artifacts and references", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mkdirSync(join(root, ".claude-plugin"), { recursive: true });
  writeFileSync(join(root, ".claude-plugin", "plugin.json"), "{}\n", "utf8");
  mkdirSync(join(root, "skills", "engineering", "tdd", "agents"), { recursive: true });
  writeFileSync(join(root, "skills", "engineering", "tdd", "agents", "openai.yaml"), "\n", "utf8");
  mutateFile(root, "README.md", (text) =>
    `${text}\nOld setup: run /clear, use the Skill tool, claude plugin install, or npx skills add. See claude-handoff.\n`,
  );
  mutateFile(root, "scripts/list-skills.sh", (text) => `${text}\n# legacy claude-handoff /clear claude plugin install .claude/skills\n`);

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject stale artifacts and references:\n${outputOf(result)}`);
  assert.match(result.stderr, /\.claude-plugin/);
  assert.match(result.stderr, /openai\.yaml/);
  assert.match(result.stderr, /README\.md/);
  assert.match(result.stderr, /\/clear/);
  assert.match(result.stderr, /Skill tool/);
  assert.match(result.stderr, /claude-handoff/);
  assert.match(result.stderr, /claude plugin|npx skills|install/i);
  assert.match(result.stderr, /scripts\/list-skills\.sh/);
});

test("repository contract check rejects em-dashes in repository prose", (t) => {
  const root = copyRepo();
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 }));
  mutateFile(root, "AGENTS.md", (text) => `${text}\nA \u2014 B\n`);

  const result = runCheck(root);
  assert.equal(result.status, 1, `the check must reject em-dashes:\n${outputOf(result)}`);
  assert.match(result.stderr, /AGENTS\.md/);
  assert.match(result.stderr, /em-dash/i);
});
