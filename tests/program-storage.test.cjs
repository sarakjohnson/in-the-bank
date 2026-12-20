'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { recipes, dinners, household } = require('./helpers.cjs');
const { createPrograms, appendWeeks, adaptPrivate } = require('../programs.js');
const { createProgramEngine } = require('../engine.js');
const { createStorage } = require('../program-storage.js');
const { privateDefaults } = require('../state.js');
const model = createPrograms({ recipes, dinners });
const { project, valid } = createStorage({ recipes, dinners });
const householdId = 'test-household';
const program = model.adaptHousehold(householdId, household());
const ctx = { householdId, runId: program.run.id };

test('original records remain readable and shared projection never includes personal fields', () => {
  for (const version of [1, 2, 3]) {
    const old = { ...household(), version, dinner: 4, ratings: { 'tacos|Tofu': 5 }, manual: { 3: ['Item'] } };
    if (version >= 2) old.completed = { '2026-12-01': true };
    if (version >= 3) old.shopping = { 0: { status: 'ordered', signature: 'old' } };
    const privateData = { ...privateDefaults(), bank: { '2026-11-29': true }, journal: { '2026-11-29': { Notes: 'Synthetic' } } };
    assert.ok(valid('household', old));
    assert.ok(valid('private', privateData));
    const p = model.adaptHousehold(householdId, old);
    const history = adaptPrivate('user', privateData, { program: p, sourceHouseholdId: householdId });
    const result = project(p, history);
    const { shared } = result;
    assert.deepEqual(project(p), { shared });
    assert.equal(shared.household.version, 4);
    assert.equal(shared.household.dinner, 4);
    assert.deepEqual(shared.household.ratings, old.ratings);
    assert.deepEqual(shared.weeks.map(w => w.days.length), [8, 7, 7, 4]);
    assert.deepEqual(shared.weeks[3].manual, ['Item']);
    assert.deepEqual(shared.weeks[0].shopping, old.shopping?.[0] ?? null);
    assert.equal(Object.keys(shared.weeks[0].completed).length, version >= 2 ? 1 : 0);
    assert.equal(shared.weeks[0].completed[p.run.aliases['2026-11-29']], undefined);
    assert.equal(result.private.weeks[0].bank[p.run.aliases['2026-11-29']], true);
    assert.doesNotMatch(JSON.stringify(shared), /Synthetic|journal|bank|experiments/);
    shared.weeks[3].manual.push('Later edit');
    assert.deepEqual(old.manual[3], ['Item']);
  }
});

test('extended checks and moved meals use stable IDs and separate week records', () => {
  const extra = { id: 'extra', days: [{ ...model.reset.weeks[0].days[1], id: 'extra-1' }] };
  let p = appendWeeks(program, [extra]);
  p = createProgramEngine(p).moveDinner(3, 26);
  p = createProgramEngine(p).setCheck(4, 'prep', 'veg', true);
  p = createProgramEngine(p).setShoppingStatus(4, 'ordered');
  const { shared } = project(p);
  const fifth = shared.weeks[4], id = p.run.weeks[4].days[0].id;
  assert.equal(shared.meta.templateWeeks, 4);
  assert.equal(fifth.meals[id].dinner, 'tacos');
  assert.deepEqual(fifth.prep, { veg: true });
  assert.equal(fifth.shopping.status, 'ordered');
  assert.ok(valid('week', fifth, ctx));
  assert.equal(valid('week', fifth, { householdId, runId: 'run/test-household/b' }), false);
  const broken = structuredClone(p);
  broken.run.completed['other/day/d1'] = true;
  assert.throws(() => project(broken), /Unknown slot/);
});

test('unmatched private history stays recoverable and cannot be reassigned to a repeat', () => {
  const data = { bank: { '2026-11-29': false }, journal: { other: { Notes: '' } }, experiments: ['test'] };
  const linked = adaptPrivate('u', data, { program, sourceHouseholdId: householdId });
  const next = model.start(householdId, 'next');
  assert.throws(() => project(next, linked), /mismatch/);
  const unknown = adaptPrivate('u', data, { program: next });
  const p = project(next, unknown).private;
  assert.deepEqual(p.header.unresolved, { bank: data.bank, journal: data.journal });
  assert.ok(p.weeks.every(w => !Object.keys(w.bank).length));
  assert.equal(valid('private', { ...p.header, journal: {} }), false);
});

test('record limits, exact fields, references and recipe variations fail closed', () => {
  const { household: header, weeks, meta } = project(program).shared;
  assert.equal(valid('meta', { ...meta, templateRevision: 0 }, ctx), false);
  assert.equal(valid('household', { ...header, activeRunId: 'legacy/elsewhere' }, ctx), false);
  assert.equal(valid('household', { ...header, pantry: Array(11000).fill('x'.repeat(100)) }, ctx), false);
  assert.equal(valid('week', { ...weeks[0], days: [...weeks[0].days, weeks[1].days[0]] }, ctx), false);
  for (const patch of [{ extra: {} }, { shopping: { status: 'ordered', signature: 'ok', notes: 'test' } },
    { meals: { [program.run.aliases['2026-11-29']]: { dinner: 'potato' } } }, { prep: { veg: 1 } },
    { variations: { [program.run.aliases['2026-11-29']]: { dinner: 'Tofu' } } }]) {
    assert.equal(valid('week', { ...weeks[0], ...patch }, ctx), false);
  }
});
