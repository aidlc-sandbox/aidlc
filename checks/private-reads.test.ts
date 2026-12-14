import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPrivateReads } from "./private-reads.ts";

const CHECKOUT = "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1";
const MINT = "actions/create-github-app-token@f418cff399f7aef4c2f0ad47e25ca7a6abbdd6fc";

function workflow(steps: string, path = ".github/workflows/reads.yml") {
  return {
    path,
    text: `name: reads
on: workflow_call
permissions: {}
jobs:
  read:
    runs-on: ubuntu-latest
    environment: agent
    permissions:
      contents: read
    steps:
${steps}`,
  };
}

function rules(steps: string, path?: string): string[] {
  return checkPrivateReads([workflow(steps, path)]).map((f) => f.rule);
}

test("a checkout of another repository with a narrowed App token passes", () => {
  assert.deepEqual(
    rules(`      - id: reference-token
        uses: ${MINT}
        with:
          client-id: \${{ secrets.AGENT_CLIENT_ID }}
          private-key: \${{ secrets.AGENT_PRIVATE_KEY }}
          owner: \${{ github.repository_owner }}
          repositories: reference
          permission-contents: read
      - uses: ${CHECKOUT}
        with:
          repository: \${{ steps.pin.outputs.repository }}
          token: \${{ steps.reference-token.outputs.token }}
          persist-credentials: false
`),
    [],
  );
});

test("a checkout of another repository with no token is refused", () => {
  assert.deepEqual(
    rules(`      - uses: ${CHECKOUT}
        with:
          repository: \${{ inputs.delivery }}
          persist-credentials: false
`),
    ["cross-repository-checkout"],
  );
});

test("a checkout of another repository with the workflow's own token is refused", () => {
  assert.deepEqual(
    rules(`      - uses: ${CHECKOUT}
        with:
          repository: owner/reference
          token: \${{ github.token }}
      - uses: ${CHECKOUT}
        with:
          repository: owner/target
          token: \${{ secrets.GH_AW_GITHUB_TOKEN || secrets.GITHUB_TOKEN }}
`),
    ["cross-repository-checkout", "cross-repository-checkout"],
  );
});

test("checkouts of the workflow's own repository and of the home repository need no token", () => {
  assert.deepEqual(
    rules(`      - uses: ${CHECKOUT}
        with:
          persist-credentials: false
      - uses: ${CHECKOUT}
        with:
          repository: \${{ github.repository }}
      - uses: ${CHECKOUT}
        with:
          repository: \${{ job.workflow_repository }}
          ref: \${{ job.workflow_sha }}
`),
    [],
  );
});

test("the workflow's token handed to a Product script that reads another repository is refused", () => {
  assert.deepEqual(
    rules(`      - name: Validate the request
        env:
          GH_TOKEN: \${{ github.token }}
        run: node product/scripts/scope.ts plan "$RUNNER_TEMP/plan.json"
`),
    ["workflow-token-for-another-repository"],
  );
});

test("the workflow's token set on the job or the workflow is refused all the same", () => {
  const file = workflow(`      - run: node home/product/scripts/provisioning.ts plan .delivery .reference plan.json
`);
  const job = { ...file, text: file.text.replace("    environment: agent\n", "    environment: agent\n    env:\n      GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}\n") };
  const whole = { ...file, text: file.text.replace("permissions: {}\n", "permissions: {}\nenv:\n  GH_TOKEN: ${{ github.token }}\n") };
  assert.deepEqual(checkPrivateReads([job, whole]).map((f) => f.rule), ["workflow-token-for-another-repository", "workflow-token-for-another-repository"]);
});

test("the workflow's token passes for the script that reads only its own repository, and for no script", () => {
  assert.deepEqual(
    rules(`      - env:
          GH_TOKEN: \${{ github.token }}
        run: node product/scripts/stub-dispatches.ts
      - env:
          GH_TOKEN: \${{ github.token }}
        run: gh aw --version
      - env:
          GH_TOKEN: \${{ steps.read-token.outputs.token }}
        run: node product/scripts/scope.ts plan plan.json
`),
    [],
  );
});

test("skeleton workflows are checked; other files are not", () => {
  const steps = `      - uses: ${CHECKOUT}
        with:
          repository: \${{ inputs.delivery }}
`;
  assert.deepEqual(rules(steps, "product/skeletons/delivery/.github/workflows/checks.yml"), ["cross-repository-checkout"]);
  assert.deepEqual(rules(steps, "docs/example.yml"), []);
});

test("the gh-aw adapter's lock files are not checked yet: their reads wait for room in the workflow tree", () => {
  const steps = `      - uses: ${CHECKOUT}
        with:
          repository: \${{ inputs.reference_repository }}
`;
  assert.deepEqual(rules(steps, ".github/workflows/aidlc-agent-planning.lock.yml"), []);
  assert.deepEqual(rules(steps, ".github/workflows/agent.yml"), ["cross-repository-checkout"]);
});
