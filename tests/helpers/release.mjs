export const REQUIRED_RUNBOOK_SECTIONS = [
  "## Release plan",
  "## Preflight",
  "## Version selection",
  "## Prepare",
  "## Publish",
  "## Verify",
  "## Do not",
];

export const REQUIRED_RUNBOOK_HEADINGS = REQUIRED_RUNBOOK_SECTIONS.map(
  (section) => section.replace(/^##\s+/, ""),
);
