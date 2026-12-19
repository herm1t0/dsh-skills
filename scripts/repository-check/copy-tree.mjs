import { cpSync } from "node:fs";
import { relative, sep } from "node:path";

const DEFAULT_EXCLUDES = new Set(["node_modules", ".git"]);

export function copyTree(source, target) {
  cpSync(source, target, {
    recursive: true,
    filter(src) {
      const rel = relative(source, src);
      if (rel === "") return true;
      return !DEFAULT_EXCLUDES.has(rel.split(sep)[0]);
    },
  });
}
