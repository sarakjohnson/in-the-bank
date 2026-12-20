const { test } = require('node:test');
const assert = require('node:assert/strict');
const B = require('../engine');
const { recipes, dinners, household } = require('./helpers.cjs');
const engine = B.createEngine(recipes, dinners);

test('every cooking step has valid explicit references and all listed ingredients/components are covered',()=>{
 for(const recipe of Object.values(recipes)){
  assert.equal(recipe.stepIngredients.length,recipe.steps.length,recipe.id);
  const refs=new Set(recipe.steps.flatMap((_,index)=>engine.stepReferences(recipe.id,index)));
  recipe.ingredients.forEach((_,index)=>assert.ok(refs.has('ingredient:'+index),recipe.id+' ingredient '+index));
  (recipe.components||[]).forEach(([id])=>assert.ok(refs.has('component:'+id),recipe.id+' component '+id));
 }
 assert.deepEqual(engine.stepReferences('d0',0),['ingredient:2','ingredient:3']);
 assert.deepEqual(engine.stepReferences('padthai',1),['ingredient:0']);
 assert.ok(engine.stepReferences('padthai',2).includes('component:sunshine'));
 assert.deepEqual(engine.stepReferences('frozen',0),[]);
});
test('invalid or ambiguous step references fail before highlighting unrelated ingredients',()=>{
 for(const refs of [[99],[-1],[0.5],[0,0],['unknown-component'],[null]]){
  const broken=structuredClone(recipes);broken.d0.stepIngredients[0]=refs;
  assert.throws(()=>B.createEngine(broken,dinners).validateCatalog(),/step ingredient/);
 }
 assert.throws(()=>engine.stepReferences('d0',-1),/step ingredient/);
 assert.throws(()=>engine.stepReferences('d0',3),/step ingredient/);
});

