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
test('automatic lunches follow dinner swaps and takeout falls back', () => {
  const s = household();
  assert.equal(engine.meal(s, 1, 'lunch'), 'leftover');
  s.meals[B.key(0)] = { dinner: 'd2' };
  assert.equal(engine.meal(s, 1, 'lunch'), 'backup');
  s.meals[B.key(0)] = { dinner: 'd0' };
  assert.equal(engine.meal(s, 1, 'lunch'), 'leftover');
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
