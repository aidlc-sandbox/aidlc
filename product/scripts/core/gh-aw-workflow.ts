// The `gh-aw` adapter (ADR-0013): one GitHub Agentic Workflows source per Agent definition,
// which `gh aw compile` turns into the lock file the reusable workflow `agent` calls when the
// environment file says `runtime: gh-aw`. The developer generates and compiles them and commits
// both; `test` fails when the committed files differ from a fresh generation (the one exception
// to ADR-0010).
//
// - The prompt carries the method: the definition's body, the Product instruction file and each
//   Skill the definition names, its steps and self-check, are inlined, and `inlined-imports: true`
//   compiles them into the lock file, since a callee started from another repository cannot read
//   its own `.github/` at run time. A Skill's other files, its templates, are named by their path
//   in the view, which the agent job builds from the product before the Agent starts, as the
//   Claude Code adapter's view holds them: inlined, every lock file carried them once more into
//   each workflow tree that reaches it, and the seventh Agent's lock file took the tree of
//   `aidlc.yml` past its budget (seen on 2026-12-11, Retrospective ticket 05). No `.agent.md` and
//   no `AGENTS.md` are written (ADR-0013).
// - What one execution is (a proposal, a Revision, an Amendment, Code for a changed Contract)
//   is not known when the workflow is compiled: the agent job's own steps build the same view as
//   the Claude Code adapter, with `work.json` and `execution.md`, at a fixed place the prompt
//   names, before the Agent starts.
// - The Agent hands its change, its body and its reply to `gh-aw`'s safe outputs, which publish
//   with the agent App's credentials. Before they do, a step of the `safe_outputs` job, where no
//   code of the Agent ever ran, checks the change against the definition's `writes` and the
//   protected paths exactly as the Claude Code adapter's `publish` job does; `allowed-files` and
//   `protected-files` are `gh-aw`'s own coarser layer on top.
// - Engine, model and effort: `engine:` and the pinned CLI version come from the environment
//   file; the model alias stays an alias. Effort becomes `CLAUDE_CODE_EFFORT_LEVEL` on
//   `engine: claude` and a `?effort=` suffix on `engine: copilot` (ADR-0013, amended 2026-12-06).
//
// product/runtime-mapping.md has one row per field or behaviour and says what is proven.

import { stringify } from "yaml";
import { ABSTRACT_TOOLS, isCommandPrefix, type AbstractTool } from "./claude-code-flags.ts";
import type { FullAgentDefinition } from "./agent-work.ts";
import { PLACEHOLDERS } from "./path-check.ts";
import { CONSUMED_CONTRACTS, OWN_CONTRACT } from "./provisioning.ts";
import { EVIDENCE_PACK } from "./retrospective-check.ts";
import { GH_AW_RECORD_ARTIFACTS, GH_AW_RECORD_CONTEXT } from "./gh-aw-record.ts";

/** Where the agent job builds the Agent's view and keeps its run files: under `/tmp`, which the sandbox shares. */
export const GH_AW_VIEW = "/tmp/aidlc/view";
export const GH_AW_RUN = "/tmp/aidlc/run";
/** The product script the Agent runs to print its title, body and reply for the safe outputs. */
export const GH_AW_PUBLISH_SCRIPT = `${GH_AW_VIEW}/product/scripts/gh-aw-publish.ts`;

export type Engine = "claude" | "copilot";

/** What the environment file says about the Runtime, as generation reads it. */
export type GhAwEnvironment = {
  /** The environment file's name, written into each source. */
  name: string;
  engine: Engine;
  /** The pinned `gh-aw` version, which compiles the lock files and pins their setup action. */
  ghAw: string;
  /** The pinned Claude Code CLI: `engine.version` on `engine: claude`. */
  claudeCodeCli: string | null;
  threatDetection: boolean;
};

export type SkillSource = {
  name: string;
  /** SKILL.md as written, front matter included. */
  text: string;
  /** The Skill's other files, its templates first among them, relative to its folder. */
  files: ReadonlyArray<{ path: string; text: string }>;
};

export type GhAwSource = {
  definition: FullAgentDefinition;
  /** The definition's body: the Agent's job. */
  body: string;
  environment: GhAwEnvironment;
  /** The Product instruction file, product/AGENTS.md. */
  instructions: string;
  /** The Skills the definition names, in its order. */
  skills: readonly SkillSource[];
};

/** Pinned as in the Claude Code adapter's workflow. */
const ACTIONS = {
  checkout: "actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1",
  setupNode: "actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce",
  setupJava: "actions/setup-java@d1374f8ac74474200d16ef8ecee22c7ae7a51880",
  downloadArtifact: "actions/download-artifact@9000827ccba6bdab643e8b6fd33ac0654aef8333",
  uploadArtifact: "actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9",
  appToken: "actions/create-github-app-token@f418cff399f7aef4c2f0ad47e25ca7a6abbdd6fc",
};

/** gh-aw's prefix of this call's artifact names. */
const ARTIFACT_PREFIX = "${{ needs.activation.outputs.artifact_prefix }}";

// The token is for the repository the Agent works in. Without `repositories`, gh-aw mints it for
// the repository of the event, which is the Delivery repository when Code runs on a Target and the
// home repository on start-run.
const APP_KEY = { "client-id": "${{ secrets.AGENT_CLIENT_ID }}", "private-key": "${{ secrets.AGENT_PRIVATE_KEY }}" };
const APP = { ...APP_KEY, repositories: ["${{ inputs.repository_name }}"] };

