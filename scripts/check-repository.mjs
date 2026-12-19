// Repository contract check for dsh-skills.
//
// Run through `npm test` or directly with
// `node scripts/check-repository.mjs [repository-root]`.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runRepositoryCheck } from "./repository-check/index.mjs";

const root = resolve(process.argv[2] ?? fileURLToPath(new URL("..", import.meta.url)));
const result = runRepositoryCheck(root);

if (result.failures.length > 0) {
  console.error(`Repository contract check failed with ${result.failures.length} problem(s):`);
  for (const failure of result.failures) console.error(`  - ${failure}`);
  process.exit(1);
}

console.log(result.summary);
