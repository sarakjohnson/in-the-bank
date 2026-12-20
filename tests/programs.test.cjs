'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { recipes, dinners, household } = require('./helpers.cjs');
const Engine = require('../engine.js');
const { privateDefaults } = require('../state.js');
const { createPrograms, appendWeeks, repeatRun, resolveWeeks, adaptPrivate } = require('../programs.js');
const engine = Engine.createEngine(recipes, dinners);
const model = createPrograms({ recipes, dinners });
const days = program => resolveWeeks(program).flatMap(week => week.days);
const ids = program => program.run.weeks.flatMap(w => [w.id, ...w.days.map(day => day.id)]);

function week(id, count) {
  return { id, days: Array.from({ length: count }, (_, i) => ({
    id: id + '-' + i, breakfast: 'oats', lunch: 'auto', dinner: 'cakes', variations: { dinner: 'Smoky' }
  })) };
}
function template() {
  return { version: 1, id: 'custom', revision: 2, title: 'Test menu', mode: 'finite', weeks: [week('z', 1)] };
}
function legacy(version) {
  const s = household();
  s.meals[Engine.key(0)] = { breakfast: 'oats', dinner: 'tacos' };
  s.meals[Engine.key(7)] = { dinner: 'd2' };
  s.meals[Engine.key(8)] = { lunch: 'leftover' };
  s.meals[Engine.key(10)] = { lunch: 'salad' };
  s.variations[Engine.key(0)] = { dinner: 'Tofu', breakfast: '' };
  s.variations[Engine.key(1)] = { dinner: 'Smoky' };
  s.purchased[0] = { 'synthetic|cup|1': true };
  s.prep[2] = { rice: false };
  s.manual[3] = ['Synthetic item'];
  s.pantry = ['rice'];
  s.ratings['tacos|Tofu'] = 4;
  s.dinner = 4;
  if (version >= 2) Object.assign(s, { version, completed: { [Engine.key(0)]: true, [Engine.key(1)]: false } });
  return version === 3 ? engine.setShoppingStatus(s, 3, 'ordered') : s;
}

function assertMenu(program, snapshot) {
  const menu = days(program);
  assert.equal(menu.length, 26);
  for (const [i, day] of menu.entries()) {
    assert.equal(day.id, program.run.aliases[Engine.key(i)]);
    for (const type of ['breakfast', 'lunch', 'dinner']) {
      assert.equal(day[type], engine.meal(snapshot, i, type), 'day ' + (i + 1) + ' ' + type);
    }
    assert.deepEqual(day.variations, snapshot.variations[Engine.key(i)] || {});
  }
}

test('reset resolves all 26 original menus and themes in the same four shopping groups', () => {
  const s = household(), program = model.adaptHousehold('a', s);
  assertMenu(program, s);
  assert.deepEqual(resolveWeeks(program).map(w => w.days.map(day => day.dinner)), dinners);
  assert.deepEqual(days(program).map(d => d.theme), Array.from({ length: 26 }, (_, i) =>
    i === 25 ? 'Holiday / flexible' : ['Comfort', 'Mediterranean', 'Takeout', 'Mexican', 'Takeout', 'Asian', 'Explore'][i % 7]));
  assert.equal(new Set(ids(program)).size, 30);
  assert.deepEqual(program.run.meals, {});
  assert.deepEqual(program.run.variations, {});
  assert.deepEqual(program.run.completed, {});
});

test('v1–v3 keep edits separate from defaults, with stable identities across readers and versions', () => {
  const second = createPrograms(structuredClone({ recipes, dinners }));
  const original = model.adaptHousehold('a', household());
  for (const version of [1, 2, 3]) {
    const s = legacy(version), before = structuredClone(s);
    const program = model.adaptHousehold('a', s), { run, settings } = program;
    assert.deepEqual(program, second.adaptHousehold('a', structuredClone(s)));
    assert.deepEqual(ids(program), ids(original));
    assert.deepEqual(run.template, original.run.template);
    assertMenu(program, s);
    assertMenu(model.adaptHousehold('a', { ...s, lunch: 0 }), { ...s, lunch: 0 });
    assert.deepEqual(settings, { breakfast: 1, lunch: 1, dinner: 4, pantry: ['rice'], ratings: s.ratings });
    for (const name of ['meals', 'variations', 'completed']) {
      assert.deepEqual(run[name], Object.fromEntries(Object.entries(s[name] || {}).map(([date, v]) => [run.aliases[date], v])));
    }
    for (const name of ['purchased', 'prep', 'manual', 'shopping']) {
      assert.deepEqual(run[name], Object.fromEntries(Object.entries(s[name] || {}).map(([w, v]) => [run.weeks[w].id, v])));
    }
    assert.deepEqual(s, before);
    s.manual[3].push('Later edit');
    assert.deepEqual(run.manual[run.weeks[3].id], ['Synthetic item']);
  }
});

