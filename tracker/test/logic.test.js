import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHECKS, LEGACY_CHECKS, NA, normalizeChecks, checksDone, checksNa, appStatus, completion, overallStatus, monitoringScore, monitoringSummary, timeStats, timeBySize, timeByGroup, estimateMinutes, vsEstimate } from '../shared/logic.js';

const all = Object.fromEntries(CHECKS.map((c) => [c.key, true]));
const app = (over) => ({ checks: {}, dependabots: 'Not Started', codeReview: 'Not Started', report: 'Not Started', priority: 'Large', ...over });

test('App status follows the 14 checklist items', () => {
  assert.equal(CHECKS.length, 14);
  assert.equal(appStatus({}), 'Not Started');
  assert.equal(appStatus({ informationGathering: true }), 'In Progress');
  assert.equal(appStatus(all), 'Uploaded');
});

test('completion: App 40 + 20 per finished deliverable (matches the Excel ladder)', () => {
  assert.equal(completion(app({ checks: all, dependabots: 'Done', codeReview: 'Done - N/A', report: 'Done - Uploaded' })), 100);
  assert.equal(completion(app({ checks: all, dependabots: 'No repository', codeReview: 'Done' })), 80);
  assert.equal(completion(app({ dependabots: 'Done', codeReview: 'Done', report: 'Done' })), 60);
  assert.equal(completion(app({ checks: all })), 40);
  assert.equal(completion(app({ report: 'Done' })), 20);
  assert.equal(completion(app({})), 0);
});

test('status and monitoring score', () => {
  assert.equal(overallStatus(app({ checks: { informationGathering: true }, dependabots: 'Done', codeReview: 'Done', report: 'Done' })), 'In Progress');
  const done = app({ checks: all, dependabots: 'Done', codeReview: 'Done', report: 'Done' });
  assert.equal(overallStatus(done), 'Done');
  assert.equal(monitoringScore(done), 3);
  assert.equal(monitoringScore({ ...done, priority: 'Critical' }), 4);
  assert.equal(monitoringScore(app({})), 0);
});

test('monitoring summary totals', () => {
  const done = app({ checks: all, dependabots: 'Done', codeReview: 'Done', report: 'Done', seal: 'Secure' });
  const s = monitoringSummary([done, app({ priority: 'Small' }), { ...done, priority: 'Medium' }]);
  assert.equal(s.goalPoints, 3 + 1 + 2);
  assert.equal(s.currentPoints, 5);
  assert.equal(s.done, 2);
  assert.equal(s.seals.Secure, 2);
});

test('time spent: range ignores apps with no time recorded', () => {
  const rows = [
    { priority: 'Large', timeSpent: 360 },
    { priority: 'Large', timeSpent: 2600 },
    { priority: 'Large', timeSpent: null },
    { priority: 'Small', timeSpent: 0 },
  ];
  assert.deepEqual(timeStats(rows.slice(0, 3)), { apps: 3, recorded: 2, min: 360, max: 2600, avg: 1480, total: 2960 });
  const t = timeBySize(rows);
  assert.deepEqual(t.bySize.map((x) => x.size), ['Large', 'Small']);
  assert.equal(t.bySize[1].recorded, 0);
  assert.equal(t.bySize[1].min, null);
  assert.equal(t.overall.recorded, 2);
  assert.equal(t.overall.total, 2960);
});

test('time spent per group: most total time first, blank key kept', () => {
  const rows = [
    { securityTester: 'NasQ', timeSpent: 120 },
    { securityTester: 'ZionM', timeSpent: 600 },
    { securityTester: 'NasQ', timeSpent: 60 },
    { securityTester: '', timeSpent: null },
  ];
  const g = timeByGroup(rows, (r) => r.securityTester);
  assert.deepEqual(g.map((x) => [x.key, x.apps, x.recorded, x.total]), [['ZionM', 1, 1, 600], ['NasQ', 2, 2, 180], ['', 1, 0, 0]]);
  assert.equal(g[1].min, 60);
  assert.equal(g[1].max, 120);
});

test('time spent vs the man-hours estimate', () => {
  assert.deepEqual(estimateMinutes('Large'), [900, 1260]); // 15 - 21 h
  assert.equal(estimateMinutes('Unknown'), null);
  assert.equal(vsEstimate(1300, 'Large'), 'over');
  assert.equal(vsEstimate(1260, 'Large'), 'within');
  assert.equal(vsEstimate(899, 'Large'), 'under');
  assert.equal(vsEstimate(null, 'Large'), null);
});

test('N/A items count as complete', () => {
  const someNa = Object.fromEntries(CHECKS.map((c, i) => [c.key, i < 3 ? NA : true]));
  assert.equal(checksDone(someNa), 14);
  assert.equal(checksNa(someNa), 3);
  assert.equal(appStatus(someNa), 'Uploaded');
  assert.equal(appStatus({ aiTesting: NA }), 'In Progress');
  assert.equal(completion(app({ checks: someNa })), 40);
});

test('legacy checklist: fully ticked old apps read as all done; partial ones start fresh', () => {
  const legacyAll = Object.fromEntries(LEGACY_CHECKS.map((k) => [k, true]));
  const n = normalizeChecks(legacyAll);
  assert.equal(appStatus(n), 'Uploaded');
  assert.equal(n.testing, true, 'old ticks are kept');
  assert.equal(appStatus(normalizeChecks({ ...legacyAll, uploaded: false })), 'Not Started');
  // Unticking a mapped app sticks (explicit false on new items stops the re-mapping).
  const cleared = normalizeChecks({ ...n, ...Object.fromEntries(CHECKS.map((c) => [c.key, false])) });
  assert.equal(appStatus(cleared), 'Not Started');
});

test('normalizeChecks drops unknown keys and odd values', () => {
  assert.deepEqual(normalizeChecks({ api: 'na', aiTesting: 'yes', evil: true, __proto__: { x: 1 } }), { api: 'na', aiTesting: false });
  assert.deepEqual(normalizeChecks(null), {});
  assert.deepEqual(normalizeChecks([true]), {});
});
