// Documents for people never become instructions for Agents: no file an Agent can see
// (everything under product/) links to or names the Product documentation, the Adoption
// guide or the Roadmap.

import type { FileEntry, Finding } from "./snapshot.ts";

const DOCUMENTS_FOR_PEOPLE = [
  { name: "docs/how-it-works/", pattern: /docs\/how-it-works(?![\w-])/ },
  { name: "docs/adoption/", pattern: /docs\/adoption(?![\w-])/ },
  { name: "docs/roadmap.md", pattern: /docs\/roadmap\.md/ },
];

export function checkDocumentsForPeople(files: readonly FileEntry[]): Finding[] {
  const findings: Finding[] = [];
  for (const file of files) {
    if (!file.path.startsWith("product/")) continue;
    for (const doc of DOCUMENTS_FOR_PEOPLE) {
      if (doc.pattern.test(file.text)) {
        findings.push({
          path: file.path,
          rule: "documents-for-people",
          message: `names ${doc.name}, a document for people that no Agent may be pointed at`,
        });
      }
    }
  }
  return findings;
}