test('a single day and rolling weeks preserve array order, explicit lunches, themes and pinned recipes', () => {
  const seed = structuredClone({ recipes, dinners });
  const content = structuredClone(require('../recipes/week-1-content.json').cakes);
  const reviewed = [{ recipe_id: 'cakes', revision: 9, content }];
  const factory = createPrograms({ ...seed, reviewed });
  const t = template(), single = factory.start('a', 'one', t);
  assert.equal(days(single).length, 1);
  assert.equal(days(single)[0].lunch, 'salad');
  t.mode = 'rolling';
  t.weeks = [week('z', 7), week('a', 2)];
  Object.assign(t.weeks[1].days[0], { lunch: 'frozen', theme: 'Custom' });
  const short = factory.start('a', 'short', t), { run } = short;
  const replay = resolveWeeks(short);
  assert.deepEqual(replay.map(w => w.days.length), [7, 2]);
  assert.equal(replay[1].days[0].theme, 'Custom');
  assert.equal(replay[1].days[0].lunch, 'frozen');
  assert.equal(replay[1].days[0].variations.dinner, 'Smoky');
  assert.equal(run.template.mode, 'rolling');
  t.revision++;
  t.weeks[0].days[0].dinner = 'tacos';
  seed.recipes.potato.ingredients[0][0] = 99;
  content.steps[0] = 'Later edit';
  reviewed[0].revision++;
  assert.equal(run.template.revision, 2);
  assert.equal(run.template.weeks[0].days[0].dinner, 'cakes');
  assert.equal(run.catalog.seedRevision, 1);
  assert.equal(run.catalog.revisions.cakes, 9);
  assert.equal(run.catalog.recipes.cakes.steps[0], require('../recipes/week-1-content.json').cakes.steps[0]);
  assert.deepEqual(run.catalog.recipes.potato, recipes.potato);
  assert.throws(() => { run.catalog.recipes.cakes.steps[0] = 'Rewrite'; }, TypeError);
});

test('extending preserves slots and edits and repeating restores the pinned template', () => {
  const original = model.adaptHousehold('a', legacy(3)), before = structuredClone(original);
  const extra = week('more', 7);
  const extended = appendWeeks(original, [extra]);
  extra.days[0].dinner = 'tacos';
  assert.equal(days(extended).length, 33);
  assert.equal(days(extended)[26].dinner, 'cakes');
  assert.equal(days(extended)[26].lunch, 'leftover');
  assert.deepEqual(ids(extended).slice(0, 30), ids(original));
  assert.equal(new Set(ids(extended)).size, 38);
  assert.deepEqual(extended.run, { ...original.run, weeks: [...original.run.weeks, extended.run.weeks[4]] });
  assert.throws(() => { extended.run.weeks[0].id = 'redirect'; }, TypeError);
  assert.throws(() => { extended.run.weeks[0].days[0].id = 'redirect'; }, TypeError);

  const repeat = repeatRun(extended, 'next');
  assert.equal(days(repeat).length, 26);
  assert.equal(days(repeat)[0].dinner, 'd0');
  assert.equal(days(original)[0].dinner, 'tacos');
  assert.notEqual(repeat.run.id, original.run.id);
  assert.ok(ids(repeat).every(key => !ids(extended).includes(key)));
  assert.deepEqual(repeat.settings, original.settings);
  for (const field of ['aliases', 'meals', 'variations', 'completed', 'prep', 'purchased', 'manual', 'shopping']) {
    assert.deepEqual(repeat.run[field], {});
  }
  assert.throws(() => { repeat.settings.pantry.push('Later edit'); }, TypeError);
  assert.deepEqual(original, before);
  assert.throws(() => repeatRun(repeat, 'next'), /Duplicate/);
  const other = model.start('b', 'next');
  assert.ok(ids(other).every(key => !ids(repeat).includes(key)));
});

