export function createChecker(root) {
  const failures = [];

  function fail(message) {
    failures.push(message);
  }

  function check(condition, message) {
    if (!condition) fail(message);
    return Boolean(condition);
  }

  return { root, failures, fail, check };
}