test('all 40 supplied recipes, variations, component references and 26 dates validate', () => {
  assert.equal(Object.keys(recipes).length, 40);
  assert.equal(engine.validateCatalog(), true);
  assert.deepEqual([0, 1, 2, 3].map(engine.weekDays), [Array.from({ length: 8 }, (_, i) => i), [8, 9, 10, 11, 12, 13, 14], [15, 16, 17, 18, 19, 20, 21], [22, 23, 24, 25]]);
});
test('scaling nested salmon-cake sides respects each component yield', () => {
  const rows = engine.expand('cakes', 6);
  for (const [component, qty] of recipes.cakes.components) {
    for (const [n, unit, name] of engine.expand(component, qty * 2)) {
      assert.ok(rows.some(r => r[0] === n && r[1] === unit && r[2] === name));
    }
  }
});
test('diamond graph accumulates both shared component uses; recursion path detects cycles', () => {
  const r = (id, servings, ingredients = [], components = []) => ({ id, servings, ingredients, components });
  const graph = { root: r('root', 2, [], [['a', 2], ['b', 1]]), a: r('a', 1, [], [['leaf', 1]]), b: r('b', 1, [], [['leaf', 3]]), leaf: r('leaf', 2, [[4, 'tbsp', 'seed butter']]) };
  const e = B.createEngine(graph, []);
  assert.deepEqual(B.consolidate(e.expand('root', 2)), [[10, 'tbsp', 'seed butter']]);
  graph.leaf.components.push(['root', 1]);
  assert.throws(() => e.expand('root', 2), /Circular recipe/);
});
test('missing recipes, unknown variants and nonpositive/nonfinite yields fail explicitly', () => {
  assert.throws(() => engine.expand('missing', 1), /Unknown recipe/);
  assert.throws(() => engine.expand('tacos', 1, 'missing'), /Unknown variation/);
  for (const n of [0, -1, NaN, Infinity]) assert.throws(() => engine.expand('cakes', n), /positive/);
});
test('protein variation replaces base ingredient and leaves nested sauce intact', () => {
  const rows = engine.expand('padthai', 6, 'Shrimp');
  assert.ok(rows.some(r => r[2] === 'shrimp'));
  assert.ok(!rows.some(r => r[2] === 'extra-firm tofu'));
  assert.ok(rows.some(r => r[2] === 'unsweetened sunflower seed butter'));
});
test('dinner, reserved lunches and breakfast scale independently', () => {
  const s = { ...household(), dinner: 4, lunch: 2, breakfast: 3 };
  assert.equal(engine.servings(s, 0, 'dinner'), 6);
  assert.equal(engine.servings(s, 1, 'lunch'), 2);
  assert.equal(engine.servings(s, 1, 'breakfast'), 3);
  assert.equal(engine.servings(s, 25, 'dinner'), 4);
  assert.equal(engine.servings(s, 2, 'dinner'), 4); // takeout
});
test('cookbook yields follow household portions while component batches keep their own yields', () => {
  const s = { ...household(), lunch: 2, breakfast: 3 };
  assert.equal(engine.recipeServings(s, 'd0'), 4);
  assert.equal(engine.recipeServings(s, 'yogurt'), 3);
  assert.equal(engine.recipeServings(s, 'backup'), 2);
  const component = recipes.cakes.components[0][0];
  assert.equal(engine.recipeServings(s, component), recipes[component].servings);
  assert.equal(recipes.d0.servings, 3, 'The original recipe yield is the scaling denominator');
  assert.deepEqual(engine.expand('d0', engine.recipeServings(s, 'd0'))[0], [2, 'cup', 'dry lentils']);
  s.meals[B.key(1)] = { lunch: 'backup' };
  assert.equal(engine.servings(s, 0, 'dinner'), 2, 'Scheduled dinners reserve only actual leftovers');
  assert.equal(engine.recipeServings(s, 'd0'), 4, 'Cookbook uses household defaults without a plan date');
  s.lunch = 0;
  assert.equal(engine.recipeServings(s, 'd0'), 2);
  assert.equal(engine.recipeServings(s, 'backup'), 1);
});
test('automatic lunches follow dinner swaps and takeout falls back', () => {
  const s = household();
  assert.equal(engine.meal(s, 1, 'lunch'), 'leftover');
  s.meals[B.key(0)] = { dinner: 'd2' };
  assert.equal(engine.meal(s, 1, 'lunch'), 'backup');
  s.meals[B.key(0)] = { dinner: 'd0' };
  assert.equal(engine.meal(s, 1, 'lunch'), 'leftover');
});
test('moving dinners swaps the occupied slots and carries only their dinner variations', () => {
  const s = household();
  s.meals[B.key(1)] = { breakfast: 'oats', lunch: 'salad' };
  s.meals[B.key(3)] = { lunch: 'backup' };
  s.variations[B.key(1)] = { breakfast: '', dinner: 'Smoky' };
  s.variations[B.key(3)] = { lunch: '', dinner: 'Tofu' };
  const before = structuredClone(s), next = engine.moveDinner(s, 1, 3);
  assert.deepEqual(s, before, 'The previous snapshot remains recoverable');
  assert.equal(engine.meal(next, 1, 'dinner'), 'tacos');
  assert.equal(engine.meal(next, 3, 'dinner'), 'cakes');
  assert.deepEqual(next.variations[B.key(1)], { breakfast: '', dinner: 'Tofu' });
  assert.deepEqual(next.variations[B.key(3)], { lunch: '', dinner: 'Smoky' });
  assert.equal(next.meals[B.key(1)].lunch, 'salad');
  assert.equal(next.meals[B.key(1)].breakfast, 'oats');
  assert.equal(next.meals[B.key(3)].lunch, 'backup');
  assert.equal(engine.validImport(engine.householdSnapshot(next)), true);
  const takeout = engine.moveDinner(next, 1, 2);
  assert.equal(takeout.variations[B.key(1)].dinner, undefined, 'A destination with no variation clears the old one');
  assert.equal(takeout.variations[B.key(2)].dinner, 'Tofu');
});
test('every pair of plan days can exchange dinners in supported snapshots without losing other records', () => {
  for (const version of [1, 2, 3]) {
    const s = household();
    if (version >= 2) Object.assign(s, { version, completed: { [B.key(0)]: true, [B.key(20)]: true } });
    if (version === 3) s.shopping = {};
    s.prep[0] = { rice: true }; s.purchased[1] = { 'synthetic|cup|1': true };
    s.manual[3] = ['Synthetic grocery']; s.ratings['cakes|Smoky'] = '4';
    const original = dinners.flat();
    for (let from = 0; from < 26; from++) for (let to = 0; to < 26; to++) {
      const next = engine.moveDinner(s, from, to), expected = [...original];
      [expected[from], expected[to]] = [expected[to], expected[from]];
      assert.deepEqual(expected.map((_, i) => engine.meal(next, i, 'dinner')), expected);
      for (const field of ['version', 'completed', 'shopping', 'prep', 'purchased', 'manual', 'ratings']) assert.deepEqual(next[field], s[field]);
      assert.equal(engine.validImport(next), true);
    }
  }
});
test('moved takeout and cross-week dinners recalculate both lunches, portions and groceries exactly once', () => {
  const next = engine.moveDinner(household(), 7, 9); // chili crosses to week 2; takeout moves to week 1
  assert.equal(engine.meal(next, 8, 'lunch'), 'backup');
  assert.equal(engine.meal(next, 10, 'lunch'), 'leftover');
  assert.equal(engine.meal(next, 9, 'dinner'), 'chili');
  assert.equal(engine.servings(next, 7, 'dinner'), 2);
  assert.equal(engine.servings(next, 9, 'dinner'), 3);
  assert.ok(!engine.aggregate(next, 0).some(r => r[2] === 'tempeh'));
  const tempeh = engine.aggregate(next, 1).find(r => r[2] === 'tempeh');
  assert.equal(tempeh[0], engine.expand('chili', 3).find(r => r[2] === 'tempeh')[0]);
  next.meals[B.key(10)] = { lunch: 'salad' };
  const manual = engine.moveDinner(next, 9, 25);
  assert.equal(engine.meal(manual, 10, 'lunch'), 'salad');
  assert.equal(engine.servings(manual, 9, 'dinner'), 2);
  assert.equal(engine.servings(manual, 25, 'dinner'), 2, 'The final dinner reserves no out-of-plan lunch');
  const noLunch = engine.moveDinner({ ...household(), lunch: 0 }, 7, 9);
  assert.equal(engine.meal(noLunch, 10, 'lunch'), 'backup');
  assert.equal(engine.servings(noLunch, 9, 'dinner'), 2);
});
test('moves across weeks reopen changed shopping while preserving saved statuses and rejecting invalid moves atomically', () => {
  let s = engine.setShoppingStatus(household(), 0, 'done');
  s = engine.setShoppingStatus(s, 1, 'ordered');
  const before = structuredClone(s), next = engine.moveDinner(s, 7, 9);
  for (const week of [0, 1]) assert.equal(engine.shoppingStatus(next, week).changed, true);
  assert.equal(next.shopping[0].status, 'done');
  assert.equal(next.shopping[1].status, 'ordered');
  assert.deepEqual(s, before);
  assert.equal(engine.moveDinner(s, 7, 7), s);
  for (const index of [-1, 26, 1.5, '1', null, NaN]) {
    assert.throws(() => engine.moveDinner(s, 0, index), /Invalid dinner/);
    assert.throws(() => engine.moveDinner(s, index, 0), /Invalid dinner/);
  }
  assert.throws(() => engine.moveDinner({ ...s, private: {} }, 0, 1), /plan is invalid/);
  assert.deepEqual(s, before);
});
test('manual lunch removes previous dinner reserve and survives later dinner swaps', () => {
  const s = household();
  s.meals[B.key(1)] = { lunch: 'salad' };
  assert.equal(engine.servings(s, 0, 'dinner'), 2);
  s.meals[B.key(0)] = { dinner: 'd2' };
  assert.equal(engine.meal(s, 1, 'lunch'), 'salad');
});
test('zero reserved portions disables leftovers and keeps a one-portion backup lunch', () => {
  const s = { ...household(), lunch: 0 };
  assert.equal(engine.meal(s, 1, 'lunch'), 'backup');
  assert.equal(engine.servings(s, 0, 'dinner'), 2);
  assert.equal(engine.servings(s, 1, 'lunch'), 1);
});
test('cross-week leftovers are charged to the cooking week only', () => {
  const s = household();
  assert.equal(engine.meal(s, 8, 'lunch'), 'leftover');
  assert.equal(engine.servings(s, 7, 'dinner'), 3);
  const rows = engine.aggregate(s, 1);
  assert.ok(!rows.some(r => r[2] === 'tempeh')); // chili is in prior week
  s.meals[B.key(8)] = { lunch: 'backup' };
  assert.equal(engine.servings(s, 7, 'dinner'), 2);
});
test('leftover grocery demand is charged once; manual overrides reduce dinner demand', () => {
  const s = household();
  for (let i = 0; i < 26; i++) s.meals[B.key(i)] = { dinner: 'd0' };
  const lentils = () => engine.aggregate(s, 0).find(r => r[2] === 'dry lentils')[0];
  assert.equal(lentils(), 12); // 8 dinners × 3 servings × 0.5 cup; lunches already included
  s.meals[B.key(1)].lunch = 'backup';
  assert.equal(lentils(), 11.5); // one fewer reserved serving
  delete s.meals[B.key(1)].lunch;
  s.lunch = 2;
  assert.equal(lentils(), 16); // 8 dinners × 4 servings × 0.5 cup
});
test('volume and mass aliases combine, while ingredient states and dimensions stay distinct', () => {
  const rows = B.consolidate([[1, 'cup', 'oats'], [3, 'teaspoons', 'oats'], [1, 'tbsp', 'oats'], [1, 'lb', 'tofu'], [8, 'oz', 'tofu'], [1, 'cup', 'rice (dry)'], [1, 'cup', 'rice (cooked)'], [1, 'each', 'tofu']]);
  assert.deepEqual(rows.find(r => r[2] === 'oats'), [1.125, 'cup', 'oats']);
  assert.ok(rows.some(r => r[0] === 24 && r[1] === 'oz' && r[2] === 'tofu'));
  assert.equal(rows.filter(r => r[2] === 'tofu').length, 2);
  assert.equal(rows.filter(r => r[2].startsWith('rice')).length, 2);
});
test('grocery batches include newline length, exact 1000 boundary, and never split ingredients', () => {
  const lines = ['a'.repeat(500), 'b'.repeat(499), 'carrots', '🫛'.repeat(90)];
  const batches = B.chunks(lines);
  assert.equal(batches[0].length, 1000);
  assert.deepEqual(batches.flatMap(b => b.split('\n')), lines);
  assert.ok(batches.every(b => b.length <= 1000));
  assert.deepEqual(B.chunks([]), []);
  assert.throws(() => B.chunks(['x'.repeat(1001)]), /export limit/);
  assert.throws(() => B.chunks(['rice\nbeans']), /line break/);
});
test('every seeded week and maximum household size produces valid complete batches', () => {
  const s = { ...household(), dinner: 12, lunch: 12, breakfast: 12 };
  for (let w = 0; w < 4; w++) {
    const lines = engine.aggregate(s, w).map(([n, u, x]) => `${n.toFixed(2)} ${u} ${x}`);
    const batches = B.chunks(lines);
    assert.equal(batches.length > 1, lines.join('\n').length > 1000);
    assert.ok(batches.every(x => x.length <= 1000));
    assert.deepEqual(batches.flatMap(b => b.split('\n')), lines);
  }
});
test('progress ignores invalid dates and nonboolean values; missed days do not reset totals', () => {
  const bank = { [B.key(0)]: true, [B.key(2)]: true, '2026-12-25': true, junk: true, [B.key(3)]: 'true' };
  assert.equal(B.bankCount(bank), 2);
  bank[B.key(0)] = false;
  assert.equal(B.bankCount(bank), 1);
});
test('the household stays on the first unfinished plan day, independent of calendar or private banking', () => {
  assert.deepEqual(B.planProgress(), { index: 0, complete: false, completed: 0 });
  const s = household();
  s.bank = { [B.key(0)]: true };
  assert.equal(B.planProgress(s.completed).index, 0);
  const next = B.togglePlanDay(s, 0);
  assert.equal(next.version, 2);
  assert.deepEqual(next.completed, { [B.key(0)]: true });
  assert.equal(B.planProgress(next.completed).index, 1);
  assert.equal(s.completed, undefined, 'Completing a day does not mutate the previous snapshot');
  assert.throws(() => B.togglePlanDay(next, 2), /current plan day/);
  assert.throws(() => B.togglePlanDay(next, -1), /Invalid plan day/);
  assert.throws(() => B.togglePlanDay(next, 26), /Invalid plan day/);
});
test('undo returns to an unfinished day while preserving later completions and every meal allocation', () => {
  let s = household();
  s.meals[B.key(1)] = { dinner: 'cakes' };
  s.variations[B.key(3)] = { dinner: 'Tofu' };
  s.purchased[0] = { 'synthetic|cup|1': true };
  s.prep[0] = { rice: true };
  const before = structuredClone(s), groceries = engine.aggregate(s, 0);
  for (let i = 0; i < 9; i++) s = B.togglePlanDay(s, i);
  assert.equal(B.planProgress(s.completed).index, 9);
  assert.equal(B.whichWeek(B.planProgress(s.completed).index), 1);
  s = B.togglePlanDay(s, 2);
  assert.equal(B.planProgress(s.completed).index, 2);
  assert.equal(s.completed[B.key(8)], true);
  s = B.togglePlanDay(s, 2);
  assert.equal(B.planProgress(s.completed).index, 9);
  for (const field of Object.keys(before).filter(k => k !== 'version')) assert.deepEqual(s[field], before[field]);
  assert.deepEqual(engine.aggregate(s, 0), groceries);
  assert.equal(engine.meal(s, 8, 'lunch'), 'leftover');
  assert.equal(engine.servings(s, 7, 'dinner'), 3);
});
test('finishing day 26 completes the plan and retains the final recipes; undo reopens it', () => {
  let s = household();
  for (let i = 0; i < 26; i++) s = B.togglePlanDay(s, i);
  assert.deepEqual(B.planProgress(s.completed), { index: 25, complete: true, completed: 26 });
  assert.equal(engine.validImport(s), true);
  s = B.togglePlanDay(s, 25);
  assert.deepEqual(B.planProgress(s.completed), { index: 25, complete: false, completed: 25 });
});
test('shared completion validates strictly, exports separately from private data and accepts legacy v1 records', () => {
  const old = household(), current = B.togglePlanDay(old, 0);
  assert.equal(engine.validImport(old), true);
  assert.equal(engine.validImport(current), true);
  assert.deepEqual(engine.householdSnapshot({ ...current, bank: { [B.key(4)]: true }, journal: { secret: 'synthetic' } }), current);
  const invalid = [null, [], { [B.key(0)]: 'true' }, { '2026-12-25': true }, { [B.key(0)]: { done: true } }];
  for (const completed of invalid) assert.equal(engine.validImport({ ...current, completed }), false);
  assert.equal(engine.validImport({ ...old, completed: {} }), false);
  assert.equal(engine.validImport({ ...current, surprise: {} }), false);
  const missing = structuredClone(current);delete missing.completed;
  assert.equal(engine.validImport(missing), false);
});
test('shopping is shared per plan week and does not mark ingredients purchased or advance a day', () => {
  const before = household();
  const s = engine.setShoppingStatus(before, 0, 'ordered');
  assert.equal(s.version, 3);
  assert.equal(engine.validImport(s), true);
  assert.deepEqual(engine.shoppingStatus(s, 0), { status: 'ordered', changed: false });
  assert.equal(engine.shoppingStatus(s, 1).status, 'needed');
  assert.deepEqual(s.purchased, before.purchased);
  assert.deepEqual(s.completed, {});
  assert.equal(before.shopping, undefined);
  const completed = B.togglePlanDay(s, 0);
  assert.equal(completed.version, 3);
  assert.equal(engine.validImport(completed), true);
  assert.equal(engine.shoppingStatus(completed, 0).status, 'ordered');
  assert.throws(() => engine.setShoppingStatus(s, 4, 'done'), /Invalid shopping/);
  assert.throws(() => engine.setShoppingStatus(s, 0, 'purchased'), /Invalid shopping/);
  const oversized = household();oversized.manual[0] = Array.from({ length: 600 }, () => 'x'.repeat(180));
  assert.throws(() => engine.setShoppingStatus(oversized, 0, 'done'), /too large/);
  assert.equal(oversized.shopping, undefined, 'An oversized imported list remains recoverable');
});
test('shopping needs review when ingredient demand changes, preserving the saved status until reconfirmed', () => {
  let s = engine.setShoppingStatus(household(), 0, 'done');
  s.purchased[0] = { synthetic: true };s.prep[0] = { rice: true };
  assert.deepEqual(engine.shoppingStatus(s, 0), { status: 'done', changed: false });
  s.dinner = 4;
  assert.deepEqual(engine.shoppingStatus(s, 0), { status: 'needed', changed: true });
  assert.equal(s.shopping[0].status, 'done');
  s = engine.setShoppingStatus(s, 0, 'done');
  assert.deepEqual(engine.shoppingStatus(s, 0), { status: 'done', changed: false });
  s.manual[0] = ['Synthetic new item'];
  assert.equal(engine.shoppingStatus(s, 0).changed, true);
  s = engine.setShoppingStatus(s, 0, 'ordered');s.pantry.push('dry lentils');
  assert.equal(engine.shoppingStatus(s, 0).changed, true);
});
test('shopping snapshots use a strict v3 whitelist and preserve private export boundaries', () => {
  const s = engine.setShoppingStatus(household(), 2, 'done');
  assert.deepEqual(engine.householdSnapshot({ ...s, journal: { private: 'synthetic' }, bank: {} }), s);
  const invalid = [null, [], { 4: s.shopping[2] }, { 0: { status: 'yes', signature: '[]' } }, { 0: { status: 'done', signature: '[]', journal: {} } }, { 0: { status: 'done', signature: '' } }, { 0: { status: 'done', signature: 2 } }];
  for (const shopping of invalid) assert.equal(engine.validImport({ ...s, shopping }), false);
  assert.equal(engine.validImport({ ...s, version: 2 }), false);
  const missing = structuredClone(s);delete missing.shopping;
  assert.equal(engine.validImport(missing), false);
});
test('local calendar dates are correct before/after the program and across month boundaries', () => {
  assert.equal(B.todayIndex(new Date(2026, 10, 28, 23)), -1);
  assert.equal(B.todayIndex(new Date(2026, 10, 29)), 0);
  assert.equal(B.todayIndex(new Date(2026, 11, 24, 23)), 25);
  assert.equal(B.todayIndex(new Date(2026, 11, 25)), 26);
  assert.equal(B.key(2), '2026-12-01');
});
test('household export whitelist excludes private and unknown top-level data', () => {
  const s = { ...household(), journal: { synthetic: 'TEST ONLY' }, bank: { [B.key(0)]: true }, token: 'synthetic token' };
  const exported = engine.householdSnapshot(s);
  assert.deepEqual(exported, household());
  assert.equal(engine.validImport(s), false);
  assert.equal(engine.validImport(exported), true);
});
test('valid v1 data round-trips independently from the live object', () => {
  const s = household();
  s.meals[B.key(3)] = { dinner: 'tacos' };
  s.variations[B.key(3)] = { dinner: 'Tofu' };
  s.ratings['tacos|Tofu'] = '4';
  s.manual[0] = ['4 lemons'];
  const snapshot = engine.householdSnapshot(s);
  assert.equal(engine.validImport(snapshot), true);
  snapshot.manual[0].push('1 onion');
  assert.equal(s.manual[0].length, 1);
});
test('malformed and incompatible imports are rejected before touching live data', () => {
  const changes = [s => { s.prep[0] = null; }, s => { s.purchased[0] = []; }, s => { s.meals[B.key(0)] = { dinner: 'sunshine' }; }, s => { s.meals[B.key(0)] = { lunch: 'leftover' }; }, s => { s.meals[B.key(1)] = { dinner: 'toString' }; }, s => { s.manual[0] = ['a\nb']; }, s => { s.ratings['cakes|'] = 9; }, s => { s.variations[B.key(1)] = { dinner: 'not real' }; }, s => { s.lunch = -1; }, s => { s.version = 2; }, s => { s.pantry = [null]; }];
  for (const change of changes) { const s = household(); change(s); assert.equal(engine.validImport(s), false); }
  for (const s of [null, [], {}, 3]) assert.equal(engine.validImport(s), false);
});

