// Emit SQL for synthetic codec parity cases. No project configuration or SDK.
'use strict';
const assert = require('node:assert/strict');
const { recipes, dinners, household } = require('../helpers.cjs');
const { createPrograms, adaptPrivate } = require('../../programs.js');
const { createStorage } = require('../../program-storage.js');
const { valid, project } = createStorage({ recipes, dinners });
const model = createPrograms({ recipes, dinners });
const home = '00000000-0000-4000-8000-000000000004', runId = 'legacy/' + home;
const quote = v => "'" + JSON.stringify(v).replaceAll("'", "''") + "'::jsonb";
const snapshot = { ...household(), meals: { '2026-11-29': { dinner: 'tacos' }, '2026-12-08': { lunch: 'leftover' } },
  variations: { '2026-11-29': { dinner: 'Tofu' } }, ratings: { 'cakes|Smoky': '4' }, manual: { 3: ["Chef's 🥗"] } };
const program = model.adaptHousehold(home, snapshot);
const { shared, private: personal } = project(program, adaptPrivate('user',
  { bank: { '2026-11-29': true }, journal: { other: { Notes: 'Test' } }, experiments: [] },
  { program, sourceHouseholdId: home }));
const week = shared.weeks[0];
let count = 0;
function check(kind, value, expected) {
  count++;
  assert.equal(valid(kind, value, { householdId: home, runId, week }), expected, 'JS case ' + count);
  const source = kind === 'personal' ? quote(week) : 'null';
  console.log("if itb_program.valid('" + kind + "'," + quote(value) + ",'" + home + "','" + runId + "'," +
    source + ") is distinct from " + expected + " then raise exception 'SQL parity case " + count + "'; end if;");
}
console.log('begin; do $parity$ begin');
for (const [kind, value] of Object.entries({ household: shared.household, meta: shared.meta, week,
  private: personal.header, personal: personal.weeks[0] })) {
  check(kind, value, true);
  check(kind, { ...value, version: 99 }, false);
  check(kind, { ...value, unexpected: 'no' }, false);
  for (const key of Object.keys(value)) {
    const partial = { ...value };
    delete partial[key];
    check(kind, partial, false);
  }
}
for (const patch of [{ lunch: -1 }, { dinner: '3' }, { breakfast: 0 }, { activeRunId: 'legacy/other' },
  { pantry: ['🥗'.repeat(51)] }, { ratings: { 'tacos|Unknown': 1 } }]) check('household', { ...shared.household, ...patch }, false);
for (const patch of [{ id: 'wrong' }, { days: [] }, { days: [week.days[0], week.days[0]] },
  { meals: { bad: {} } }, { prep: { x: 'yes' } }, { shopping: { status: 'bad', signature: 'test' } },
  { manual: ['a\nb'] }, { purchased: { x: 1 } }]) check('week', { ...week, ...patch }, false);
for (const blank of [' ', '\t', '\u00a0', '\u2009\u202f', '\ufeff', '\u3000']) {
  check('meta', { ...shared.meta, title:blank }, false);
  check('meta', { ...shared.meta, title:blank+'Reset'+blank }, true);
  const days=structuredClone(week.days);
  days[0].theme=blank;
  check('week', { ...week, days }, false);
}
check('personal', { ...personal.weeks[0], bank: { bad: true } }, false);
check('private', { ...personal.header, unresolved: { bank: {}, journal: { other: { Mood: 3 } } } }, false);
for (const version of [1, 2, 3]) {
  const old = { ...snapshot, version };
  if (version >= 2) old.completed = { '2026-12-24': false };
  if (version === 3) old.shopping = { 2: { status: 'ordered', signature: 'kept' } };
  const projected = project(model.adaptHousehold(home, old)).shared;
  console.log("if itb_program.legacy_weeks(" + quote(old) + ",'" + runId + "') is distinct from " + quote(projected.weeks) +
    " then raise exception 'Reset projection differs for v" + version + "'; end if;");
}
console.log('end $parity$; rollback;');