/** The source and lock file of an Agent's workflow, in the home repository. */
export function ghAwSourcePath(agent: string): string {
  return `.github/workflows/aidlc-agent-${agent}.md`;
}

export function ghAwLockPath(agent: string): string {
  return `.github/workflows/aidlc-agent-${agent}.lock.yml`;
}

/** The model and the engine's environment: effort as `CLAUDE_CODE_EFFORT_LEVEL` on Claude, as a suffix on Copilot. */
export function ghAwModel(definition: Pick<FullAgentDefinition, "model" | "effort">, engine: Engine): { model: string; env: Record<string, string> } {
  const effort = definition.effort ?? "medium";
  return engine === "claude" ? { model: definition.model, env: { CLAUDE_CODE_EFFORT_LEVEL: effort } } : { model: `${definition.model}?effort=${effort}`, env: {} };
}

/** `commands` become `bash` prefixes; `gh-aw` adds its own read-only commands (an accepted difference). */
export function ghAwBash(definition: Pick<FullAgentDefinition, "name" | "tools" | "commands">): string[] {
  const commands = definition.commands ?? [];
  if (commands.length > 0 && !definition.tools.includes("execute")) throw new Error(`${definition.name}: \`commands\` without \`execute\``);
  for (const prefix of commands) {
    if (!isCommandPrefix(prefix)) throw new Error(`${definition.name}: the command prefix ${JSON.stringify(prefix)} cannot be a bash rule`);
  }
  return commands.map((prefix) => `${prefix}:*`);
}

/**
 * `gh-aw`'s own allow-list: each `writes` glob with its placeholders as `*`, plus what the adapter
 * commits in the Agent's working tree before it starts, which the bundle carries: the Contract
 * copies for Code, the evidence pack for the Retrospective. The exact check, placeholders filled,
 * protected paths refused and the adapter's commit taken out, runs in `safe_outputs`.
 */
export function ghAwAllowedFiles(definition: Pick<FullAgentDefinition, "name" | "writes">): string[] {
  const placeholder = new RegExp(`<(${PLACEHOLDERS.join("|")})>`, "g");
  const writes = definition.writes.map((glob) => glob.replace(placeholder, "*"));
  const adapter = isCodeAgent(definition) ? [`${OWN_CONTRACT}/**`, `${CONSUMED_CONTRACTS}/**`] : definition.name === "retrospective" ? [EVIDENCE_PACK] : [];
  return [...new Set([...writes, ...adapter])];
}

/**
 * `gh-aw`'s protected files that a definition writes by name, such as `pom.xml` or `README.md`:
 * excluded from its blocking policy, since the Agent's `writes` allow them.
 */
export function ghAwProtectedExclusions(definition: Pick<FullAgentDefinition, "writes">): string[] {
  return [...new Set(definition.writes.filter((glob) => !/[*?<]/.test(glob)).map((path) => path.split("/").at(-1)!))].sort();
}

/** Code opens drafts, as on the Claude Code adapter; the document Stages do not (ADR-0013). */
function isCodeAgent(definition: Pick<FullAgentDefinition, "name">): boolean {
  return definition.name.startsWith("code-");
}

/** A definition that runs Maven builds a service; one that runs npm builds an app. */
function buildsJava(definition: Pick<FullAgentDefinition, "commands">): boolean {
  return (definition.commands ?? []).some((c) => c.includes("mvnw") || c.startsWith("mvn"));
}

function buildsNode(definition: Pick<FullAgentDefinition, "commands">): boolean {
  return (definition.commands ?? []).some((c) => c.startsWith("npm"));
}

/** The firewall's ecosystems: Code builds and tests (ADR-0013's accepted difference: the CLI adapter does not filter the network). */
function network(definition: Pick<FullAgentDefinition, "commands">): string[] {
  return ["defaults", ...(buildsJava(definition) ? ["java"] : []), ...(buildsNode(definition) ? ["node"] : [])];
}

// A service's build inside `awf` (ticket 08 of wave-0-sandbox; the probe's record is
// .scratch/sandbox-before-production/assets/14-what-each-route-printed.md). Three faults stop
// every Maven build, whatever the engine; each is fixed here, and a fault fixed upstream is
// removed at the next pin of `gh-aw`.
// 1. `awf` mounts an empty home with an allow-list of tool folders, and `.m2` is not one: the
//    Devkit libraries installed before the Agent are invisible and the wrapper cannot write. The
//    home is named, since `gh-aw` quotes a mount and no variable of it is expanded: it is
//    GitHub-hosted `ubuntu-latest`'s, and a corporate runner's is checked with Early check 3.
// 2. `awf` writes a `settings.xml` with its Maven proxy only when there is none, and `setup-java`
//    writes one first: Maven would then connect directly and find no route. `setup-java` writes
//    it elsewhere: `overwrite-settings: false` spares only a file that exists, and still writes
//    one where there is none (seen in the probe's run 10).
// 3. Temurin's `cacerts` on the runner is a link into `/etc/ssl/certs`, which `awf` overlays with
//    its own CA store: the link dangles and Java trusts no certificate. A copy of its target
//    replaces it before the Agent. `awf` intercepts no TLS without `--ssl-bump`, so the public
//    CAs are the ones Java needs.
const RUNNER_HOME = "/home/runner";
const GH_AW_MAVEN_MOUNT = `${RUNNER_HOME}/.m2:${RUNNER_HOME}/.m2:rw`;

