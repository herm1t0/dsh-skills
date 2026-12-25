import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { REQUIRED_RUNBOOK_HEADINGS } from "../../tests/helpers/release.mjs";
import { markdownSection, nonFencedLines } from "./markdown.mjs";
import { PACKAGE_NAME } from "./package.mjs";

const RUNBOOK = "docs/agents/releasing.md";
const AGENTS = "AGENTS.md";

export const RELEASE_RUNBOOK_COMMANDS = {
  Preflight: [
    `test "$(git branch --show-current)" = "main"`,
    `test -z "$(git status --porcelain)"`,
    `test "$(git rev-parse HEAD)" = "$(git ls-remote origin refs/heads/main | cut -f1)"`,
    "npm test",
    "gh release list --repo herm1t0/dsh-skills --limit 10",
    "git tag --list 'v*' --sort=-version:refname | head -n 10",
    `npm view ${PACKAGE_NAME} versions --json`,
    `npm view ${PACKAGE_NAME} dist-tags --json`,
    "npm whoami",
  ],
  "Version selection": [
    `VERSION="$(node -p "(() => { const d = new Date(); return d.getUTCFullYear() + '.' + (d.getUTCMonth() + 1) + '.' + d.getUTCDate(); })()")"`,
    `TAG="v$VERSION"`,
    `gh release view "$TAG" --repo herm1t0/dsh-skills`,
    `npm view "${PACKAGE_NAME}@$VERSION" version`,
  ],
  Prepare: [
    `npm pkg set version="$VERSION"`,
    "npm install --package-lock-only --ignore-scripts",
    "git diff -- package.json package-lock.json",
    "git add package.json package-lock.json",
    `git commit -m "Release $TAG"`,
    "npm test",
    "npm pack --dry-run",
    "git show --stat --oneline HEAD",
  ],
  Publish: [
    "git push origin main",
    `git tag -a "$TAG" -m "Release $TAG"`,
    `git push origin "$TAG"`,
    "npm publish --access public",
    `gh release create "$TAG" --repo herm1t0/dsh-skills --title "$TAG" --generate-notes`,
  ],
  Verify: [
    `gh release view "$TAG" --repo herm1t0/dsh-skills --json tagName,isDraft,isPrerelease,assets,url`,
    `npm view "${PACKAGE_NAME}@$VERSION" version dist-tags`,
    `dsh plugin --profile <scratch-profile> add "${PACKAGE_NAME}@<previous-version>"`,
    `dsh plugin --profile <scratch-profile> add "${PACKAGE_NAME}@$VERSION"`,
  ],
};

export const RELEASE_VERIFY_PHRASES = [
  "Versions section",
  "apply Update",
  "previous npm Version",
  "first npm Release",
  "registry-installed",
  "no update is offered",
];

export const RELEASE_FAILURE_RULES = [
  "Do not retry, resume, or roll back in the same run.",
  "For a failure before npm publication, the next attempt uses a new Version.",
  "When npm publication has already succeeded and only the GitHub Release is missing",
];

export const RELEASE_DO_NOT_RULES = [
  "Unpublish, republish, or rewrite a published npm Version.",
  "Publish a Pre-release or leave a draft as the final Release state.",
  "Publish more than one Final release for the same UTC date.",
  "Publish a backport or an older Version after a newer Release.",
  "Move, delete, or rewrite an existing tag or GitHub Release.",
  "Upload custom Release assets.",
  "Add GitHub Actions, changesets, a changelog, or a release helper.",
  "Rewrite the existing tags or the earlier SemVer history, including `v1.3.2`.",
  "Release automatically from a merge, CI, schedule, or other automatic path.",
  "Backfill `2026.12.25` or publish an npm Version that does not match the tag.",
  `Publish under a package name other than \`${PACKAGE_NAME}\`.`,
  "Continue after a failed Publish or Verify step by retrying, resuming, or rolling back, except the manual completion of a missing GitHub Release for an already-published npm Version described in Publish.",
];

export const RELEASE_REQUIRED_PHRASES = [
  "[ADR 0007](../../.agents/adr/0007-release-through-npm-and-github-releases.md)",
  "[the Versioning policy](./versioning.md)",
  "no GitHub Actions, changeset tooling, release helper, or custom Release assets",
  "Never publish a Pre-release",
  "at most one Final release",
  "Do not pass `--prerelease`, do not pass `--draft`",
  "npm registry and GitHub Releases",
];

export const RELEASE_FORBIDDEN_PHRASES = [
  "GitHub Releases only",
  "no npm publication",
  "Publish to npm or create an npm package placeholder",
];

function readRetained(ctx, rel) {
  const path = join(ctx.root, rel);
  if (!existsSync(path)) {
    ctx.fail(`${rel}: retained Release contract artifact is missing`);
    return undefined;
  }
  try {
    return readFileSync(path, "utf8");
  } catch (error) {
    ctx.fail(`${rel}: retained Release contract artifact cannot be read: ${error.message}`);
    return undefined;
  }
}