const { createPrograms, appendWeeks, adaptPrivate } = require('../programs.js');
const programs = createPrograms({ recipes, dinners });
const plan = B.createProgramEngine;
function customWeek(id, length, overrides = {}) {
  return { id, days: Array.from({ length }, (_, i) => ({
    id: id + '-' + i, breakfast: 'chia', lunch: 'auto', dinner: 'd0', variations: {}, theme: 'Custom', ...overrides
  })) };
}
function customPlan(weeks) {
  return programs.start('home', 'test', { ...programs.reset, id: 'custom', weeks });
}

test('resolved weeks match every original meal, portion, shopping signature and prep ingredient', () => {
  const edited = engine.moveDinner({ ...household(), breakfast: 2, lunch: 3, meals: { [B.key(0)]: { breakfast: 'yogurt' } }, pantry: ['salt'],
    manual: { 2: ['test'] }, variations: { [B.key(3)]: { dinner: 'Tofu' } } }, 3, 16);
  for (const s of [household(), edited, { ...edited, lunch: 0 }]) {
    const e = plan(programs.adaptHousehold('home', s));
    for (let w = 0; w < 4; w++) {
      assert.deepEqual(e.weekDays(w), engine.weekDays(w));
      assert.deepEqual(e.aggregate(w), engine.aggregate(s, w));
      assert.deepEqual(e.prepInputs(w).ingredients, engine.aggregate(s, w));
      assert.equal(e.shoppingSignature(w), engine.shoppingSignature(s, w));
      for (const i of e.weekDays(w)) {
        assert.equal(e.whichWeek(i), w);
        assert.equal(e.defBreakfast(i), engine.defBreakfast(i));
        for (const type of ['breakfast', 'lunch', 'dinner']) {
          assert.equal(e.meal(i, type), engine.meal(s, i, type));
          assert.equal(e.servings(i, type), engine.servings(s, i, type));
        }
      }
    }
  }
});