/** The steps of a service's build: Java, the Devkit libraries, kustomize, a `cacerts` the sandbox can read. */
function serviceBuildSteps(): Array<Record<string, unknown>> {
  return [
    { uses: ACTIONS.setupJava, with: { distribution: "temurin", "java-version": 21, "settings-path": "${{ runner.temp }}/setup-java" } },
    {
      name: "Replace Java's cacerts link with a copy of its target, which the sandbox's CA store hides",
      run: [
        "set -euo pipefail",
        'cacerts="$JAVA_HOME/lib/security/cacerts"',
        'if [ -L "$cacerts" ]; then',
        '  target="$(readlink -f "$cacerts")"',
        '  sudo=(); if [ ! -w "$(dirname "$cacerts")" ]; then sudo=(sudo); fi',
        '  "${sudo[@]}" cp --remove-destination "$target" "$cacerts"',
        "fi",
        'test -f "$cacerts" && test ! -L "$cacerts"',
      ].join("\n"),
    },
    {
      name: "Build and install the Devkit libraries locally",
      run: [
        "set -euo pipefail",
        'node "$RUNNER_TEMP/aidlc-home/product/scripts/devkit.ts" libraries "$RUNNER_TEMP/aidlc-reference" | while read -r library; do',
        '  (cd "$RUNNER_TEMP/aidlc-reference/$library" && ./mvnw -B -ntp install -DskipTests)',
        "done",
      ].join("\n"),
    },
    { name: "Install kustomize into the view", run: `node "$RUNNER_TEMP/aidlc-home/product/scripts/deploy-tools.ts" install ${GH_AW_VIEW}/tools kustomize` },
  ];
}

/** The inputs the reusable workflow `agent` passes: its own, and what its `guard` and `read` decided. */
const INPUTS: Record<string, { type: "string" | "number"; description: string }> = {
  stage: { type: "string", description: "The Stage, the first part of the Work item's branch aidlc/<stage>/<subject>" },
  subject: { type: "string", description: "The Work item's subject, the rest of its branch" },
  repository: { type: "string", description: "owner/name of the repository the Agent works in and the pull request goes to" },
  repository_name: { type: "string", description: "Its name alone, for the agent App's token" },
  branch: { type: "string", description: "The Work item's branch, the only one a pull request may open from" },
  delivery: { type: "string", description: "owner/name of the Run's Delivery repository" },
  trigger: { type: "string", description: "What started the Agent, for its Agent record" },
  pull_request: { type: "number", description: "For a Revision: the pull request to revise; 0 for a proposal" },
  answers: { type: "string", description: "For an Amendment: the pull requests whose Gaps it takes" },
  ref: { type: "string", description: "The commit or branch the working tree holds: main for a proposal, the pull request's head for a Revision" },
  read_inputs: { type: "string", description: "'true' when `read` uploaded the Revision's or the Amendment's inputs" },
  revision_input: { type: "string", description: "The name of the artifact `read` uploaded them as" },
  delivery_sha: { type: "string", description: "The commit of the Delivery repository the guard read, for Code and an Amendment" },
  reads: { type: "string", description: "'true' when the definition reads Reference material" },
  reference_repository: { type: "string", description: "owner/name of the Reference repository" },
  reference_tag: { type: "string", description: "Its pinned tag" },
  target_kind: { type: "string", description: "Code: service or app" },
};

const CODE_OR_AMEND = "inputs.stage == 'code' || inputs.stage == 'amend'";

/** Everything the adapter's scripts read from their environment, in every step that runs them. */
const SCRIPT_ENV: Record<string, string> = {
  STAGE: "${{ inputs.stage }}",
  SUBJECT: "${{ inputs.subject }}",
  REPOSITORY: "${{ inputs.repository }}",
  DELIVERY: "${{ inputs.delivery }}",
  DELIVERY_CHECKOUT: "${{ runner.temp }}/aidlc-delivery",
  PULL_REQUEST: "${{ inputs.pull_request }}",
  ANSWERS: "${{ inputs.answers }}",
  TRIGGER: "${{ inputs.trigger }}",
  ACTOR: "${{ github.actor }}",
  PRODUCT_REPOSITORY: "${{ job.workflow_repository }}",
  PRODUCT_SHA: "${{ job.workflow_sha }}",
  INPUTS: "${{ runner.temp }}/revision",
  READ_INPUTS: "${{ inputs.read_inputs }}",
};

const READ_TOKEN = "${{ steps.read-token.outputs.token }}";
const DELIVERY_IF_OTHER = "${{ inputs.delivery != inputs.repository && inputs.delivery || '' }}";

/**
 * A read-only token of the agent App, narrowed to the other repositories a job checks out, gh-aw's
 * checkout of the working tree among them: the run's own token reads no private repository but
 * its own. A pre-step, so that it is minted before gh-aw's checkout. `owner/name`s, comma-separated;
 * an empty one is dropped. The Delivery repository, read by Code and Amendments, is named when it
 * is not the working one, which only Code's is.
 */
function readToken(what: string, others: readonly string[]): Record<string, unknown> {
  return {
    name: `Mint a token to read ${what}`,
    id: "read-token",
    uses: ACTIONS.appToken,
    with: { ...APP_KEY, owner: "${{ github.repository_owner }}", repositories: ["${{ inputs.repository }}", DELIVERY_IF_OTHER, ...others].join(","), "permission-contents": "read" },
  };
}

/** The checkouts land in the working tree, the only place `actions/checkout` writes, and move out at once. */
function checkoutOutside(name: string, path: string, w: Record<string, string>, condition?: string): Array<Record<string, unknown>> {
  return [
    { name, ...(condition ? { if: condition } : {}), uses: ACTIONS.checkout, with: { ...w, path: `.aidlc-${path}`, "persist-credentials": false } },
    { name: `Move it out of the working tree`, ...(condition ? { if: condition } : {}), run: `mv ".aidlc-${path}" "$RUNNER_TEMP/aidlc-${path}"` },
  ];
}

