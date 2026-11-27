import React from 'react';
import { DateFilter, FormulaConfig } from '../types';
import { SEVERITY_ALIASES, DEPENDABOTS_TAG } from '../utils/metricsEngine';
import { GENERIC_WRAPPER_TAGS } from '../utils/projectMatcher';

// Settings -> Formula Rules: every rule the analytics use, from the Jira sync to the Security Seal.
// Read-only. Live values (statuses, keywords, columns, lists) come from the current settings; the fixed
// rules describe src/utils/metricsEngine.ts, projectMatcher.ts, excelParser.ts, the Jira plugin in
// vite.config.ts and sealFromCounts in tracker/shared/report.js. Change the text here when those change.

interface Props {
  config: FormulaConfig;
  dateFilter: DateFilter;
  targetCount: number;
  targetOnly: boolean;
  aliasCount: number;
  deletedCount: number;
  jiraFields: { severityField: string; securityDueDateField: string; securityTypeField: string };
  lastSyncedAt: string;
  onOpenEditor: () => void;
}

const tone = {
  brand: 'var(--color-brand-primary)',
  success: 'var(--color-feedback-success)',
  warning: 'var(--color-feedback-warning)',
  danger: 'var(--color-feedback-danger)',
  info: 'var(--color-feedback-info)',
  muted: 'var(--color-text-base-muted)',
};

const Code: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <code className="font-mono text-[11px] text-slate-200 bg-slate-800 rounded px-1 py-0.5">{children}</code>
);

const Section: React.FC<{ n: number; title: string; intro?: React.ReactNode; children: React.ReactNode }> = ({ n, title, intro, children }) => (
  <section className="space-y-3">
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: tone.brand }}>Step {n}</p>
      <h3 className="text-base font-bold text-white">{title}</h3>
      {intro && <p className="text-xs text-slate-400 mt-0.5">{intro}</p>}
    </div>
    {children}
  </section>
);

const Card: React.FC<{ label: string; color: string; formula?: React.ReactNode; children?: React.ReactNode }> = ({ label, color, formula, children }) => (
  <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-2">
    <span className="text-xs font-semibold uppercase" style={{ color }}>{label}</span>
    {formula && <p className="text-xs text-slate-200 font-mono leading-relaxed">{formula}</p>}
    {children && <div className="text-[11px] text-slate-400 space-y-1.5 leading-relaxed">{children}</div>}
  </div>
);

const Table: React.FC<{ head: string[]; rows: React.ReactNode[][] }> = ({ head, rows }) => (
  <div className="cs-table-shell overflow-x-auto">
    <table className="cs-data-table w-full text-xs">
      <thead>
        <tr>{head.map(h => <th key={h} className="text-left px-3 py-2 font-semibold">{h}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>{r.map((c, j) => <td key={j} className="px-3 py-2 align-top">{c}</td>)}</tr>
        ))}
      </tbody>
    </table>
  </div>
);

const list = (items: string[]) => items.filter(Boolean).join(', ') || '—';

