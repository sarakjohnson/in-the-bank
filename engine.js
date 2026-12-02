/* Pure domain logic shared by the browser and Node tests. No storage or DOM access. */
(function (root) {
  'use strict';
  const START = '2026-11-29', DAYS = 26, OFFSETS = [0, 8, 15, 22];
  const HOUSEHOLD_FIELDS = ['version', 'meals', 'variations', 'pantry', 'purchased', 'prep', 'dinner', 'lunch', 'breakfast', 'manual', 'ratings'];
  const householdFields = version => [...HOUSEHOLD_FIELDS, ...(version >= 2 ? ['completed'] : []), ...(version >= 3 ? ['shopping'] : [])];
  const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const own = (o, k) => Object.hasOwn(o, k);
  const text = (x, max) => typeof x === 'string' && x.length > 0 && x.length <= max && !/[\r\n]/.test(x);
  const positive = x => Number.isFinite(x) && x > 0;
  const dayDate = i => new Date(2026, 10, 29 + i, 12);
  const key = i => {
    const d = dayDate(i);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const dates = new Set(Array.from({ length: DAYS }, (_, i) => key(i)));
  const todayIndex = date => Math.round((Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(2026, 10, 29)) / 86400000);
  const whichWeek = i => i >= 22 ? 3 : i >= 15 ? 2 : i >= 8 ? 1 : 0;
  const bankCount = bank => [...dates].filter(d => bank?.[d] === true).length;
  // Date keys are stable legacy identifiers for plan slots, not deadlines.
  function planProgress(completed = {}) {
    const next = [...dates].findIndex(d => completed[d] !== true);
    return { index: next < 0 ? DAYS - 1 : next, complete: next < 0, completed: bankCount(completed) };
  }
  function togglePlanDay(state, i) {
    if (!Number.isInteger(i) || i < 0 || i >= DAYS) throw Error('Invalid plan day');
    const completed = state.completed || {}, progress = planProgress(completed);
    if (completed[key(i)] !== true && (progress.complete || i !== progress.index)) throw Error('Complete the current plan day first');
    return { ...state, version: Math.max(2, state.version), completed: { ...completed, [key(i)]: completed[key(i)] !== true } };
  }

  function chunks(lines, max = 1000) {
    if (!Number.isInteger(max) || max < 1) throw Error('Invalid export limit');
    const batches = [];
    let current = '';
    for (const line of lines) {
      if (!text(line, max)) throw Error('Ingredient exceeds the export limit or contains a line break. Shorten it.');
      if (current && current.length + 1 + line.length > max) {
        batches.push(current);
        current = '';
      }
      current += (current ? '\n' : '') + line;
    }
    if (current) batches.push(current);
    return batches;
  }

  // US recipe volume and avoirdupois mass only. Never infer density or package size.
  const UNITS = {
    tsp: ['volume', 1], teaspoon: ['volume', 1], teaspoons: ['volume', 1],
    tbsp: ['volume', 3], tablespoon: ['volume', 3], tablespoons: ['volume', 3],
    cup: ['volume', 48], cups: ['volume', 48],
    oz: ['mass', 1], ounce: ['mass', 1], ounces: ['mass', 1],
    lb: ['mass', 16], lbs: ['mass', 16], pound: ['mass', 16], pounds: ['mass', 16]
  };
  function consolidate(ingredients) {
    const totals = new Map();
    for (const [quantity, rawUnit, rawName] of ingredients) {
      if (!positive(quantity) || !text(rawUnit, 40) || !text(rawName, 180)) throw Error('Invalid ingredient');
      const unit = rawUnit.trim().toLowerCase(), name = rawName.trim();
      const [family, factor] = UNITS[unit] || [unit, 1];
      const id = `${name.toLowerCase()}|${family}`;
      const row = totals.get(id) || [0, family, name];
      row[0] += quantity * factor;
      totals.set(id, row);
    }
    return [...totals.values()].map(([n, family, name]) => {
      const [unit, factor] = family === 'volume' ? (n >= 48 ? ['cup', 48] : n >= 3 ? ['tbsp', 3] : ['tsp', 1]) : family === 'mass' ? ['oz', 1] : [family, 1];
      return [n / factor, unit, name];
    }).sort((a, b) => a[2].localeCompare(b[2]) || a[1].localeCompare(b[1]));
  }

  function createEngine(recipes, dinners) {
    const all = dinners.flat();
    const getRecipe = id => {
      if (!own(recipes, id)) throw Error(`Unknown recipe: ${id}`);
      return recipes[id];
    };
    const weekDays = week => {
      if (!Number.isInteger(week) || !dinners[week]) throw Error('Invalid week');
      return dinners[week].map((_, j) => OFFSETS[week] + j);
    };
    const defBreakfast = i => ['hash', 'yogurt', 'oats', 'yogurt', 'oats', 'yogurt', 'scramble'][dayDate(i).getDay()];
    function meal(state, i, type) {
      const override = state.meals[key(i)]?.[type];
      if (type === 'dinner') return override || all[i];
      if (type === 'breakfast') return override || defBreakfast(i);
      if (override && override !== 'leftover') return override;
      const eligible = i > 0 && getRecipe(meal(state, i - 1, 'dinner')).kind !== 'takeout' && state.lunch > 0;
      return eligible ? 'leftover' : i === 0 ? 'salad' : 'backup';
    }
    function servings(state, i, type) {
      if (type === 'breakfast') return state.breakfast;
      if (type === 'lunch') return Math.max(1, state.lunch);
      const reserve = i < DAYS - 1 && getRecipe(meal(state, i, 'dinner')).kind !== 'takeout' && meal(state, i + 1, 'lunch') === 'leftover';
      return state.dinner + (reserve ? state.lunch : 0);
    }
    // Both occupied slots exchange dinners; lunches remain derived from their
    // preceding dinner unless explicitly overridden. Never move private/day data.
    function moveDinner(state, from, to) {
      if (![from, to].every(i => Number.isInteger(i) && i >= 0 && i < DAYS)) throw Error('Invalid dinner destination');
      if (!validImport(state)) throw Error('The plan is invalid; dinners were kept unchanged');
      if (from === to) return state;
      const source = key(from), target = key(to);
      const meals = { ...state.meals }, variations = { ...state.variations };
      for (const [date, other, index] of [[source, target, to], [target, source, from]]) {
        meals[date] = { ...state.meals[date], dinner: meal(state, index, 'dinner') };
        variations[date] = { ...state.variations[date] };
        delete variations[date].dinner;
        if (state.variations[other]?.dinner) variations[date].dinner = state.variations[other].dinner;
      }
      const next = { ...state, meals, variations };
      if (!validImport(next)) throw Error('The moved dinners could not be validated; the plan was kept unchanged');
      return next;
    }
    // Cookbook recipes have no plan date; use household defaults. Component
    // batches retain their own yield unless a parent supplies a scaled demand.
    function recipeServings(state, id) {
      const r = getRecipe(id);
      if (r.kind === 'dinner') return state.dinner + state.lunch;
      if (r.kind === 'breakfast') return state.breakfast;
      if (r.kind === 'lunch') return Math.max(1, state.lunch);
      return r.servings;
    }
    function expand(id, quantity, variation = '', path = []) {
      const r = getRecipe(id);
      if (path.includes(id)) throw Error(`Circular recipe: ${[...path, id].join(' → ')}`);
      if (!positive(quantity) || !positive(r.servings)) throw Error('Recipe servings must be positive');
      const v = variation ? r.variations?.find(x => x.name === variation) : null;
      if (variation && !v) throw Error(`Unknown variation: ${variation}`);
      const factor = quantity / r.servings;
      const ingredients = r.ingredients.map(([n, u, name]) => [n * factor, u, v?.swap?.[0] === name ? v.swap[1] : name]);
      for (const [component, amount] of r.components || []) {
        ingredients.push(...expand(component, amount * factor, '', [...path, id]));
      }
      return ingredients;
    }
    function aggregate(state, week) {
      const ingredients = [];
      for (const i of weekDays(week)) {
        for (const type of ['breakfast', 'lunch', 'dinner']) {
          const id = meal(state, i, type);
          if (id !== 'leftover') ingredients.push(...expand(id, servings(state, i, type), state.variations[key(i)]?.[type] || ''));
        }
      }
      return consolidate(ingredients);
    }
    function shoppingSignature(state, week) {
      const pantry = new Set(state.pantry.map(name => name.toLowerCase()));
      return JSON.stringify([aggregate(state, week).filter(row => !pantry.has(row[2].toLowerCase())), state.manual[week] || []]);
    }
    function shoppingStatus(state, week) {
      const saved = state.shopping?.[week];
      const changed = !!saved && saved.signature !== shoppingSignature(state, week);
      return { status: saved && !changed ? saved.status : 'needed', changed: changed && saved.status !== 'needed' };
    }
    function setShoppingStatus(state, week, status) {
      if (!Number.isInteger(week) || week < 0 || week > 3 || !['needed', 'ordered', 'done'].includes(status)) throw Error('Invalid shopping status');
      const signature = shoppingSignature(state, week);
      if (!text(signature, 100000)) throw Error('The shopping list is too large to save its status');
      return { ...state, version: 3, completed: state.completed || {}, shopping: { ...state.shopping, [week]: { status, signature } } };
    }
    function validImport(s) {
      try {
        if (!record(s) || ![1, 2, 3].includes(s.version)) return false;
        const fields = householdFields(s.version);
        if (Object.keys(s).length !== fields.length || !fields.every(k => own(s, k))) return false;
        if (s.version >= 2 && (!record(s.completed) || !Object.entries(s.completed).every(([d, done]) => dates.has(d) && typeof done === 'boolean'))) return false;
        if (s.version === 3 && (!record(s.shopping) || !Object.entries(s.shopping).every(([week, entry]) => /^[0-3]$/.test(week) && record(entry) && Object.keys(entry).length === 2 && ['needed', 'ordered', 'done'].includes(entry.status) && text(entry.signature, 100000)))) return false;
        if (!['meals', 'variations', 'purchased', 'prep', 'manual', 'ratings'].every(k => record(s[k]))) return false;
        if (!Array.isArray(s.pantry) || !s.pantry.every(x => text(x, 100))) return false;
        if (!['dinner', 'lunch', 'breakfast'].every(k => Number.isInteger(s[k]) && s[k] >= (k === 'lunch' ? 0 : 1) && s[k] <= 12)) return false;
        for (const [date, meals] of Object.entries(s.meals)) {
          if (!dates.has(date) || !record(meals)) return false;
          for (const [type, id] of Object.entries(meals)) {
            if (!['breakfast', 'lunch', 'dinner'].includes(type) || typeof id !== 'string') return false;
            if (type === 'lunch' && id === 'leftover') { if (date === START) return false; continue; }
            const kind = getRecipe(id).kind;
            if (!(type === 'breakfast' ? kind === 'breakfast' : type === 'dinner' ? ['dinner', 'takeout'].includes(kind) : ['lunch', 'breakfast'].includes(kind))) return false;
          }
        }
        for (const [date, variations] of Object.entries(s.variations)) {
          if (!dates.has(date) || !record(variations)) return false;
          const i = [...dates].indexOf(date);
          for (const [type, name] of Object.entries(variations)) {
            if (!['breakfast', 'lunch', 'dinner'].includes(type) || typeof name !== 'string') return false;
            if (name && !getRecipe(meal(s, i, type)).variations?.some(v => v.name === name)) return false;
          }
        }
        for (const field of ['purchased', 'prep']) {
          for (const [week, checks] of Object.entries(s[field])) {
            if (!/^[0-3]$/.test(week) || !record(checks) || !Object.entries(checks).every(([k, v]) => text(k, 240) && typeof v === 'boolean')) return false;
          }
        }
        if (!Object.entries(s.manual).every(([week, lines]) => /^[0-3]$/.test(week) && Array.isArray(lines) && lines.every(x => text(x, 180)))) return false;
        for (const [id, rating] of Object.entries(s.ratings)) {
          const [recipe, variant, ...extra] = id.split('|');
          const r = getRecipe(recipe);
          if (extra.length || variant === undefined || (variant && !r.variations?.some(v => v.name === variant)) || !['', '1', '2', '3', '4', '5', 1, 2, 3, 4, 5].includes(rating)) return false;
        }
        return true;
      } catch { return false; }
    }
    function householdSnapshot(state) {
      const fields = householdFields(state.version);
      const output = Object.fromEntries(fields.map(k => [k, state[k]]));
      if (!validImport(output)) throw Error('Household data is invalid; export was stopped');
      return JSON.parse(JSON.stringify(output));
    }
    function stepReferences(id, index) {
      const r = getRecipe(id), refs = r.stepIngredients?.[index];
      if (!Number.isInteger(index) || index < 0 || index >= r.steps.length || !Array.isArray(refs)) throw Error(`Missing step ingredients: ${id} step ${index + 1}`);
      const components = new Set((r.components || []).map(([component]) => component));
      const pantry = ref => typeof ref === 'string' && /^pantry:(0|[1-9]\d*)$/.test(ref) && Number(ref.slice(7)) < (r.pantryIngredients || []).length;
      if (refs.some(ref => typeof ref === 'number' ? !Number.isInteger(ref) || ref < 0 || ref >= r.ingredients.length : !pantry(ref) && (typeof ref !== 'string' || !components.has(ref)))) throw Error(`Invalid step ingredients: ${id} step ${index + 1}`);
      if (new Set(refs).size !== refs.length) throw Error(`Duplicate step ingredient: ${id} step ${index + 1}`);
      return refs.map(ref => typeof ref === 'number' ? `ingredient:${ref}` : pantry(ref) ? ref : `component:${ref}`);
    }
    function validateCatalog() {
      if (all.length !== DAYS || dinners.length !== 4 || !dinners.every((w, i) => w.length === [8, 7, 7, 4][i])) throw Error('Invalid dinner schedule');
      all.forEach(getRecipe);
      for (const [id, r] of Object.entries(recipes)) {
        if (id !== r.id || !text(r.name, 180) || !positive(r.servings) || !Array.isArray(r.steps) || !r.steps.length || !r.steps.every(s => text(s, 2000))) throw Error(`Invalid recipe: ${id}`);
        if (r.source && !/^https:\/\//.test(r.source)) throw Error(`Invalid source: ${id}`);
        if (!Array.isArray(r.ingredients) || !r.ingredients.every(a => Array.isArray(a) && a.length === 3 && positive(a[0]) && text(a[1], 40) && text(a[2], 180))) throw Error(`Invalid ingredients: ${id}`);
        if (r.pantryIngredients && (!Array.isArray(r.pantryIngredients) || !r.pantryIngredients.every(a => Array.isArray(a) && a.length === 3 && positive(a[0]) && text(a[1], 40) && text(a[2], 180)))) throw Error(`Invalid pantry ingredients: ${id}`);
        if (r.stepIngredients) {
          if (!Array.isArray(r.stepIngredients) || r.stepIngredients.length !== r.steps.length) throw Error(`Invalid step ingredients: ${id}`);
          r.steps.forEach((_, index) => stepReferences(id, index));
        }
        const names = (r.variations || []).map(v => v.name);
        if (new Set(names).size !== names.length) throw Error(`Duplicate variation: ${id}`);
        consolidate(expand(id, r.servings));
        for (const v of r.variations || []) consolidate(expand(id, r.servings, v.name));
      }
      return true;
    }
    return { weekDays, defBreakfast, meal, servings, moveDinner, recipeServings, expand, aggregate, shoppingSignature, shoppingStatus, setShoppingStatus, validImport, householdSnapshot, validateCatalog, stepReferences };
  }
  const api = { createEngine, dayDate, key, todayIndex, whichWeek, bankCount, planProgress, togglePlanDay, chunks, consolidate, START, DAYS, OFFSETS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BankEngine = api;
})(globalThis);
