// PROTOTYPE, throwaway: "Jira approval walking skeleton". Plays the product's side of an
// approval from Jira for one scratch repository. Every subcommand prints what it saw and did to
// the job summary. Usage: node proto-j/jira.mjs <open|sync|review-comment|close|decision> [...]
import { appendFileSync } from 'node:fs';

const {
  JIRA_EMAIL, JIRA_API_TOKEN, JIRA_CLOUD_ID, PROXY_REVIEWER_TOKEN, GITHUB_TOKEN,
  GITHUB_REPOSITORY, GITHUB_STEP_SUMMARY, FE_ACCOUNT_ID, PR_NUMBER, RUN_URL,
} = process.env;
const API = `https://api.atlassian.com/ex/jira/${JIRA_CLOUD_ID}/rest/api/3`;
const AUTH = 'Basic ' + Buffer.from(`${JIRA_EMAIL}:${JIRA_API_TOKEN}`).toString('base64');
const REPO_NAME = GITHUB_REPOSITORY.split('/')[1];
const label = (n) => `aidlc-pr-${REPO_NAME}-${n}`;
const T = { approve: 'Approve', reject: 'Request changes', back: 'Back to review', merge: 'Merge', close: 'Close' };

const say = (s) => { console.log(s); if (GITHUB_STEP_SUMMARY) appendFileSync(GITHUB_STEP_SUMMARY, s + '\n'); };