export function FormulaRulesPage({ config, dateFilter, targetCount, targetOnly, aliasCount, deletedCount, jiraFields, lastSyncedAt, onOpenEditor }: Props) {
  const col = config.columnMapping;
  const riskAccepted = config.riskAcceptedStatuses || ['Risk Accepted'];
  const range = dateFilter.startDate || dateFilter.endDate
    ? `${dateFilter.startDate || 'any'} to ${dateFilter.endDate || 'any'}`
    : 'All dates (no range set)';
  const pattern = config.platformNamingPattern || '{project} {platform}';
  const lastSync = lastSyncedAt ? new Date(lastSyncedAt).toLocaleString() : 'Not synced from this browser yet';

  return (
    <div className="space-y-8">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">Formula Rules &amp; Data Flow</h2>
          <p className="text-xs text-slate-400">
            Every rule the analytics use, in order: how Jira issues come in, which application each issue is counted for, and how each number is worked out.
            Values in <Code>code</Code> are your current settings.
          </p>
        </div>
        <button
          onClick={onOpenEditor}
          className="shrink-0 px-3.5 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold transition"
        >
          Launch Formula Editor
        </button>
      </div>

      {/* 1. Sync */}
      <Section n={1} title="Getting issues from Jira" intro={<>Last sync in this browser: {lastSync}.</>}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card label="Settings → Jira Integration (own token)" color={tone.brand}>
            <p>Uses the saved Jira profile (base URL, email, API token, Filter ID or JQL). Users can only reach the team's Jira site.</p>
            <p>An admin's sync <b>replaces the shared dataset</b> for everyone (saved to the database); a user's sync only changes their own browser.</p>
            <p>Auto-sync, when turned on, repeats this every 15 minutes while an admin has the app open.</p>
          </Card>
          <Card label="Project Metrics → Sync from Jira (everyone)" color={tone.info}>
            <p>Uses the server's own Jira settings; no credentials leave the browser.</p>
            <p>The server reuses one result for 60 seconds, so repeated clicks don't hit Jira again.</p>
            <p>The result replaces the data <b>in the user's own browser only</b>. Anyone with a saved Jira profile syncs with it instead, as on the left.</p>
          </Card>
          <Card label="When the app opens" color={tone.muted}>
            <p>1. Loads the shared saved dataset.</p>
            <p>2. If that is empty, reads the server's Jira.</p>
            <p>3. If that is empty too, loads the bundled <Code>All Issues.xlsx</Code>.</p>
          </Card>
        </div>
        <Card label="What is fetched" color={tone.brand} formula={<>GET /rest/api/3/search/jql?jql=filter = &lt;Filter ID&gt; (or your JQL)</>}>
          <p>100 issues per page, every page (up to 500 pages). A Jira sync always <b>replaces</b> the whole dataset; it never merges. Use Import Excel to merge or append.</p>
        </Card>
      </Section>

      {/* 2. Field mapping */}
      <Section n={2} title="Turning each Jira issue into a row" intro="Each Jira field becomes a column; the column mapping below then decides which column feeds each rule.">
        <Table
          head={['Jira field', 'Column in the app', 'Mapped as', 'Used for']}
          rows={[
            [<Code>key</Code>, 'Key', <Code>{col.keyColumn}</Code>, 'Issue ID; duplicates are matched on it when merging imports'],
            [<Code>project.name</Code>, 'Project', <Code>{col.projectColumn}</Code>, 'Which application (step 4)'],
            [<Code>summary</Code>, 'Summary', <Code>{col.summaryColumn}</Code>, 'Platform keywords, [App] tags, Dependabots tag'],
            [<Code>created</Code>, 'Created', <Code>{col.createdColumn}</Code>, 'Found'],
            [<Code>statuscategorychangedate</Code>, 'Status Category Changed', <Code>{col.statusChangeColumn}</Code>, 'Resolved'],
            [<Code>status.name</Code>, 'Status', <Code>{col.statusColumn}</Code>, 'Resolved, Outstanding, Risk Accepted, Cancelled ("Open" when blank)'],
            [<><Code>{jiraFields.severityField || '—'}</Code>, falls back to <Code>priority.name</Code></>, 'Severity', <Code>{col.severityColumn || 'auto'}</Code>, 'Severity breakdown and Security Seal'],
            [<><Code>{jiraFields.securityDueDateField || '—'}</Code>, falls back to <Code>duedate</Code></>, 'Security Due Date', <Code>{col.securityDueDateColumn || 'auto'}</Code>, 'Overdue'],
            [<Code>{jiraFields.securityTypeField || '—'}</Code>, 'Security Type', '—', 'Shown in the issue details'],
            [<Code>issuetype.name</Code>, 'Issue Type', <Code>{col.issueTypeColumn || 'auto'}</Code>, 'Shown in the issue list'],
            [<Code>priority.name</Code>, 'Priority', <Code>{col.priorityColumn || 'auto'}</Code>, 'Severity when no severity value'],
            [<Code>assignee.displayName</Code>, 'Assignee', <Code>{col.assigneeColumn || 'auto'}</Code>, 'Shown in the issue list'],
          ]}
        />
        <p className="text-[11px] text-slate-400">
          Dates are stored as <Code>YYYY-MM-DD</Code>. Blank columns in the mapping are found automatically by header name (Excel and CSV imports use the same mapping).
        </p>
      </Section>

      {/* 3. Hidden */}
      <Section n={3} title="Issues left out of the analytics">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card label="Cancelled" color={tone.muted} formula="Status IN CancelledList">
            <p>Cancelled statuses: <Code>{list(config.cancelledStatuses)}</Code></p>
            <p>Kept in the saved data so an assessment report can count an issue cancelled after its resolution date, but hidden from every analytics page.</p>
          </Card>
          <Card label="Decommissioned / deleted apps" color={tone.muted}>
            <p>Apps decommissioned in the Assessment Tracker are left out for everyone.</p>
            <p>Deleted projects ({deletedCount}) are hidden, unless they are on the Target Project List.</p>
          </Card>
          <Card label="Not on the Target Project List" color={tone.muted}>
            <p>While the list has entries ({targetCount}), an issue that matches no list app (step 4) is not counted anywhere.</p>
            <p>"Show only target projects" is <b>{targetOnly ? 'On' : 'Off'}</b>.</p>
          </Card>
        </div>
      </Section>

      {/* 4. Application assignment */}
      <Section
        n={4}
        title="Which application an issue is counted for"
        intro={<>Each issue counts for <b>one</b> application. Merge rules ({aliasCount}) rename projects first. The first rule that matches wins.</>}
      >
        <Card label="Platform (iOS / Android / Web)" color={tone.info} formula={<>Summary contains {config.iosKeyword} → iOS · {config.aosKeyword} → Android · neither → Web / General</>}>
          <p>Also recognised: <Code>(IOS)</Code>, <Code>iOS</Code>, <Code>iPhone</Code> for iOS; <Code>(AOS)</Code>, <Code>Android</Code> for Android{config.additionalKeywords?.length ? <>; custom: {config.additionalKeywords.map(k => <Code key={k.tag}>{k.tag} → {k.name}</Code>)}</> : null}. Keywords are {config.caseSensitiveKeywords ? 'case-sensitive' : 'not case-sensitive'}.</p>
          <p>An iOS issue can only count for an iOS app (e.g. <Code>Staffcentral IOS</Code>), Android for an Android app, and a Web issue only for the plain app name. If the Summary has no platform word, a platform in the Jira project name is used.</p>
        </Card>

        <Table
          head={['#', 'Rule (with a Target Project List)', 'Example']}
          rows={[
            ['1', <>"AI" prefix: <Code>AI &lt;App&gt;</Code> counts for <Code>&lt;App&gt;</Code> when there is no <Code>AI &lt;App&gt;</Code> on the list.</>, '[AI Staffcentral] → Staffcentral'],
            ['2', <>Summary tags: the <b>last</b> <Code>[Tag]</Code> in the Summary that equals a list app (full name first, then the name without "App" / "Project"). This wins even when the issue is in another app's Jira project.</>, '[Neo flow] in the NEO project → NEO Flow'],
            ['3', <>Own Jira project: no tag named a list app, and the issue's Jira project is not a shared one and equals a list app.</>, 'Untagged CSREW issue → Rewards'],
            ['4', <>Closest name: list apps are tried longest name first, against the tags and the project, so a shorter tag never claims a longer app.</>, '[Payroll Flow] → Payroll Flow, not Payroll'],
            ['5', <>Exact project name: the project (or the app taken from its tags) equals a list app.</>, 'Project "Genesis" → Genesis'],
            ['6', <>No match: the issue is not counted.</>, '[github] with no app tag'],
          ]}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card label="Shared Jira projects (never an app name)" color={tone.muted}>
            <p>Issues in these projects are assigned by their Summary tags instead:</p>
            <p><Code>{Array.from(GENERIC_WRAPPER_TAGS).join(', ')}</Code></p>
            <p>Plain Summary text is never matched; only <Code>[bracket]</Code> tags count.</p>
          </Card>
          <Card label="Without a Target Project List" color={tone.muted} formula={<>App = {pattern.replace('{project}', '<Project>').replace('{platform}', '<Platform>')}</>}>
            <p>The app is the first <Code>[Tag]</Code> in the Summary that is not a shared or platform tag; with no such tag, it is the Jira project.</p>
            <p>Split by platform is <b>{config.splitProjectsByPlatform ? 'On' : 'Off'}</b>{config.splitProjectsByPlatform ? '; Web / General issues keep the plain name.' : '.'}</p>
          </Card>
        </div>
      </Section>

      {/* 5. Counting */}
      <Section n={5} title="Counting formulas" intro={<>DateRange is the date filter at the top of the page, start and end included. Current: <b>{range}</b>.</>}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <Card label="Found" color={tone.brand} formula={<>COUNT_IF("{col.createdColumn}" in DateRange)</>}>
            <p>Split into iOS / Android / Web by the platform from step 4. Found = iOS + Android + Web.</p>
          </Card>
          <Card label="Resolved" color={tone.success} formula={<>COUNT_IF("{col.statusChangeColumn}" in DateRange AND Status IN DoneList)</>}>
            <p>Done statuses: <Code>{list(config.doneStatuses)}</Code></p>
            <p>With no status-change date, the issue counts only when no date range is set.</p>
          </Card>
          <Card label="Resolution rate" color={tone.success} formula="Resolved ÷ Found × 100">
            <p>0% when nothing was found in the range. Resolved can include issues found before the range, so the rate can be above 100%.</p>
          </Card>
          <Card label="Outstanding / Backlog" color={tone.warning} formula="COUNT_IF(Status NOT IN DoneList AND NOT IN CancelledList AND NOT IN RiskAcceptedList)">
            <p>Today's open issues; the date range does not apply.</p>
          </Card>
          <Card label="Risk Accepted" color={tone.muted} formula="COUNT_IF(Status IN RiskAcceptedList)">
            <p>Risk accepted statuses: <Code>{list(riskAccepted)}</Code>. Not counted as backlog or overdue.</p>
          </Card>
          <Card label="Overdue" color={tone.danger} formula="COUNT_IF(SecurityDueDate < Today AND Outstanding)">
            <p>Uses the Security Due Date; issues without one are never overdue. The date range does not apply.</p>
          </Card>
          <Card label="Dependabots" color={tone.info} formula={<>Summary contains "{DEPENDABOTS_TAG}"</>}>
            <p>The Dependabots page uses the same formulas on these issues only. They are also included in Project Metrics.</p>
          </Card>
          <Card label="All time" color={tone.muted} formula="COUNT(all issues mapped to the app)">
            <p>Any date and any status except Cancelled.</p>
          </Card>
        </div>

        <Table
          head={['Severity', 'Severity / priority values that count as it (any case)']}
          rows={(['critical', 'high', 'medium', 'low'] as const).map(level => [
            <b className="capitalize">{level}</b>,
            <Code>{SEVERITY_ALIASES[level].join(', ')}</Code>,
          ])}
        />
        <p className="text-[11px] text-slate-400">Severity comes from the Severity column, or Priority when it is blank. Any other value is "Unclassified": counted in totals but not in a severity breakdown.</p>
      </Section>

      {/* 6. Seal */}
      <Section n={6} title="Security Seal" intro="From each app's Outstanding issues by severity. The first row that fits is the seal; the same formula is used in the assessment report.">
        <Table
          head={['Seal', 'Critical', 'High', 'Medium', 'Low']}
          rows={[
            [<b>Secure</b>, '0', '0', '≤ 15', '≤ 15'],
            [<b>Protected</b>, '0', '0', '≤ 30', '≤ 30'],
            [<b>Defended</b>, '0', '≤ 30', '≤ 50', '≤ 50'],
            [<b>Vulnerable</b>, '0', '≤ 50', '≤ 50', '≤ 50'],
            [<b>Exposed</b>, '≤ 50', '≤ 50', '≤ 50', '≤ 50'],
            [<b>Compromised</b>, 'anything else', '', '', ''],
          ]}
        />
      </Section>
    </div>
  );
}