test('private aliases link once for a known source and never leak across runs or households', () => {
  const program = model.adaptHousehold('a', household()), other = model.adaptHousehold('b', household());
  const first = Engine.key(0), second = Engine.key(1), slot = program.run.aliases[first];
  const data = { bank: { [first]: true, [second]: false }, experiments: ['synthetic'],
    journal: { [first]: { Notes: 'Synthetic' }, unmatched: { Mood: '' } } };
  const link = { program, sourceHouseholdId: 'a' };
  const history = adaptPrivate('user-a', data, link);
  assert.equal(history.userId, 'user-a');
  assert.equal(history.runId, program.run.id);
  assert.deepEqual(history.bank, { [slot]: true, [program.run.aliases[second]]: false });
  assert.deepEqual(history.journal, { [slot]: data.journal[first] });
  assert.deepEqual(history.unresolved, { bank: {}, journal: { unmatched: { Mood: '' } } });
  assert.deepEqual(history.experiments, ['synthetic']);
  assert.deepEqual(history, adaptPrivate('user-a', data, link));
  assert.deepEqual(history, adaptPrivate('user-a', data, { ...link, program: appendWeeks(program, [week('more', 7)]) }));
  assert.deepEqual(adaptPrivate('user-b', privateDefaults(), link).journal, {});
  for (const options of [{ program }, { ...link, program: other }, { ...link, program: repeatRun(program, 'again') }]) {
    const missing = adaptPrivate('user-a', data, options);
    assert.equal(missing.runId, null);
    assert.deepEqual(missing.bank, {});
    assert.deepEqual(missing.journal, {});
    assert.deepEqual(missing.unresolved, { bank: data.bank, journal: data.journal });
  }
  data.journal[first].Notes = 'Edited';
  assert.equal(history.journal[slot].Notes, 'Synthetic');
  assert.deepEqual(program.run.completed, {});
  assert.deepEqual(program, model.adaptHousehold('a', household()));
});

test('reject malformed templates, invalid references and duplicate IDs before start or append', () => {
  for (const patch of [{ version: 2 }, { revision: 0 }, { revision: 1.1 }, { id: '' }, { title: ' ' },
    { mode: 'other' }, { weeks: [] }, { weeks: [week('x', 0)] }, { weeks: [week('y', 1), week('y', 2)] },
    { journal: {} }]) {
    assert.throws(() => model.start('a', 'new', { ...template(), ...patch }));
  }
  const program = model.start('a', 'new', template());
  for (const change of [
    w => { w.id = 'z'; }, w => { w.days[0].id = 'z-0'; }, w => { w.days[1].id = w.days[0].id; },
    w => { w.extra = true; }, w => { w.days[0].bank = true; }, w => { w.days[0].theme = ''; },
    w => { w.days[0].breakfast = 'missing'; }, w => { w.days[0].lunch = 'sunshine'; },
    w => { w.days[0].dinner = 'toString'; }, w => { w.days[0].dinner = 'oats'; },
    w => { w.days[0].variations.dinner = 'Tofu'; }, w => { w.days[0].variations.snack = 'extra'; }
  ]) {
    const bad = week('bad', 2);
    change(bad);
    assert.throws(() => appendWeeks(program, [bad]));
    assert.throws(() => model.start('a', 'bad', { ...template(), weeks: [...template().weeks, bad] }));
    assert.equal(days(program).length, 1);
  }
  assert.throws(() => model.start('a/b', 'c'));
  assert.throws(() => model.start('a', ''));
});

test('reject unknown or dangling legacy data before projecting any fields', () => {
  const bad = { ...household(), meals: { [Engine.key(0)]: { dinner: 'unknown' } } };
  for (const s of [bad, { ...household(), journal: {} }, { ...legacy(3), shopping: { 4: legacy(3).shopping[3] } }]) {
    assert.throws(() => model.adaptHousehold('a', s), /Invalid legacy household/);
  }
  assert.throws(() => adaptPrivate('user', { ...privateDefaults(), completed: {} }), /Invalid legacy private/);
  const missing = structuredClone(recipes);
  delete missing.potato;
  assert.throws(() => createPrograms({ recipes: missing, dinners }));
  delete missing.cakes;
  assert.throws(() => createPrograms({ recipes: missing, dinners }));
  for (const key of ['salad', 'backup']) {
    const incomplete = structuredClone(recipes);
    delete incomplete[key];
    assert.throws(() => createPrograms({ recipes: incomplete, dinners }));
  }
  const extra = structuredClone(recipes);
  extra.cakes.journal = {};
  assert.throws(() => createPrograms({ recipes: extra, dinners }));
});