test('arbitrary week lengths drive lookup, completion, reopening and bounds without dates', () => {
  for (const count of [1, 7, 8, 26, 27, 33, 365]) {
    const weeks = Array.from({ length: Math.ceil(count / 7) }, (_, i) => customWeek('w' + i, Math.min(7, count - i * 7)));
    let program = customPlan(weeks), e = plan(program);
    const last = count - 1, finalWeek = weeks.length - 1;
    assert.equal(e.totalDays, count);
    assert.equal(e.weekCount, weeks.length);
    assert.deepEqual(e.weekDays(finalWeek), weeks[finalWeek].days.map((_, i) => finalWeek * 7 + i));
    assert.equal(e.whichWeek(last), finalWeek);
    assert.equal(e.defBreakfast(last), 'chia');
    assert.equal(e.theme(last), 'Custom');
    assert.equal(e.servings(last, 'dinner'), 2);
    if (count > 1) assert.throws(() => e.togglePlanDay(1), /current/);
    for (const i of [-1, count, 0.5, '0']) {
      assert.throws(() => e.moveDinner(0, i));
      assert.throws(() => e.togglePlanDay(i));
      assert.throws(() => e.whichWeek(i));
    }
    assert.throws(() => e.aggregate(weeks.length));
    for (let i = 0; i < count; i++) {
      assert.deepEqual(e.planProgress(), { index: i, completed: i, complete: false });
      program = e.togglePlanDay(i);
      e = plan(program);
    }
    assert.deepEqual(e.planProgress(), { index: last, completed: count, complete: true });
    const reopened = plan(e.togglePlanDay(0));
    assert.deepEqual(reopened.planProgress(), { index: 0, completed: last, complete: false });
    assert.equal(plan(reopened.togglePlanDay(0)).planProgress().complete, true);
  }
});

