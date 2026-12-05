// PROTOTYPE, throwaway. The Jira configuration made on 2026-12-05 for "Review issue in Jira",
// as it was run: pasted into the browser console of aidlc-sandbox.atlassian.net, signed in as
// a Jira administrator (the scripts' token lacks manage:jira-configuration). Kept as a record;
// ids are those the sandbox returned.
const H = { 'Content-Type': 'application/json', 'X-Atlassian-Token': 'no-check' };
const call = (m, u, b) => fetch(u, { method: m, headers: H, body: b && JSON.stringify(b) });

// 1. Two groups. Groups stay editable on Free; project roles and the permission scheme do not.
await call('POST', '/rest/api/3/group', { name: 'aidlc-functional-expert' }); // 5e1d9bed-8560-43c0-bfd4-9c785f5e94d5
await call('POST', '/rest/api/3/group', { name: 'aidlc-product' });           // 8561298e-43b7-4a28-8811-4e44bf235fcf
await call('POST', '/rest/api/3/group/user?groupId=5e1d9bed-8560-43c0-bfd4-9c785f5e94d5', { accountId: '712020:76c95afb-a9e6-43db-855e-3b27bcea318b' });
await call('POST', '/rest/api/3/group/user?groupId=8561298e-43b7-4a28-8811-4e44bf235fcf', { accountId: '<the account of the scripts token>' });

// 2. A transition screen with no fields: Jira adds the comment box to every transition screen.
await call('POST', '/rest/api/3/screens', { name: 'AIDLC Review: request changes' }); // 10003

// 3. The issue type, added to the project's issue type scheme.
await call('POST', '/rest/api/3/issuetype', { name: 'Review', type: 'standard', hierarchyLevel: 0 }); // 10005
await call('PUT', '/rest/api/3/issuetypescheme/10142/issuetype', { issueTypeIds: ['10005'] });

// 4. Statuses and workflow in one call. Status references must be UUIDs.
const FE = '5e1d9bed-8560-43c0-bfd4-9c785f5e94d5', PRODUCT = '8561298e-43b7-4a28-8811-4e44bf235fcf';
const [W, A, CR, M, C] = Array.from({ length: 5 }, () => crypto.randomUUID());
const only = (g) => ({ operation: 'ALL', conditions: [{ ruleKey: 'system:restrict-issue-transition', parameters: { groupIds: g } }] });
await call('POST', '/rest/api/3/workflows/create', {
  scope: { type: 'GLOBAL' },
  statuses: [
    { name: 'Waiting for review', statusCategory: 'TODO', statusReference: W },        // 10002
    { name: 'Approved', statusCategory: 'IN_PROGRESS', statusReference: A },           // 10003
    { name: 'Changes requested', statusCategory: 'IN_PROGRESS', statusReference: CR }, // 10004
    { name: 'Merged', statusCategory: 'DONE', statusReference: M },                    // 10005
    { id: '6', name: 'Closed', statusCategory: 'DONE', statusReference: C },           // existing
  ],
  workflows: [{
    name: 'AIDLC Review workflow',
    statuses: [W, A, CR, M, C].map((s) => ({ statusReference: s, properties: {} })),
    transitions: [
      { id: '1', name: 'Create', type: 'INITIAL', toStatusReference: W, links: [] },
      { id: '11', name: 'Approve', type: 'DIRECTED', toStatusReference: A, links: [{ fromStatusReference: W }], conditions: only(FE) },
      { id: '21', name: 'Request changes', type: 'DIRECTED', toStatusReference: CR, links: [{ fromStatusReference: W }], conditions: only(FE),
        transitionScreen: { ruleKey: 'system:transition-screen', parameters: { screenId: '10003' } },
        validators: [{ ruleKey: 'system:validate-field-value', parameters: { ruleType: 'fieldRequired', fieldsRequired: 'comment', ignoreContext: 'true',
          errorMessage: 'Write what has to change, naming the epic. A request without a comment is not recorded.' } }] },
      { id: '31', name: 'Back to review', type: 'DIRECTED', toStatusReference: W, links: [{ fromStatusReference: A }, { fromStatusReference: CR }], conditions: only(PRODUCT) },
      { id: '41', name: 'Merge', type: 'GLOBAL', toStatusReference: M, links: [], conditions: only(PRODUCT) },
      { id: '51', name: 'Close', type: 'GLOBAL', toStatusReference: C, links: [], conditions: only(PRODUCT) },
    ],
  }],
});

// 5. Map the type to the workflow in the project's (simplified, active) workflow scheme: draft,
// map, publish. Publishing asks for status mappings even when no issue of the type exists.
await call('POST', '/rest/api/3/workflowscheme/10001/createdraft');
await call('PUT', '/rest/api/3/workflowscheme/10001/draft/issuetype/10005', { issueType: '10005', workflow: 'AIDLC Review workflow' });
await call('POST', '/rest/api/3/workflowscheme/10001/draft/publish', { statusMappings: [
  { issueTypeId: '10005', statusId: '10000', newStatusId: '10002' },
  { issueTypeId: '10005', statusId: '3', newStatusId: '10004' },
  { issueTypeId: '10005', statusId: '10001', newStatusId: '10005' },
] });