/** The agent job's steps before the Agent: the same view as the Claude Code adapter's, at GH_AW_VIEW, then the Target's build. */
function agentSteps(definition: Pick<FullAgentDefinition, "commands">): Array<Record<string, unknown>> {
  return [
    // The workflows too: the Retrospective's view holds them.
    ...checkoutOutside("Check out the product at the commit this workflow runs from", "home", {
      repository: "${{ job.workflow_repository }}",
      ref: "${{ job.workflow_sha }}",
      "sparse-checkout": "product\n.github/workflows",
    }),
    { uses: ACTIONS.setupNode, with: { "node-version": 24 } },
    { name: "Install the product's dependencies", "working-directory": "${{ runner.temp }}/aidlc-home", run: "npm ci --omit=dev --ignore-scripts --no-audit --no-fund" },
    {
      name: "Download the Revision's or the Amendment's inputs",
      if: "inputs.read_inputs == 'true'",
      uses: ACTIONS.downloadArtifact,
      with: { name: "${{ inputs.revision_input }}", path: "${{ runner.temp }}/revision" },
    },
    ...checkoutOutside("Check out the Delivery repository at the commit the guard read", "delivery", { repository: "${{ inputs.delivery }}", ref: "${{ inputs.delivery_sha }}", "sparse-checkout": "docs", token: READ_TOKEN }, CODE_OR_AMEND),
    ...checkoutOutside("Check out the Reference repository at its pinned tag", "reference", { repository: "${{ inputs.reference_repository }}", ref: "${{ inputs.reference_tag }}", token: READ_TOKEN }, "inputs.reads == 'true'"),
    {
      name: "Refuse agent configuration, then build the Agent's view",
      env: { ...SCRIPT_ENV, READS: "${{ inputs.reads }}" },
      run: [
        "set -euo pipefail",
        "reference=()",
        'if [ "$READS" = true ]; then reference=("$RUNNER_TEMP/aidlc-reference"); fi',
        `if [ "$PULL_REQUEST" != 0 ]; then export REVISION="$INPUTS"; fi`,
        `node "$RUNNER_TEMP/aidlc-home/product/scripts/agent-job.ts" prepare "$RUNNER_TEMP/aidlc-home" "$GITHUB_WORKSPACE" ${GH_AW_VIEW} ${GH_AW_RUN} "\${reference[@]}"`,
        `(cd ${GH_AW_VIEW} && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)`,
      ].join("\n"),
    },
    {
      name: "Keep the Agent record's context for the record job",
      uses: ACTIONS.uploadArtifact,
      with: { name: `${ARTIFACT_PREFIX}${GH_AW_RECORD_ARTIFACTS.context}`, path: `${GH_AW_RUN}/${GH_AW_RECORD_CONTEXT}`, "if-no-files-found": "error", "retention-days": 1 },
    },
    {
      name: "Bring the Contract copies in line with the approved Contracts",
      if: "inputs.stage == 'code'",
      env: { ...SCRIPT_ENV, VIEW: GH_AW_VIEW },
      run: `node "$RUNNER_TEMP/aidlc-home/product/scripts/agent-job.ts" align "$RUNNER_TEMP/aidlc-home" "$GITHUB_WORKSPACE"`,
    },
    ...(buildsJava(definition) ? serviceBuildSteps() : []),
    ...(buildsNode(definition) ? [{ name: "Install the application's dependencies", run: "npm ci --no-audit --no-fund" }] : []),
    {
      name: "Lock the view and remove the checkouts it was built from",
      run: [
        "set -euo pipefail",
        `node "$RUNNER_TEMP/aidlc-home/product/scripts/agent-job.ts" lock ${GH_AW_VIEW}`,
        'rm -rf "$RUNNER_TEMP/aidlc-home" "$RUNNER_TEMP/aidlc-reference" "$RUNNER_TEMP/aidlc-delivery"',
      ].join("\n"),
    },
  ];
}

/**
 * The `safe_outputs` job's steps before it publishes: no code of the Agent ever ran on its
 * runner. They rebuild the Agent's change from `gh-aw`'s bundle on a fresh checkout and run the
 * Claude Code adapter's path check; a violation fails the job before anything is published.
 */
function safeOutputsSteps(): Array<Record<string, unknown>> {
  return [
    { name: "Check out the product for the path check", uses: ACTIONS.checkout, with: { repository: "${{ job.workflow_repository }}", ref: "${{ job.workflow_sha }}", "sparse-checkout": "product", path: ".aidlc-check/home", "persist-credentials": false } },
    { name: "Check out the working repository for the path check", uses: ACTIONS.checkout, with: { repository: "${{ inputs.repository }}", ref: "${{ inputs.ref }}", "fetch-depth": 0, path: ".aidlc-check/work", token: READ_TOKEN, "persist-credentials": false } },
    {
      name: "Check out the Delivery repository for the path check",
      if: CODE_OR_AMEND,
      uses: ACTIONS.checkout,
      with: { repository: "${{ inputs.delivery }}", ref: "${{ inputs.delivery_sha }}", "sparse-checkout": "docs", path: ".aidlc-check/delivery", token: READ_TOKEN, "persist-credentials": false },
    },
    {
      name: "Download the Revision's or the Amendment's inputs for the path check",
      if: "inputs.read_inputs == 'true'",
      uses: ACTIONS.downloadArtifact,
      with: { name: "${{ inputs.revision_input }}", path: "${{ runner.temp }}/revision" },
    },
    { uses: ACTIONS.setupNode, with: { "node-version": 24 } },
    {
      name: "Check the Agent's change against its writes and the protected paths",
      env: { ...SCRIPT_ENV, DELIVERY_CHECKOUT: "${{ github.workspace }}/.aidlc-check/delivery" },
      run: [
        "set -euo pipefail",
        "(cd .aidlc-check/home && npm ci --omit=dev --ignore-scripts --no-audit --no-fund)",
        `if [ "$PULL_REQUEST" != 0 ]; then export REVISION="$INPUTS"; fi`,
        'node .aidlc-check/home/product/scripts/agent-job.ts gh-aw-check .aidlc-check/home "$GITHUB_WORKSPACE/.aidlc-check/work" /tmp/gh-aw',
        "rm -rf .aidlc-check",
      ].join("\n"),
    },
  ];
}