test('extending the reset reserves Day 27 lunch once in Week 4 only when actually used', () => {
  for (const [dinner, lunch, reserve, expectedLunch, portions] of [
    ['d0', 'auto', 1, 'leftover', 3], ['d0', 'salad', 1, 'salad', 2],
    ['d0', 'auto', 0, 'backup', 2], ['d2', 'auto', 1, 'backup', 2]
  ]) {
    const s = { ...household(), lunch: reserve, meals: { [B.key(25)]: { dinner } } };
    const original = programs.adaptHousehold('home', s);
    assert.equal(plan(original).servings(25, 'dinner'), 2);
    const e = plan(appendWeeks(original, [customWeek('extra', 1, { lunch, dinner: 'cakes' })]));
    assert.equal(e.servings(25, 'dinner'), portions);
    assert.equal(e.meal(26, 'lunch'), expectedLunch);
    assert.equal(e.servings(26, 'dinner'), 2);
    assert.equal(e.prepInputs(4).meals.some(m => m.type === 'lunch'), expectedLunch !== 'leftover');
    assert.ok(!e.aggregate(4).some(row => row[2] === 'dry lentils'));
    if (dinner === 'd0') assert.equal(e.aggregate(3).find(row => row[2] === 'dry lentils')[0], portions / 2);
  }
  const extended = appendWeeks(programs.start('home', 'reset'), [customWeek('more', 7)]);
  assert.equal(plan(extended).servings(25, 'dinner'), 3);
});

