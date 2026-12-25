import { PROMOTED_BUCKETS } from "../../tests/helpers/catalog.mjs";
import { checkBundle } from "./bundle.mjs";
import { checkCatalogs } from "./catalogs.mjs";
import { createChecker } from "./context.mjs";
import { checkGovernance } from "./governance.mjs";
import { checkLinks } from "./links.mjs";
import { checkPackageManifest, readPackage } from "./package.mjs";
import { checkRelease } from "./release.mjs";
import { checkRetiredAndStale } from "./retired.mjs";
import { checkSkills } from "./skills.mjs";

export function runRepositoryCheck(root) {
  const ctx = createChecker(root);
  const pkg = readPackage(ctx);
  if (pkg !== undefined) {
    checkPackageManifest(ctx, pkg);
    checkBundle(ctx, pkg);
  }
  const skills = checkSkills(ctx);
  checkCatalogs(ctx, skills);
  checkLinks(ctx);
  checkGovernance(ctx, skills);
  checkRelease(ctx);
  checkRetiredAndStale(ctx);

  if (ctx.failures.length > 0) {
    return { failures: ctx.failures, summary: undefined };
  }

  const promoted = skills.filter((skill) => skill.bucket in PROMOTED_BUCKETS);
  const userInvoked = promoted.filter((skill) => !skill.modelInvocable).length;
  const modelInvoked = promoted.filter((skill) => skill.modelInvocable).length;
  return {
    failures: ctx.failures,
    summary: `Repository contract holds: ${promoted.length} promoted skills (${userInvoked} user-invoked, ${modelInvoked} model-invoked).`,
  };
}