/**
 * The job that measures the Agent record once gh-aw's `safe_outputs` has published, from the
 * artifacts the agent and detection jobs uploaded (gh-aw-record.ts). gh-aw adds `detection` to
 * its needs and runs it only when detection passed: a job that downloads artifacts may not run
 * on a detection that warned (`detection-gate: status-only` refuses it, gh-aw v1.2.2). It makes
 * its own `conclusion` wait for it. It checks out the product alone, reads the artifacts as data, and writes
 * with the agent App's token; the run's token only reads the product. A job that fails leaves the
 * record written before the run, which links the run, and never fails the call: the Work item
 * is published.
 */
function recordJob(): Record<string, unknown> {
  return {
    needs: ["activation", "safe_outputs"],
    // An execution reported incomplete publishes nothing: no pull request opened, no reply posted.
    if: "always() && needs.safe_outputs.result == 'success' && (needs.safe_outputs.outputs.created_pr_number != '' || (inputs.pull_request != 0 && needs.safe_outputs.outputs.comment_id != ''))",
    "runs-on": "ubuntu-latest",
    environment: "agent",
    permissions: { contents: "read" },
    "timeout-minutes": 10,
    "continue-on-error": true,
    steps: [
      { name: "Check out the product", uses: ACTIONS.checkout, with: { repository: "${{ job.workflow_repository }}", ref: "${{ job.workflow_sha }}", "sparse-checkout": "product", path: ".aidlc-record/home", "persist-credentials": false } },
      { uses: ACTIONS.setupNode, with: { "node-version": 24 } },
      { name: "Download the Agent's and the detector's artifacts and the record's context", uses: ACTIONS.downloadArtifact, with: { pattern: `${ARTIFACT_PREFIX}{${Object.values(GH_AW_RECORD_ARTIFACTS).join(",")}}`, path: "${{ runner.temp }}/gh-aw-artifacts" } },
      {
        name: "Mint the agent App token for the working repository",
        id: "app-token",
        uses: ACTIONS.appToken,
        with: { ...APP_KEY, owner: "${{ github.repository_owner }}", repositories: "${{ inputs.repository_name }}", "permission-pull-requests": "write" },
      },
      {
        name: "Write the measured Agent record in place of the one written before the run",
        env: {
          GH_TOKEN: "${{ steps.app-token.outputs.token }}",
          REPOSITORY: "${{ inputs.repository }}",
          PULL_REQUEST: "${{ needs.safe_outputs.outputs.created_pr_number || inputs.pull_request }}",
          COMMENT_ID: "${{ needs.safe_outputs.outputs.comment_id }}",
          PREFIX: ARTIFACT_PREFIX,
          RETENTION_DAYS: "${{ vars.GH_AW_DEFAULT_ARTIFACT_RETENTION_DAYS || github.retention_days }}",
        },
        // The script and what it imports need no package: nothing is installed.
        run: 'node .aidlc-record/home/product/scripts/gh-aw-record.ts "$RUNNER_TEMP/gh-aw-artifacts"',
      },
    ],
  };
}

function withoutFrontMatter(text: string): string {
  return text.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, "").trim();
}

