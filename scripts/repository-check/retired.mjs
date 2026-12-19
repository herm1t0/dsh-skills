import { existsSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { walkFiles } from "./markdown.mjs";

const RETIRED_PATHS = [
  ".agents/adr/0002-ship-as-a-claude-code-plugin.md",
  ".agents/install-block.md",
  ".agents/writing-docs.md",
  ".changeset",
  ".claude-plugin",
  ".github",
  ".out-of-scope",
  "CHANGELOG.md",
  "CLAUDE.md",
  "CONTRIBUTING.md",
  "SCOPE.md",
  "docs/engineering",
  "docs/productivity",
  "scripts/check-frontmatter.mjs",
  "scripts/link-skills.sh",
  "scripts/sync-plugin-version.mjs",
  "skills/in-progress/claude-handoff",
  "skills/misc/git-guardrails-claude-code",
];

const STALE_REFERENCES = [
  { pattern: /\/clear\b/, label: "the removed /clear command" },
  {
    pattern: /\/compact\s+[^\s`"'|]/,
    label: "arguments passed to /compact (it takes no arguments)",
  },
  { pattern: /\bSkill tool\b/, label: "the old capitalized Skill tool wording" },
  { pattern: /\bargument-hint\b/i, label: "ignored argument-hint metadata" },
  {
    pattern: /\b(?:claude|codex|copilot) plugin\b|\bgemini skills install\b|\bnpx skills\b|skills\.sh/i,
    label: "a stale non-DSH install command",
  },
  {
    pattern: /\.(?:claude|codex|gemini|cursor)\/skills|\.claude-plugin|\.changeset\b/,
    label: "a stale harness path or removed artifact",
  },
  {
    pattern: /\b(?:claude-handoff|git-guardrails-claude-code)\b/,
    label: "a removed or renamed skill name",
  },
  {
    pattern: /\bclaude --bg\b|\bclaude agents\b/,
    label: "a stale non-DSH background command",
  },
  {
    pattern: /\.agents\/install-block\.md|\.agents\/writing-docs\.md|docs\/engineering\/|docs\/productivity\//,
    label: "a retired documentation path",
  },
  {
    pattern: /(?<!OUT-OF-)SCOPE\.md\b|\blink-skills\.sh\b|\bsync-plugin-version\b/,
    label: "a retired upstream script or policy",
  },
  { pattern: /\bnewsletter\b|shields\.io/i, label: "removed upstream marketing" },
];

export function checkRetiredAndStale(ctx) {
  for (const retired of RETIRED_PATHS) {
    if (existsSync(join(ctx.root, retired))) {
      ctx.fail(`${retired}: retired upstream artifact must be removed`);
    }
  }

  for (const file of walkFiles(join(ctx.root, "skills"))) {
    const rel = relative(ctx.root, file).split(sep).join("/");
    if (/(^|\/)agents\/openai\.yaml$/.test(rel)) {
      ctx.fail(`${rel}: Codex UI metadata must be removed`);
    }
  }

  const activeFiles = walkFiles(ctx.root).filter((file) => {
    const rel = relative(ctx.root, file).split(sep).join("/");
    return (
      rel !== "package-lock.json" &&
      rel !== "scripts/check-repository.mjs" &&
      !rel.startsWith("scripts/repository-check/") &&
      !rel.startsWith("tests/")
    );
  });

  for (const file of activeFiles) {
    const rel = relative(ctx.root, file).split(sep).join("/");
    const promotedMarkdown =
      (rel.startsWith("skills/engineering/") || rel.startsWith("skills/productivity/")) &&
      file.endsWith(".md");
    const text = readFileSync(file, "utf8");
    for (const [index, line] of text.split(/\r?\n/).entries()) {
      for (const { pattern, label } of STALE_REFERENCES) {
        const match = line.match(pattern);
        if (match !== null) {
          ctx.fail(`${rel}:${index + 1}: contains ${label} (${JSON.stringify(match[0])})`);
        }
      }
      if (promotedMarkdown) {
        if (/\bsubagent_fork\b/.test(line)) {
          ctx.fail(`${rel}:${index + 1}: promoted skills must use the fresh-context subagent tool, not subagent_fork`);
        }
        if (/\bforeground\b/i.test(line)) {
          ctx.fail(`${rel}:${index + 1}: promoted skills must describe asynchronous subagent delegation, not foreground execution`);
        }
      }
    }
  }

  for (const file of walkFiles(ctx.root)) {
    const rel = relative(ctx.root, file).split(sep).join("/");
    if (rel === "package-lock.json") continue;
    const text = readFileSync(file, "utf8");
    if (text.includes("\u2014")) {
      ctx.fail(`${rel}: contains an em-dash (U+2014); repository prose forbids em-dashes`);
    }
  }
}
