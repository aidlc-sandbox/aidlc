// PROTOTYPE, throwaway. "Review issue in Jira": creates three variants of the review issue for
// one Planning pull request on the sandbox project AIDLC, so a reviewer with no GitHub account
// can look at them. Run: node prototype/review-issue-in-jira/create-variants.mjs [A|B|C ...]
// Every issue gets the label aidlc-prototype-32; delete them with cleanup.mjs.
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname, basename } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const env = Object.fromEntries(
  readFileSync(join(homedir(), '.config/aidlc-sandbox/jira.env'), 'utf8')
    .split('\n').filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, '')]; }),
);
const API = `https://api.atlassian.com/ex/jira/${env.JIRA_CLOUD_ID}/rest/api/3`;
const AUTH = 'Basic ' + Buffer.from(`${env.JIRA_EMAIL}:${env.JIRA_API_TOKEN}`).toString('base64');
const REVIEWER = '712020:76c95afb-a9e6-43db-855e-3b27bcea318b'; // Functional Expert (sandbox)
const LABEL = 'aidlc-prototype-32';
let HEAD = '4f9e2c1';
const PR = 'aidlc-sandbox/aidlc-dep pull request #12';

async function jira(method, path, body, extraHeaders = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { Authorization: AUTH, Accept: 'application/json', ...(body && !(body instanceof FormData) ? { 'Content-Type': 'application/json' } : {}), ...extraHeaders },
    body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${text}`);
  return text ? JSON.parse(text) : null;
}

// ---- tiny Markdown subset -> ADF and HTML ------------------------------------------------
const read = (p) => readFileSync(join(here, 'sample', p), 'utf8').replace(/^---\n[\s\S]*?\n---\n/, '');
const frontMatter = (p) => readFileSync(join(here, 'sample', p), 'utf8').match(/^---\n([\s\S]*?)\n---/)[1];

function inline(s) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let last = 0, m;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ type: 'text', text: s.slice(last, m.index) });
    const t = m[0];
    if (t.startsWith('**')) out.push({ type: 'text', text: t.slice(2, -2), marks: [{ type: 'strong' }] });
    else out.push({ type: 'text', text: t.slice(1, -1), marks: [{ type: 'code' }] });
    last = m.index + t.length;
  }
  if (last < s.length) out.push({ type: 'text', text: s.slice(last) });
  return out;
}
const para = (s) => ({ type: 'paragraph', content: inline(s) });

function blocks(md, { headingOffset = 0, dropH1 = false } = {}) {
  const lines = md.split('\n');
  const out = [];
  for (let i = 0; i < lines.length;) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^(#+) (.*)/))) {
      if (!(dropH1 && m[1].length === 1)) out.push({ type: 'heading', attrs: { level: Math.min(6, m[1].length + headingOffset) }, content: inline(m[2]) });
      i++;
    } else if (/^\|/.test(l)) {
      const rows = [];
      while (i < lines.length && /^\|/.test(lines[i])) { if (!/^\|[\s|-]+\|$/.test(lines[i])) rows.push(lines[i]); i++; }
      out.push({ type: 'table', attrs: { isNumberColumnEnabled: false, layout: 'default' }, content: rows.map((r, ri) => ({
        type: 'tableRow',
        content: r.replace(/^\||\|$/g, '').split('|').map((c) => ({ type: ri === 0 ? 'tableHeader' : 'tableCell', content: [para(c.trim())] })),
      })) });
    } else if (/^(- |\d+\. )/.test(l)) {
      const ordered = /^\d+\. /.test(l);
      const items = [];
      while (i < lines.length && (/^(- |\d+\. )/.test(lines[i]) || /^ {2,}\S/.test(lines[i]))) {
        if (/^ {2,}\S/.test(lines[i])) items[items.length - 1] += ' ' + lines[i].trim();
        else items.push(lines[i].replace(/^(- |\d+\. )/, ''));
        i++;
      }
      out.push({ type: ordered ? 'orderedList' : 'bulletList', content: items.map((t) => ({ type: 'listItem', content: [para(t)] })) });
    } else {
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(#|\||- |\d+\. )/.test(lines[i])) buf.push(lines[i++].trim());
      out.push(para(buf.join(' ')));
    }
  }
  return out;
}

function html(md) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const inl = (s) => esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>');
  const node = (b) => {
    switch (b.type) {
      case 'heading': return `<h${b.attrs.level}>${b.content.map((t) => t.text).join('')}</h${b.attrs.level}>`;
      case 'paragraph': return `<p>${inl(b._src ?? b.content.map((t) => (t.marks?.[0]?.type === 'strong' ? `**${t.text}**` : t.marks ? '`' + t.text + '`' : t.text)).join(''))}</p>`;
      case 'bulletList': case 'orderedList': { const tag = b.type === 'bulletList' ? 'ul' : 'ol'; return `<${tag}>${b.content.map((li) => `<li>${node(li.content[0]).slice(3, -4)}</li>`).join('')}</${tag}>`; }
      case 'table': return `<table>${b.content.map((r) => `<tr>${r.content.map((c) => { const t = c.type === 'tableHeader' ? 'th' : 'td'; return `<${t}>${node(c.content[0]).slice(3, -4)}</${t}>`; }).join('')}</tr>`).join('')}</table>`;
    }
    return '';
  };
  return blocks(md).map(node).join('\n');
}

// ---- shared pieces ----------------------------------------------------------------------
const epics = readdirSync(join(here, 'sample/docs/epics')).map((f) => f.replace(/\.md$/, '')).sort();
const title = (id) => frontMatter(`docs/epics/${id}.md`).match(/^title: (.*)$/m)[1];
const goal = (id) => read(`docs/epics/${id}.md`).split(/^## Goal\n/m)[1].split(/\n\n/)[0].replace(/\n/g, ' ').trim();
const prBody = readFileSync(join(here, 'sample/pr-body.md'), 'utf8');
const section = (name) => prBody.split(/^## /m).find((s) => s.startsWith(name)).replace(/^.*\n/, '');

const panel = (panelType, content) => ({ type: 'panel', attrs: { panelType }, content });
const decide = (how) => panel('info', [
  para(`**What you decide.** The epics of the Depreciation bounded context: do they say what the functional specification says? You decide as **Functional Expert**. The Product Manager reviews the same proposal on GitHub; both of you must approve.`),
  para(`**Version.** This issue shows the proposal at commit \`${HEAD}\` of ${PR}. Your decision counts only for this version.`),
  para(how),
]);
const gesture = '**How to answer.** Use the buttons of the status menu. **Approve** if the epics are right. **Request changes** if not: the comment is required; write what has to change and name the epic (for example "DEP-E04: ..."). You will get an email when the proposal comes back to you.';
const summaryAndQuestions = () => [
  { type: 'heading', attrs: { level: 2 }, content: inline('What the agent says') },
  ...blocks(section('Summary')),
  { type: 'heading', attrs: { level: 2 }, content: inline('Open questions from the agent') },
  para('The agent could not ask while it worked, so it made these assumptions. Answer them in your comment if you disagree.'),
  ...blocks(section('Open questions')),
];
const expand = (t, content) => ({ type: 'expand', attrs: { title: t }, content });
const doc = (content) => ({ type: 'doc', version: 1, content });