/** The prompt: who the Agent is and where its view is, then everything it follows, inlined. */
export function ghAwPrompt(source: Pick<GhAwSource, "definition" | "body" | "instructions" | "skills">): string {
  const { definition } = source;
  const skills = source.skills.flatMap((skill) => [
    `# Skill \`${skill.name}\``,
    "",
    withoutFrontMatter(skill.text),
    "",
    ...(skill.files.length > 0
      ? [`The Skill \`${skill.name}\` links these files, which you read in your view before you use them: ${skill.files.map((file) => `\`${GH_AW_VIEW}/skills/${skill.name}/${file.path}\``).join(", ")}.`, ""]
      : []),
  ]);
  const text = [
    `# The \`${definition.name}\` Agent`,
    "",
    `You are the \`${definition.name}\` Agent of Northwind AI-SDLC. You run once, in GitHub Actions, and nobody can answer a question while you work.`,
    "",
    `Your Work item is described in \`${GH_AW_VIEW}/input/work.json\`. Read it first: it names your working tree, the paths you may change, your Skills, the product's scripts and where to write the pull request body. Then read \`${GH_AW_VIEW}/input/execution.md\`: it says whether this execution proposes, revises or amends, and what that asks of you.`,
    "",
    `Your Product instructions, your job and your Skills follow. Each Skill's files are in \`${GH_AW_VIEW}/skills/<skill>/\`, where the links of its text resolve: read each Skill, and the templates it links, before you change anything.`,
    "",
    withoutFrontMatter(source.instructions),
    "",
    "# Your job",
    "",
    source.body.trim(),
    "",
    ...skills,
    "# Publishing on this runtime",
    "",
    "You never run git yourself and never publish by yourself: a product script commits your change, and the adapter's safe-output tools publish that commit. They publish commits only, so a change that is not committed is lost. When your Skill's self-check passes and the body file is written, run these commands from your working tree and hand what they print to the tools, unchanged. Each tool is called once: never again after it succeeded.",
    "",
    `- \`node ${GH_AW_PUBLISH_SCRIPT} commit\` commits your change on the Work item's branch, as one commit, and says what it did; run it after your last change to the working tree and before any tool;`,
    `- \`node ${GH_AW_PUBLISH_SCRIPT} title\` prints the title of the pull request;`,
    `- \`node ${GH_AW_PUBLISH_SCRIPT} body\` prints its body: your body file with what the adapter adds;`,
    `- \`node ${GH_AW_PUBLISH_SCRIPT} reply\` prints, in a Revision, your reply with what the adapter adds.`,
    "",
    "A proposal (`revision` is null in `work.json`):",
    "",
    `1. Run \`node ${GH_AW_PUBLISH_SCRIPT} commit\`. If it says nothing changed and tells you to call \`report_incomplete\`, do that and stop.`,
    "2. Call `create_pull_request` with `title` and `body` as printed and `branch` set to `work_item` of `work.json`.",
    "",
    "A Revision:",
    "",
    `1. Run \`node ${GH_AW_PUBLISH_SCRIPT} commit\`.`,
    "2. Call `push_to_pull_request_branch` with `pull_request_number` set to `revision.pull_request` of `work.json`, `branch` set to `work_item` of `work.json` and `message` set to the printed title; unless step 1 said nothing changed, in which case skip this call.",
    "3. Call `update_pull_request` with the same `pull_request_number`, `operation` set to `replace`, and `body` as printed.",
    "4. Call `add_comment` with `item_number` set to the same number and `body` set to the printed reply.",
    "",
    "If a tool answers with an error, read it, correct what it names and call that tool again before the next step.",
    "",
    "If you cannot finish your Work item, publish nothing: call `report_incomplete` with the reason.",
    "",
  ].join("\n");
  // `gh-aw` reads expressions and template blocks in the prompt: none may come from our text.
  if (/\$\{\{|\{\{[#/]/.test(text)) throw new Error(`${definition.name}: the prompt holds \`\${{\` or \`{{#\`, which gh-aw would interpret`);
  return withCommentsKept(text);
}

/**
 * gh-aw removes HTML comments from the prompt outside code fences, inline code included, so the
 * Product instructions' "a comment of the form `<!-- aidlc:... -->`" would lose its example.
 * Outside fences they are written with entities, which the Agent reads as the same text.
 */
export function withCommentsKept(text: string): string {
  let fence: string | null = null;
  return text
    .split("\n")
    .map((line) => {
      const marker = line.trim().match(/^(`{3,}|~{3,})/)?.[1];
      if (fence === null && marker) {
        fence = marker;
        return line;
      }
      if (fence !== null) {
        if (marker && marker.charAt(0) === fence.charAt(0) && marker.length >= fence.length && line.trim() === marker) fence = null;
        return line;
      }
      return line.replaceAll("<!--", "&lt;!--").replaceAll("-->", "--&gt;");
    })
    .join("\n");
}

/** The front matter of the Agent's workflow. */
export function ghAwFrontMatter(source: Pick<GhAwSource, "definition" | "environment">): Record<string, unknown> {
  const { definition, environment } = source;
  for (const tool of ["read", "search"] as const) {
    if (!definition.tools.includes(tool)) throw new Error(`${definition.name}: gh-aw always gives \`${tool}\`, so a definition without it has no gh-aw form`);
  }
  for (const tool of definition.tools) {
    if (!(ABSTRACT_TOOLS as readonly string[]).includes(tool)) throw new Error(`${definition.name}: the tool "${tool}" has no gh-aw form`);
  }
  if (environment.engine === "claude" && environment.claudeCodeCli === null) throw new Error(`the ${environment.name} environment pins no Claude Code CLI for engine: claude`);
  const code = isCodeAgent(definition);
  const { model, env } = ghAwModel(definition, environment.engine);
  const has = (tool: AbstractTool) => definition.tools.includes(tool);
  const safeOutput = { "github-app": APP, "target-repo": "${{ inputs.repository }}" };
  // The body and the reply end with the adapter's own footer.
  const text = { footer: false };
  const files = { "allowed-files": ghAwAllowedFiles(definition), "protected-files": { policy: "blocked", exclude: ghAwProtectedExclusions(definition) } };
  return {
    description: `Northwind AI-SDLC: the ${definition.name} Agent on gh-aw, generated from product/agents/${definition.name}.md for the ${environment.name} environment (ADR-0013)`,
    on: {
      workflow_call: { inputs: Object.fromEntries(Object.entries(INPUTS).map(([name, input]) => [name, { description: input.description, type: input.type, required: false, ...(input.type === "number" ? { default: 0 } : { default: "" }) }])) },
      // The reusable workflow `agent` admits only the developer's login and, for a review, the Proxy reviewers.
      roles: "all",
    },
    "inlined-imports": true,
    environment: "agent",
    permissions: { contents: "read" },
    engine: {
      id: environment.engine,
      ...(environment.engine === "claude" ? { version: environment.claudeCodeCli } : {}),
      model,
      // No CLAUDE.md, AGENTS.md or Skill found in the checkout reaches the Agent.
      bare: true,
      ...(Object.keys(env).length > 0 ? { env } : {}),
    },
    "max-turns": definition.max_turns,
    "timeout-minutes": definition.timeout,
    // Room for the setup before the Agent, as the Claude Code adapter's job_timeout.
    jobs: {
      agent: { "timeout-minutes": definition.timeout + 15 },
      safe_outputs: { "pre-steps": [readToken("the working and Delivery repositories", [])] },
      record: recordJob(),
    },
    "pre-steps": [readToken("the working, Delivery and Reference repositories", ["${{ inputs.reads == 'true' && inputs.reference_repository || '' }}"])],
    // The working tree: main for a proposal, the pull request's head for a Revision; never a pull request checkout.
    // With the agent App's read-only token, minted in a pre-step: the run's own reads no other private repository.
    checkout: { repository: "${{ inputs.repository }}", ref: "${{ inputs.ref }}", "pull-request": false, "fetch-depth": 0, "github-token": READ_TOKEN },
    network: { allowed: network(definition) },
    ...(buildsJava(definition) ? { sandbox: { agent: { id: "awf", mounts: [GH_AW_MAVEN_MOUNT] } } } : {}),
    tools: {
      // The reviews reach the Agent as files of its view, read by the shared `read` job.
      github: false,
      ...(has("edit") ? { edit: null } : {}),
      bash: has("execute") ? ghAwBash(definition) : false,
    },
    steps: agentSteps(definition),
    "safe-outputs": {
      // gh-aw opens no issue of its own: a run that stops is the Work item's status and the Operator's notice.
      "report-failure-as-issue": false,
      "report-missing-tool": { "create-issue": false },
      "report-missing-data": { "create-issue": false },
      "report-incomplete": { "create-issue": false },
      noop: { "report-as-issue": false },
      "activation-comments": false,
      // Threat detection opens an "[aw] Detection Runs" issue when it warns or fails (seen on 2026-12-09, ticket 73).
      "threat-detection": environment.threatDetection ? { "report-as-issue": false } : false,
      steps: safeOutputsSteps(),
      "create-pull-request": {
        ...safeOutput,
        "base-branch": "main",
        draft: code,
        "preserve-branch-name": true,
        // "Next work" claimed the branch at main before the Agent started (ADR-0011).
        "recreate-ref": true,
        // `recreate-ref` replaces a branch that exists: the Agent names the branch, so only the Work item's own is allowed.
        "allowed-branches": "${{ inputs.branch }}",
        // No `allow-empty`: once it is set gh-aw builds no patch at all, and every proposal is published
        // empty (seen on 2026-12-09, ticket 73). So a proposal that changes nothing opens no pull request.
        "fallback-as-issue": false,
        "github-token-for-extra-empty-commit": "none",
        ...files,
        ...text,
        max: 1,
      },
      // gh-aw's own look at the branch's protection needs Administration, which the agent App lacks: GitHub enforces it at the push.
      "push-to-pull-request-branch": { ...safeOutput, target: "${{ inputs.pull_request }}", "base-branch": "main", "check-branch-protection": false, ...files },
      "update-pull-request": { ...safeOutput, target: "${{ inputs.pull_request }}", title: false, body: true, ...text },
      "add-comment": { ...safeOutput, target: "${{ inputs.pull_request }}", issues: false, discussions: false, ...text, max: 1 },
    },
  };
}

/** The whole source: front matter, then the prompt. */
export function ghAwWorkflow(source: GhAwSource): string {
  const header = [
    `# Generated from product/agents/${source.definition.name}.md for the ${source.environment.name} environment by`,
    `# product/scripts/gh-aw.ts with gh-aw ${source.environment.ghAw}. Do not edit: run \`npm run generate:gh-aw -- ${source.environment.name}\`.`,
  ].join("\n");
  const frontMatter = stringify(ghAwFrontMatter(source), { lineWidth: 0, nullStr: "" }).trimEnd();
  // gh-aw cuts the prompt from its first line that is not blank, past the closing `---` line.
  const markdown = withChunkStartsUnindented(ghAwPrompt(source));
  return `---\n${header}\n${frontMatter}\n---\n\n${markdown}`;
}

// `gh aw compile` (v1.2.2) cuts the prompt into chunks of at most 20,900 bytes, counting 10
// bytes of indentation and a line break per line, and writes each chunk as a YAML block
// scalar without an indentation indicator: a chunk whose first line that is not blank is indented
// makes the lock file invalid YAML. The generator therefore cuts the same way and moves such a
// cut: it puts blank lines before the last block of Markdown that starts unindented, outside any
// code fence, after a blank line, until that block starts the chunk. gh-aw keeps at most a few
// blank lines in a row, so the Agent reads the same text.
const CHUNK = { max: 20_900, indent: 10 };

/** The index of the first line of each chunk, as gh-aw cuts. */
export function ghAwChunkStarts(lines: readonly string[]): number[] {
  const starts = [0];
  let size = 0;
  lines.forEach((line, i) => {
    const lineSize = CHUNK.indent + Buffer.byteLength(line, "utf8") + 1;
    if (size + lineSize > CHUNK.max && i > starts.at(-1)!) {
      starts.push(i);
      size = lineSize;
    } else size += lineSize;
  });
  return starts;
}

const isBlank = (line: string) => line.trim() === "";
const isIndented = (line: string) => /^\s/.test(line) && !isBlank(line);

/** The prompt with every chunk starting on an unindented line. */
export function withChunkStartsUnindented(text: string): string {
  const lines = text.split("\n");
  // Lines where a Markdown block starts: unindented, outside any fence, after a blank line.
  const blockStart = new Set<number>();
  let fence: string | null = null;
  lines.forEach((line, i) => {
    const marker = line.match(/^(`{3,}|~{3,})/)?.[1];
    if (fence === null && marker) {
      if (i > 0 && isBlank(lines[i - 1]!)) blockStart.add(i);
      fence = marker;
    } else if (fence !== null && marker && marker.charAt(0) === fence.charAt(0) && marker.length >= fence.length && line.trim() === marker) {
      fence = null;
    } else if (fence === null && !isBlank(line) && !isIndented(line) && i > 0 && isBlank(lines[i - 1]!)) blockStart.add(i);
  });
  for (let guard = 0; guard < 100_000; guard++) {
    const starts = ghAwChunkStarts(lines);
    const bad = starts.find((start) => {
      const first = lines.slice(start).find((line) => !isBlank(line));
      return first !== undefined && isIndented(first);
    });
    if (bad === undefined) return lines.join("\n");
    const previous = starts[starts.indexOf(bad) - 1]!;
    const moved = [...blockStart].filter((i) => i > previous && i <= bad).sort((a, b) => b - a)[0];
    if (moved === undefined) throw new Error("a chunk of the prompt would start indented, and no Markdown block before it can start it instead");
    lines.splice(moved, 0, "");
    // Every block start at or after the insertion moves down by one line.
    const shifted = [...blockStart].map((i) => (i >= moved ? i + 1 : i));
    blockStart.clear();
    for (const i of shifted) blockStart.add(i);
  }
  throw new Error("the prompt's chunks could not be made to start unindented");
}

/** The commits a bundle needs, from `git bundle verify`: the lines after "The bundle requires ...". */
export function bundlePrerequisites(verified: string): string[] {
  const lines = verified.split("\n");
  const start = lines.findIndex((line) => line.startsWith("The bundle requires"));
  if (start < 0) return [];
  const shas: string[] = [];
  for (const line of lines.slice(start + 1)) {
    const sha = line.match(/^([0-9a-f]{40}|[0-9a-f]{64})\b/)?.[1];
    if (!sha) break;
    shas.push(sha);
  }
  return shas;
}

/** How gh-aw carried the Agent's change to its `safe_outputs` job, as the path check takes it. */
export type GhAwTransport = { kind: "nothing" } | { kind: "bundle"; path: string } | { kind: "refused"; reason: string };

/**
 * The files gh-aw left for its safe outputs: one bundle is the change. gh-aw applies a patch when
 * no bundle came with it, and the check reads bundles only, so that is refused; so is a proposal
 * that changes nothing, unless it may (a Revision, an Amendment, Code for a changed Contract).
 */
export function ghAwTransport(files: ReadonlyArray<{ path: string; size: number }>, mayChangeNothing: boolean): GhAwTransport {
  const bundles = files.filter((file) => file.path.endsWith(".bundle"));
  const patches = files.filter((file) => file.path.endsWith(".patch") && file.size > 0);
  if (bundles.length > 1) return { kind: "refused", reason: `gh-aw wrote ${bundles.length} bundles, and one Work item publishes one change: ${bundles.map((b) => b.path).join(", ")}` };
  if (bundles.length === 1) return { kind: "bundle", path: bundles[0]!.path };
  if (patches.length > 0) return { kind: "refused", reason: `gh-aw carried the Agent's change as a patch with no bundle (${patches.map((p) => p.path).join(", ")}): the path check cannot read it, so nothing is published` };
  if (!mayChangeNothing) return { kind: "refused", reason: "the Agent changed nothing, so there is nothing to publish" };
  return { kind: "nothing" };
}

/** A bundle's one change: the commit it starts from, its tip and the ref that names it; or why it is not one change. */
export function bundleChange(verified: string, listHeads: string): { base: string; tip: string; ref: string } | { problem: string } {
  const requires = bundlePrerequisites(verified);
  const heads = listHeads.split("\n").filter((line) => line.trim() !== "");
  if (requires.length !== 1 || heads.length !== 1) return { problem: `the bundle needs ${requires.length} commits and carries ${heads.length} heads: one of each is a change from where the Agent started` };
  const [tip, ref] = heads[0]!.split(" ");
  if (!tip || !ref) return { problem: `the bundle's head is not a commit and a ref: ${heads[0]}` };
  return { base: requires[0]!, tip, ref };
}

/** The file gh-aw's `safe_outputs` job reads the Agent's requests from, beside the bundle. */
export const GH_AW_AGENT_OUTPUT = "agent_output.json";

/**
 * Why the Agent's requests, as gh-aw's handlers will read them, are not this Work item's; or null.
 * gh-aw checks `allowed-branches` in the Agent's own job only, and `recreate-ref` replaces the
 * branch a request names: so a proposal names the Work item's branch, and a Revision opens no
 * pull request.
 */
export function ghAwRequestsProblem(output: unknown, branch: string, revising: boolean): string | null {
  const items = typeof output === "object" && output !== null && Array.isArray((output as { items?: unknown }).items) ? (output as { items: unknown[] }).items : [];
  for (const item of items) {
    if (typeof item !== "object" || item === null) continue;
    const { type, branch: named } = item as { type?: unknown; branch?: unknown };
    if (typeof type !== "string" || type.replaceAll("-", "_") !== "create_pull_request") continue;
    if (revising) return "the Agent asked to open a pull request, and a Revision only pushes to the one it revises";
    if (typeof named !== "string" || named.trim() !== branch) return `the Agent asked for a pull request from ${typeof named === "string" ? named.trim() : "a branch gh-aw names"}, and this Work item publishes on ${branch} only`;
  }
  return null;
}
