import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve, sep } from "node:path";
import { extractLinks, walkFiles } from "./markdown.mjs";

export function checkLinks(ctx) {
  for (const file of walkFiles(ctx.root)) {
    if (!file.endsWith(".md")) continue;
    const rel = relative(ctx.root, file).split(sep).join("/");
    const text = readFileSync(file, "utf8");
    for (const target of extractLinks(text)) {
      if (/^[a-z][a-z0-9+.-]*:/i.test(target) || target.startsWith("#")) continue;
      const pathPart = target.split("#")[0].split("?")[0];
      if (pathPart === "") continue;
      let decoded = pathPart;
      try {
        decoded = decodeURIComponent(pathPart);
      } catch {
        // Keep the encoded spelling so the failure names what the author wrote.
      }
      const resolved = resolve(dirname(file), decoded);
      const fromRoot = relative(ctx.root, resolved);
      if (fromRoot.startsWith("..") || /^[A-Za-z]:/.test(fromRoot) || fromRoot.startsWith(sep)) {
        ctx.fail(`${rel}: relative link "${target}" escapes the repository`);
        continue;
      }
      if (!existsSync(resolved)) {
        ctx.fail(`${rel}: relative link "${target}" does not resolve to an existing path`);
      }
    }
  }
}
