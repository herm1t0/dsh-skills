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

function scanLines(text) {
  const lines = [];
  let fence = null;
  for (const line of text.split(/\r?\n/)) {
    const marker = line.match(/^\s*(```+|~~~+)/);
    if (marker !== null) {
      const kind = marker[1][0];
      if (fence === null) fence = kind;
      else if (kind === fence) fence = null;
      lines.push({ text: line, fenced: true });
      continue;
    }
    lines.push({ text: line, fenced: fence !== null });
  }
  return lines;
}

export function nonFencedLines(text) {
  return scanLines(text)
    .filter((line) => !line.fenced)
    .map((line) => line.text);
}

export function markdownSection(text, level, headingMatches, { includeFenced = false } = {}) {
  const lines = scanLines(text);
  const headingPattern = new RegExp(`^#{${level}}\\s+(.+?)\\s*$`);
  const nextSectionPattern = new RegExp(`^#{1,${level}}\\s`);
  const start = lines.findIndex((line) => {
    if (line.fenced) return false;
    const match = line.text.match(headingPattern);
    return match !== null && headingMatches(match[1]);
  });
  if (start === -1) return undefined;
  const relativeEnd = lines
    .slice(start + 1)
    .findIndex((line) => !line.fenced && nextSectionPattern.test(line.text));
  const end = relativeEnd === -1 ? lines.length : start + 1 + relativeEnd;
  return lines
    .slice(start + 1, end)
    .filter((line) => includeFenced || !line.fenced)
    .map((line) => line.text)
    .join("\n");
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