async function call(base, auth, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { Authorization: auth, Accept: 'application/json', ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}
const jira = (m, p, b) => call(API, AUTH, m, p, b);
const gh = (m, p, b, token = GITHUB_TOKEN) => call('https://api.github.com', `Bearer ${token}`, m, p, b);

// ---- ADF ----------------------------------------------------------------------------------
const text = (t) => ({ type: 'text', text: t });
const para = (...parts) => ({ type: 'paragraph', content: parts.map((p) => (typeof p === 'string' ? text(p) : p)) });
const code = (t) => ({ type: 'text', text: t, marks: [{ type: 'code' }] });
const doc = (...content) => ({ type: 'doc', version: 1, content });
function plain(node) {
  if (!node) return '';
  if (node.type === 'text') return node.text;
  const inner = (node.content || []).map(plain).join(node.type === 'doc' ? '\n' : '');
  return node.type === 'paragraph' ? inner + '\n' : inner;
}

// The commit lives in the description as "Commit: <sha>", so the reviewer sees what they decide on.
const description = (pr, sha) => doc(
  {
    type: 'panel', attrs: { panelType: 'info' }, content: [
      para('You decide as Functional Expert whether the epic says what the specification says. The Product Manager reviews the same pull request on GitHub.'),
      para('Commit: ', code(sha), '. Your decision counts only for this version.'),
      para('Approve, or Request changes with a comment saying what is wrong.'),
    ],
  },
  para(`PROTOTYPE review issue for ${REPO_NAME} pull request ${pr.number}: ${pr.title}`),
);
const commitIn = (s) => (s.match(/Commit: ([0-9a-f]{40})/) || [])[1];

async function issueFor(n) {
  const r = await jira('POST', '/search/jql', { jql: `labels = "${label(n)}" ORDER BY created DESC`, fields: ['status', 'description', 'labels'], maxResults: 5 });
  if (!r.issues.length) throw new Error(`no review issue labelled ${label(n)}`);
  return r.issues[0];
}
async function move(key, name) {
  const { transitions } = await jira('GET', `/issue/${key}/transitions`);
  const t = transitions.find((x) => x.name === name);
  if (!t) { say(`- transition "${name}" not offered on ${key} (offered: ${transitions.map((x) => x.name).join(', ')})`); return false; }
  await jira('POST', `/issue/${key}/transitions`, { transition: { id: t.id } });
  say(`- ${key}: moved with "${name}"`);
  return true;
}
const comment = (key, ...paras) => jira('POST', `/issue/${key}/comment`, { body: doc(...paras.map((p) => para(p))) });

// ---- product writes before approval -------------------------------------------------------
const cmds = {
  async open() {
    const pr = await gh('GET', `/repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}`);
    const r = await jira('POST', '/issue', { fields: {
      project: { key: 'AIDLC' }, issuetype: { id: '10005' },
      customfield_10042: { id: '10020' },
      summary: `Review: PROTOTYPE ${REPO_NAME} #${pr.number}, ${pr.title}`,
      labels: [label(pr.number), 'aidlc-review', 'aidlc-prototype-31'],
      assignee: { accountId: FE_ACCOUNT_ID },
      description: description(pr, pr.head.sha),
    } });
    say(`- created ${r.key} for pull request #${pr.number} at ${pr.head.sha}`);
  },

  async sync() {
    const pr = await gh('GET', `/repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}`);
    const c = await gh('GET', `/repos/${GITHUB_REPOSITORY}/commits/${pr.head.sha}`);
    const issue = await issueFor(pr.number);
    await jira('PUT', `/issue/${issue.key}`, { fields: { description: description(pr, pr.head.sha) } });
    await comment(issue.key, `A new version was pushed: commit ${pr.head.sha}.`, `Agent's reply: ${c.commit.message}`, 'Any earlier decision no longer counts.');
    say(`- ${issue.key}: description now at ${pr.head.sha}, status was ${issue.fields.status.name}`);
    if (issue.fields.status.name !== 'Waiting for review') await move(issue.key, T.back);
  },

  async 'review-comment'() {
    const { REVIEW_STATE, REVIEW_BODY, REVIEW_COMMIT, REVIEWER } = process.env;
    const issue = await issueFor(PR_NUMBER);
    const what = REVIEW_STATE === 'approved' ? `approved on GitHub at commit ${REVIEW_COMMIT}` : `${REVIEW_STATE} on GitHub at commit ${REVIEW_COMMIT}: ${REVIEW_BODY}`;
    await comment(issue.key, `Product Manager (${REVIEWER}) ${what}.`);
    say(`- ${issue.key}: comment for ${REVIEWER}'s ${REVIEW_STATE} review`);
  },

  async close() {
    const issue = await issueFor(PR_NUMBER);
    const merged = process.env.MERGED === 'true';
    await comment(issue.key, merged ? 'The pull request was merged: the epic is approved.' : 'The pull request was closed without a merge.');
    await move(issue.key, merged ? T.merge : T.close);
  },

  // ---- the decision: started by the Jira Automation rule, trusts nothing it was sent --------
  async decision() {
    const t0 = new Date();
    const key = process.env.ISSUE_KEY;
    if (!/^AIDLC-\d+$/.test(key || '')) throw new Error(`bad issue key ${key}`);
    const issue = await jira('GET', `/issue/${key}?fields=status,labels,issuetype,description`);
    say(`### Decision on ${key}\n\n- run started ${t0.toISOString()}; issue type ${issue.fields.issuetype.name}, status now ${issue.fields.status.name}`);

    let log = [], start = 0;
    for (;;) {
      const p = await jira('GET', `/issue/${key}/changelog?startAt=${start}&maxResults=100`);
      log = log.concat(p.values); start += p.values.length;
      if (p.isLast || !p.values.length) break;
    }
    const decisions = log.filter((h) => h.items.some((i) => i.field === 'status' && ['Approved', 'Changes requested'].includes(i.toString)));
    const d = decisions.at(-1);
    if (!d) { say('- no move into Approved or Changes requested in the changelog: nothing to record'); return; }
    const to = d.items.find((i) => i.field === 'status').toString;
    say(`- changelog entry ${d.id}: ${d.author.displayName} (\`${d.author.accountId}\`, type ${d.author.accountType}) moved it to **${to}** at ${d.created}`);
    say(`- transition to run start: ${((t0 - new Date(d.created)) / 1000).toFixed(1)} s`);

    const back = async (why) => {
      say(`- **nothing recorded**: ${why}`);
      await comment(key, `Your decision was not recorded: ${why}`, `Checked by ${RUN_URL}`);
      if (issue.fields.status.name === to) await move(key, T.back);
    };

    // Role: the environment maps Jira accounts to Roles. The group cannot be read with this token.
    try { await jira('GET', '/group/member?groupname=aidlc-functional-expert'); say('- group membership readable'); }
    catch (e) { say(`- group membership not readable: ${e.message.slice(0, 120)}`); }
    if (d.author.accountId !== FE_ACCOUNT_ID) return back(`${d.author.displayName} does not hold Functional Expert in this environment.`);
    if (issue.fields.status.name !== to) return back(`the issue has moved on since (now ${issue.fields.status.name}).`);

    const lab = issue.fields.labels.find((l) => l.startsWith(`aidlc-pr-${REPO_NAME}-`));
    if (!lab) return back('the issue names no pull request of this repository.');
    const n = lab.split('-').at(-1);
    const pr = await gh('GET', `/repos/${GITHUB_REPOSITORY}/pulls/${n}`);
    if (pr.state !== 'open') return back(`pull request #${n} is ${pr.state}.`);

    // The commit the reviewer saw: the description in force when they moved the issue.
    const later = log.filter((h) => new Date(h.created) > new Date(d.created)).flatMap((h) => h.items).filter((i) => i.field === 'description');
    const shown = later.length ? commitIn(later[0].fromString || '') : commitIn(plain(issue.fields.description));
    say(`- commit shown to the reviewer: \`${shown}\`; head of #${n}: \`${pr.head.sha}\``);
    if (shown !== pr.head.sha) return back(`it was for commit ${shown?.slice(0, 7)}, but the pull request is now at ${pr.head.sha.slice(0, 7)}.`);

    // Idempotency: one review per changelog entry.
    const reviews = await gh('GET', `/repos/${GITHUB_REPOSITORY}/pulls/${n}/reviews?per_page=100`);
    if (reviews.some((r) => (r.body || '').includes(`Jira changelog entry: ${d.id}`))) { say(`- already recorded for entry ${d.id}: nothing to do`); return; }

    let note = '';
    if (to === 'Changes requested') {
      const { comments } = await jira('GET', `/issue/${key}/comment?orderBy=-created&maxResults=20`);
      const c = comments.find((x) => x.author.accountId === d.author.accountId && Math.abs(new Date(x.created) - new Date(d.created)) < 60000);
      if (c) say(`- comment ${c.id}, ${new Date(c.created) - new Date(d.created)} ms from the transition`);
      note = c ? plain(c.body).trim() : '';
      if (!note) return back('a request for changes needs a comment.');
    }

    const body = [
      `**${to === 'Approved' ? 'Approved' : 'Changes requested'} in Jira** by ${d.author.displayName} (Jira account \`${d.author.accountId}\`) as **Functional Expert**.`,
      '',
      `- Jira issue: ${key}`,
      `- Decided at: ${d.created}`,
      `- For commit: ${shown}`,
      `- Jira changelog entry: ${d.id}`,
      `- Recorded by: ${RUN_URL}`,
      ...(note ? ['', '> ' + note.split('\n').join('\n> ')] : []),
    ].join('\n');
    const r = await gh('POST', `/repos/${GITHUB_REPOSITORY}/pulls/${n}/reviews`, { commit_id: shown, event: to === 'Approved' ? 'APPROVE' : 'REQUEST_CHANGES', body }, PROXY_REVIEWER_TOKEN);
    say(`- review ${r.id} submitted as ${r.user.login}, state ${r.state}, at ${r.submitted_at}`);
    say(`- transition to review: ${((new Date(r.submitted_at) - new Date(d.created)) / 1000).toFixed(1)} s`);
    await comment(key, `Your decision was recorded on the pull request at ${r.submitted_at}.`);
  },
};

const cmd = process.argv[2];
if (!cmds[cmd]) throw new Error(`unknown command ${cmd}`);
await cmds[cmd]();