function levelTwoHeadings(markdown) {
  return nonFencedLines(markdown)
    .map((line) => line.match(/^##\s+(.+?)\s*$/)?.[1])
    .filter((heading) => heading !== undefined);
}

function readSection(ctx, runbook, heading) {
  const content = markdownSection(
    runbook,
    2,
    (candidate) => candidate === heading,
    { includeFenced: true },
  );
  if (content === undefined) {
    ctx.fail(`${RUNBOOK}: required section ## ${heading} is missing`);
  }
  return content;
}

export function checkRelease(ctx) {
  const runbook = readRetained(ctx, RUNBOOK);
  if (runbook !== undefined) {
    const headings = levelTwoHeadings(runbook);
    let cursor = -1;
    for (const heading of REQUIRED_RUNBOOK_HEADINGS) {
      const index = headings.indexOf(heading, cursor + 1);
      if (index === -1) {
        ctx.fail(`${RUNBOOK}: required section ## ${heading} must appear in order`);
      } else {
        cursor = index;
      }
    }

    const plan = markdownSection(runbook, 2, (heading) => heading === "Release plan");
    if (plan === undefined) {
      ctx.fail(`${RUNBOOK}: required section ## Release plan is missing`);
    } else {
      if (
        !plan.includes("**Versioned artifact:**") ||
        !plan.includes(`\`${PACKAGE_NAME}\``) ||
        !plan.includes("`package.json`") ||
        !plan.includes("`version`")
      ) {
        ctx.fail(`${RUNBOOK}: Release plan must record the Versioned artifact and its Version source`);
      }
      if (!/\*\*Target branch:\*\*\s*`main`/i.test(plan)) {
        ctx.fail(`${RUNBOOK}: Release plan target branch must be \`main\``);
      }
      if (!plan.includes("npm registry") || !plan.includes("GitHub Releases")) {
        ctx.fail(`${RUNBOOK}: Release plan must record the npm registry and GitHub Releases`);
      }
      if (
        !plan.includes("maintainer") ||
        !plan.includes("no merge, CI, schedule, or other automatic path starts it")
      ) {
        ctx.fail(`${RUNBOOK}: Release plan must record the manual trigger`);
      }
      if (!plan.includes("`host-generated`")) {
        ctx.fail(`${RUNBOOK}: Release plan must record the host-generated release-notes source`);
      }
    }

    for (const [heading, commands] of Object.entries(RELEASE_RUNBOOK_COMMANDS)) {
      const content = readSection(ctx, runbook, heading);
      if (content === undefined) continue;
      for (const command of commands) {
        if (!content.includes(command)) {
          ctx.fail(`${RUNBOOK}: ## ${heading} must keep the command "${command}"`);
        }
      }
    }

    const preflight = readSection(ctx, runbook, "Preflight");
    if (preflight !== undefined && !/first npm Release/i.test(preflight)) {
      ctx.fail(`${RUNBOOK}: ## Preflight must handle the first npm Release`);
    }

    const prepare = readSection(ctx, runbook, "Prepare");
    if (prepare !== undefined) {
      if (/\bgit push\b/.test(prepare)) {
        ctx.fail(`${RUNBOOK}: ## Prepare must not push`);
      }
      if (/\bnpm publish\b/.test(prepare)) {
        ctx.fail(`${RUNBOOK}: ## Prepare must not publish to npm`);
      }
      if (/\bgh release create\b/.test(prepare)) {
        ctx.fail(`${RUNBOOK}: ## Prepare must not publish`);
      }
    }

    const publish = readSection(ctx, runbook, "Publish");
    if (publish !== undefined) {
      let previous = -1;
      for (const command of RELEASE_RUNBOOK_COMMANDS.Publish) {
        const index = publish.indexOf(command);
        if (index === -1 || index <= previous) {
          ctx.fail(`${RUNBOOK}: ## Publish must push the commit and tag, publish to npm, then create the GitHub Release`);
          break;
        }
        previous = index;
      }
    }

    const verify = readSection(ctx, runbook, "Verify");
    if (verify !== undefined) {
      for (const phrase of RELEASE_VERIFY_PHRASES) {
        if (!verify.includes(phrase)) {
          ctx.fail(`${RUNBOOK}: ## Verify must include "${phrase}"`);
        }
      }
    }

    for (const phrase of RELEASE_REQUIRED_PHRASES) {
      if (!runbook.includes(phrase)) {
        ctx.fail(`${RUNBOOK}: must include "${phrase}"`);
      }
    }
    for (const phrase of RELEASE_FAILURE_RULES) {
      if (!runbook.includes(phrase)) {
        ctx.fail(`${RUNBOOK}: must include "${phrase}"`);
      }
    }

    const doNot = readSection(ctx, runbook, "Do not");
    if (doNot !== undefined) {
      for (const rule of RELEASE_DO_NOT_RULES) {
        if (!doNot.includes(rule)) {
          ctx.fail(`${RUNBOOK}: ## Do not must keep "${rule}"`);
        }
      }
    }

    for (const phrase of RELEASE_FORBIDDEN_PHRASES) {
      if (runbook.includes(phrase)) {
        ctx.fail(`${RUNBOOK}: must not include "${phrase}"`);
      }
    }
  }

  const agents = readRetained(ctx, AGENTS);
  if (agents !== undefined) {
    const releases = markdownSection(agents, 2, (heading) => heading === "Releases");
    if (releases === undefined) {
      ctx.fail(`${AGENTS}: must include a top-level ## Releases section`);
    } else {
      const required = [
        [/docs\/agents\/releasing\.md/, "point to the Release runbook"],
        [/npm registry and GitHub Releases/i, "state the npm registry and GitHub Releases Release channels"],
        [/same Version/i, "state that the tag, manifest, and npm package share one Version"],
        [/Publish gate/i, "name the Publish gate"],
        [/GitHub Actions/i, "state the GitHub Actions rule"],
      ];
      for (const [pattern, label] of required) {
        if (!pattern.test(releases)) {
          ctx.fail(`${AGENTS}: ## Releases must ${label}`);
        }
      }
      if (/GitHub Releases only/i.test(releases)) {
        ctx.fail(`${AGENTS}: ## Releases must not say GitHub Releases only`);
      }
      if (/no Release is published through npm/i.test(releases)) {
        ctx.fail(`${AGENTS}: ## Releases must not deny npm publication`);
      }
    }
  }
}