test('swapping across weeks carries template variations, preserves checks and flags only changed lists', () => {
  const first = customWeek('one', 1, { dinner: 'tacos', variations: { dinner: 'Tofu' } });
  let p = customPlan([first, customWeek('mid', 2), customWeek('end', 1, { lunch: 'salad', dinner: 'd2' })]);
  for (let w = 0; w < 3; w++) p = plan(p).setShoppingStatus(w, 'done');
  const key = plan(p).groceryRows(1)[0].key;
  p = plan(p).setCheck(1, 'purchased', key, true);
  p = plan(p).setCheck(1, 'prep', 'rice', true);
  const moved = plan(p).moveDinner(0, 3), e = plan(moved);
  assert.equal(e.meal(1, 'lunch'), 'backup');
  assert.equal(e.meal(3, 'lunch'), 'salad');
  assert.equal(e.prepInputs(2).meals.at(-1).variation, 'Tofu');
  assert.equal(e.prepInputs(0).meals.at(-1).variation, '');
  assert.deepEqual([0, 1, 2].map(w => e.shoppingStatus(w).changed), [true, true, true]);
  assert.ok(e.groceryRows(1).find(row => row.key === key).purchased);
  assert.deepEqual(e.prepInputs(1).checks, { rice: true });
  assert.equal(e.prepInputs(0).checks.rice, undefined);
  assert.equal(plan(p).meal(0, 'dinner'), 'tacos');
  assert.throws(() => e.setCheck(3, 'prep', 'rice', true));
  assert.throws(() => e.setShoppingStatus(0, 'invalid'));
  assert.deepEqual(plan(e.moveDinner(0, 3)).aggregate(0), plan(p).aggregate(0));
});

test('unchanged neighboring lists and private links survive a distant dinner swap', () => {
  const s = { ...household(), manual: { 1: ['Extra'] }, meals: { [B.key(8)]: { lunch: 'frozen' } } };
  let p = programs.adaptHousehold('home', s);
  p = appendWeeks(p, [customWeek('extra', 7)]);
  for (let w = 0; w < 5; w++) p = plan(p).setShoppingStatus(w, 'ordered');
  const history = program => adaptPrivate('user', { bank: { [B.key(7)]: true }, journal: { [B.key(7)]: { Mood: '3' } }, experiments: [] },
    { sourceHouseholdId: 'home', program });
  const moved = plan(p).moveDinner(7, 26), e = plan(moved);
  assert.deepEqual(history(moved), history(p));
  assert.deepEqual([0, 1, 2, 3, 4].map(w => e.shoppingStatus(w).changed), [true, false, false, false, true]);
  assert.equal(e.meal(8, 'lunch'), 'frozen');
  assert.equal(e.shoppingStatus(1).status, 'ordered');
  assert.equal(e.groceryRows(1).at(-1).name, 'Extra');
  assert.equal(e.prepInputs(4).meals.find(m => m.type === 'dinner').recipeId, 'chili');
});