async function create(fields) {
  const r = await jira('POST', '/issue', { fields: {
    project: { key: env.JIRA_PROJECT_KEY || 'AIDLC' },
    customfield_10042: { id: '10020' }, // Delivery Team: Asset Accounting
    labels: [LABEL, 'aidlc-review'],
    assignee: { accountId: REVIEWER },
    ...fields,
  } });
  return r.key;
}


const descriptionB = () => doc([
  decide(gesture + ' The proposal is in the attached PDF files: one for the Plan and one per epic.'),
  { type: 'heading', attrs: { level: 2 }, content: inline('What is proposed') },
  ...blocks([
    '| Epic | Goal | File |', '| --- | --- | --- |',
    `| Plan | The index of the epics, for context | DEP-PLAN_${HEAD}.pdf |`,
    ...epics.map((id) => `| ${id} ${title(id)} | ${goal(id)} | ${id}_${HEAD}.pdf |`),
  ].join('\n')),
  ...summaryAndQuestions(),
]);

async function attachB(key) {
  const out = join(here, 'out'); mkdirSync(out, { recursive: true });
  const chrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
  const css = 'body{font:14px/1.5 -apple-system,Helvetica,sans-serif;margin:2cm}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 8px;text-align:left}code{background:#f3f3f3;padding:0 3px}footer{color:#777;font-size:11px;margin-top:2em}';
  const form = new FormData();
  for (const [p, name] of [['docs/plan.md', `DEP-PLAN_${HEAD}.pdf`], ...epics.map((id) => [`docs/epics/${id}.md`, `${id}_${HEAD}.pdf`])]) {
    const h = join(out, basename(name, '.pdf') + '.html');
    writeFileSync(h, `<!doctype html><meta charset=utf-8><style>${css}</style>${html(read(p))}<footer>${p} at commit ${HEAD}</footer>`);
    const pdf = join(out, name);
    execFileSync(chrome, ['--headless', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${pdf}`, 'file://' + h], { stdio: 'ignore' });
    form.append('file', new Blob([readFileSync(pdf)], { type: 'application/pdf' }), name);
  }
  await jira('POST', `/issue/${key}/attachments`, form, { 'X-Atlassian-Token': 'no-check' });
}

const comment = (key, md) => jira('POST', `/issue/${key}/comment`, { body: doc(blocks(md)) });
const transition = (key, id) => jira('POST', `/issue/${key}/transitions`, { transition: { id } });

// What the product does on GitHub events, simulated by hand.
const events = {
  // A Revision was pushed: new PDFs, new commit in the description, the agent's reply, back to waiting.
  async revise(key, head, replyFile) {
    HEAD = head;
    const { fields } = await jira('GET', `/issue/${key}?fields=attachment`);
    for (const a of fields.attachment) await jira('DELETE', `/attachment/${a.id}`);
    await jira('PUT', `/issue/${key}`, { fields: { description: descriptionB() } });
    await attachB(key);
    await comment(key, readFileSync(replyFile, 'utf8').replaceAll('{HEAD}', head));
    await transition(key, '31');
  },
  // Anything the product only reports: the other owner's review, a stopped Work item.
  async say(key, file) { await comment(key, readFileSync(file, 'utf8')); },
  async merge(key, file) { if (file) await comment(key, readFileSync(file, 'utf8')); await transition(key, '41'); },
  async close(key, file) { if (file) await comment(key, readFileSync(file, 'utf8')); await transition(key, '51'); },
};

// ---- variants ---------------------------------------------------------------------------
const variants = {
  // A: everything inline in one issue, each artifact in a collapsible section.
  async A() {
    const content = [
      decide(gesture),
      ...summaryAndQuestions(),
      { type: 'heading', attrs: { level: 2 }, content: inline('The proposal') },
      expand('Plan: Depreciation (the index of the epics, for context)', blocks(read('docs/plan.md'), { headingOffset: 1, dropH1: true })),
      ...epics.map((id) => expand(`${id} ${title(id)}`, blocks(read(`docs/epics/${id}.md`), { headingOffset: 1, dropH1: true }))),
    ];
    return create({ issuetype: { id: '10004' }, summary: 'Review: DEP Planning, the Plan and 5 epics [A inline]', description: doc(content) });
  },

  // B: a short issue, the artifacts as PDF attachments rendered from the Markdown.
  async B() {
    const key = await create({ issuetype: { id: '10005' }, summary: 'Review: DEP Planning, the Plan and 5 epics', description: descriptionB() });
    await attachB(key);
    return key;
  },

  // C: the review issue holds the Plan inline; each epic is a sub-task, so remarks can be
  // made per epic as comments on its sub-task.
  async C() {
    const content = [
      decide(gesture.replace('write in the comment what is wrong, naming the epic (for example "DEP-E04: ...")', 'write in the comment what is wrong. Remarks about one epic can also go as comments on its sub-task below; they are collected with your decision')),
      ...summaryAndQuestions(),
      { type: 'heading', attrs: { level: 2 }, content: inline('The Plan') },
      ...blocks(read('docs/plan.md'), { headingOffset: 1, dropH1: true }),
      { type: 'heading', attrs: { level: 2 }, content: inline('The epics') },
      para('One sub-task per epic, listed below. Open one to read it.'),
    ];
    const key = await create({ issuetype: { id: '10004' }, summary: 'Review: DEP Planning, the Plan and 5 epics [C sub-tasks]', description: doc(content) });
    for (const id of epics) {
      await create({ issuetype: { id: "10001" }, parent: { key }, assignee: null, summary: `${id} ${title(id)}`,
        description: doc([para(`Proposed epic, at commit \`${HEAD}\`. Part of the review ${key}; approve or ask for changes there.`), ...blocks(read(`docs/epics/${id}.md`), { dropH1: true })]) });
    }
    return key;
  },
};

const [cmd, ...args] = process.argv.slice(2);
if (events[cmd]) { await events[cmd](...args); console.log(cmd, args[0], 'done'); }
else for (const v of cmd ? [cmd, ...args] : ['A', 'B', 'C']) console.log(v, `${env.JIRA_SITE_URL}/browse/${await variants[v]()}`);
