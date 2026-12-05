// PROTOTYPE, throwaway. Deletes every issue labelled aidlc-prototype-32 (sub-tasks with their parent).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
const env = Object.fromEntries(readFileSync(join(homedir(), '.config/aidlc-sandbox/jira.env'), 'utf8').split('\n')
  .filter((l) => /^[A-Z_]+=/.test(l)).map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, '')]; }));
const API = `https://api.atlassian.com/ex/jira/${env.JIRA_CLOUD_ID}/rest/api/3`;
const headers = { Authorization: 'Basic ' + Buffer.from(`${env.JIRA_EMAIL}:${env.JIRA_API_TOKEN}`).toString('base64'), Accept: 'application/json', 'Content-Type': 'application/json' };
const r = await (await fetch(`${API}/search/jql`, { method: 'POST', headers, body: JSON.stringify({ jql: 'labels = "aidlc-prototype-32" AND issuetype != Sub-task', fields: ['summary'], maxResults: 100 }) })).json();
for (const i of r.issues ?? []) {
  const res = await fetch(`${API}/issue/${i.key}?deleteSubtasks=true`, { method: 'DELETE', headers });
  console.log(i.key, res.status);
}
