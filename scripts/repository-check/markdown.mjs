import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

export function walkFiles(directory) {
  const skipped = new Set(["node_modules", ".git"]);
  const files = [];
  const visit = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        if (skipped.has(entry.name)) continue;
        visit(join(current, entry.name));
      } else if (entry.isFile()) {
        files.push(join(current, entry.name));
      }
    }
  };
  if (existsSync(directory)) visit(directory);
  return files;
}

export function nonFencedLines(text) {
  const lines = [];
  let fence = null;
  for (const line of text.split(/\r?\n/)) {
    const marker = line.match(/^\s*(```+|~~~+)/);
    if (marker !== null) {
      const kind = marker[1][0];
      if (fence === null) fence = kind;
      else if (kind === fence) fence = null;
      continue;
    }
    if (fence === null) lines.push(line);
  }
  return lines;
}

function stripCode(text) {
  return nonFencedLines(text).map((line) => line.replace(/`[^`\n]*`/g, "")).join("\n");
}

export function extractLinks(text) {
  const links = [];
  const pattern = /!?\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g;
  let match;
  while ((match = pattern.exec(stripCode(text))) !== null) {
    links.push(match[1]);
  }
  for (const line of nonFencedLines(text)) {
    const definition = line.match(/^\s{0,3}\[[^\]]+\]:\s*<?([^\s>]+)>?(?:\s+["'(].*)?$/);
    if (definition !== null) links.push(definition[1]);
  }
  return links;
}
