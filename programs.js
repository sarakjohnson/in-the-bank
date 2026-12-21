/* Pure, in-memory program model. Only the legacy adapters read snapshot shapes. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Engine = node ? require('./engine.js') : root.BankEngine;
  const State = node ? require('./state.js') : root.BankState;
  const Content = node ? require('./recipe-content.js') : root.BankRecipes;
  const kinds = { breakfast: ['breakfast'], lunch: ['lunch', 'breakfast'], dinner: ['dinner', 'takeout'] };
  const themes = ['Comfort', 'Mediterranean', 'Takeout', 'Mexican', 'Takeout', 'Asian', 'Explore'];

  function freeze(value) {
    if (value && typeof value === 'object' && !Object.isFrozen(value)) {
      Object.values(value).forEach(freeze);
      Object.freeze(value);
    }
    return value;
  }
  function fields(value, required, optional = []) {
    if (!value || typeof value !== 'object' || Array.isArray(value) ||
        required.some(key => !Object.hasOwn(value, key)) ||
        Object.keys(value).some(key => !required.includes(key) && !optional.includes(key))) {
      throw Error('Missing or unknown fields in program data');
    }
  }
  function id(value) {
    // Reserve "/" for namespacing. Never use display positions as lookup keys.
    if (typeof value !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(value)) throw Error('Invalid ID');
    return value;
  }
  const label = value => typeof value === 'string' && value.trim().length > 0;

  function validateWeeks(weeks, recipes, seen = new Set()) {
    function unique(key) {
      if (seen.has(id(key))) throw Error('Duplicate slot ID');
      seen.add(key);
    }
    if (!Array.isArray(weeks) || !weeks.length) throw Error('Expected at least one week');
    for (const week of weeks) {
      fields(week, ['id', 'days']);
      unique(week.id);
      if (!Array.isArray(week.days) || !week.days.length) throw Error('Empty week');
      for (const day of week.days) {
        fields(day, ['id', 'breakfast', 'lunch', 'dinner', 'variations'], ['theme']);
        unique(day.id);
        if (Object.hasOwn(day, 'theme') && !label(day.theme)) throw Error('Invalid theme');
        fields(day.variations, [], Object.keys(kinds));
        for (const [type, allowed] of Object.entries(kinds)) {
          const key = day[type], variation = day.variations[type];
          const automatic = type === 'lunch' && key === 'auto';
          if (!automatic && (typeof key !== 'string' || !Object.hasOwn(recipes, key) || !allowed.includes(recipes[key].kind))) {
            throw Error('Invalid ' + type + ' recipe');
          }
          if (Object.hasOwn(day.variations, type) &&
              (automatic || !label(variation) || !recipes[key].variations?.some(v => v.name === variation))) {
            throw Error('Invalid ' + type + ' variation');
          }
        }
      }
    }
  }

  function pinTemplate(input, recipes) {
    const template = structuredClone(input);
    fields(template, ['version', 'id', 'revision', 'title', 'mode', 'weeks']);
    id(template.id);
    if (template.version !== 1 || !Number.isSafeInteger(template.revision) || template.revision < 1 ||
        !label(template.title) || !['finite', 'rolling'].includes(template.mode)) throw Error('Invalid template');
    validateWeeks(template.weeks, recipes);
    return freeze(template);
  }

  function resetTemplate(dinners, engine) {
    let index = 0;
    const weeks = dinners.map((week, w) => ({
      id: 'w' + (w + 1),
      days: week.map(dinner => {
        const i = index++;
        return {
          id: 'd' + (i + 1), breakfast: engine.defBreakfast(i), lunch: 'auto', dinner, variations: {},
          theme: i === 25 ? 'Holiday / flexible' : themes[Engine.dayDate(i).getDay()]
        };
      })
    }));
    return { version: 1, id: 'reset-26', revision: 1, title: '26-day reset', mode: 'finite', weeks };
  }

  function slots(runId, weeks) {
    return weeks.map(week => ({
      id: runId + '/week/' + week.id, definitionId: week.id,
      days: week.days.map(definition => ({ id: runId + '/day/' + definition.id, definition }))
    }));
  }
  // A caller supplies one fresh key per new run. The legacy namespace is reserved,
  // so even a repeat of the unedited reset cannot inherit any date aliases.
  function newRun(householdId, key, template, catalog) {
    const runId = 'run/' + id(householdId) + '/' + id(key);
    return {
      id: runId, template, catalog, weeks: slots(runId, template.weeks), aliases: {},
      meals: {}, variations: {}, completed: {}, purchased: {}, prep: {}, manual: {}, shopping: {}
    };
  }
  function settings({ breakfast, lunch, dinner, pantry, ratings }) {
    return { breakfast, lunch, dinner, pantry, ratings };
  }

  function validateSeed(recipes) {
    const required = ['id', 'name', 'kind', 'servings', 'mins', 'ingredients', 'steps', 'stepIngredients'];
    const optional = ['source', 'author', 'notes', 'prep', 'components', 'variations', 'stepVersion', 'pantryIngredients'];
    for (const recipe of Object.values(recipes)) {
      fields(recipe, required, optional);
      for (const variation of recipe.variations || []) fields(variation, ['name'], ['note', 'swap']);
    }
    // These recipes are referenced implicitly by the automatic lunch policy.
    for (const key of ['salad', 'backup']) {
      if (recipes[key]?.kind !== 'lunch') throw Error('Invalid automatic lunch recipe');
    }
  }

  function createPrograms(input) {
    fields(input, ['recipes', 'dinners'], ['reviewed']);
    const { recipes, dinners, reviewed = [] } = input;
    // Pin the seed release plus the actual reviewed content revisions. stepVersion
    // alone identifies cooking checks, not a revision of the whole recipe.
    const pinned = structuredClone(recipes), schedule = structuredClone(dinners);
    validateSeed(pinned);
    // This also validates the original schedule, component graph and cooking references.
    Content.apply(pinned, schedule, reviewed);
    const engine = Engine.createEngine(pinned, schedule);
    const catalog = freeze({
      seedRevision: 1, recipes: pinned,
      revisions: Object.fromEntries(reviewed.map(row => [row.recipe_id, row.revision]))
    });
    const reset = pinTemplate(resetTemplate(schedule, engine), pinned);

    function start(householdId, key, template = reset) {
      const run = newRun(householdId, key, pinTemplate(template, pinned), catalog);
      return freeze({ householdId, settings: settings(State.householdDefaults()), run });
    }

    function adaptHousehold(householdId, snapshot) {
      if (!engine.validImport(snapshot)) throw Error('Invalid legacy household');
      const data = engine.householdSnapshot(snapshot);
      const runId = 'legacy/' + id(householdId);
      const weeks = slots(runId, reset.weeks);
      const aliases = Object.fromEntries(weeks.flatMap(w => w.days).map((day, i) => [Engine.key(i), day.id]));
      const byDay = entries => Object.fromEntries(Object.entries(entries).map(([date, value]) => [aliases[date], value]));
      const byWeek = entries => Object.fromEntries(Object.entries(entries).map(([w, value]) => [weeks[w].id, value]));
      const run = {
        id: runId, template: reset, catalog, weeks, aliases,
        meals: byDay(data.meals), variations: byDay(data.variations), completed: byDay(data.completed || {}),
        purchased: byWeek(data.purchased), prep: byWeek(data.prep), manual: byWeek(data.manual),
        shopping: byWeek(data.shopping || {})
      };
      return freeze({ householdId, settings: settings(data), run });
    }
    // The storage codec has validated the complete run, header, weeks and pins.
    // Derive stable slots from the stored definitions, never today's calendar.
    function fromArchive(householdId, header, meta, records, partial = false) {
      const runId = header.activeRunId;
      const weeks = records.map(w => ({ id: w.id.slice(runId.length + 6), days: w.days }));
      validateWeeks(weeks, pinned);
      const template = pinTemplate({ version: 1, id: meta.templateId, revision: meta.templateRevision,
        title: meta.title, mode: meta.mode, weeks: weeks.slice(0, meta.templateWeeks) }, pinned);
      const run = { id: runId, template, catalog, weeks: slots(runId, weeks), aliases: {} };
      if (!partial && runId === 'legacy/' + householdId) {
        const expected = reset.weeks.flatMap(w => w.days.map(d => d.id));
        const actual = template.weeks.flatMap(w => w.days.map(d => d.id));
        if (template.id !== reset.id || actual.length !== expected.length || actual.some((k,i) => k !== expected[i])) {
          throw Error('Invalid legacy archive');
        }
        run.aliases = Object.fromEntries(actual.map((key,i) => [Engine.key(i), runId + '/day/' + key]));
      }
      for (const field of ['meals','variations','completed']) {
        run[field] = Object.fromEntries(records.flatMap(w => Object.entries(w[field])));
      }
      for (const field of ['purchased','prep','manual','shopping']) {
        run[field] = Object.fromEntries(records.map(w => [w.id, w[field]]));
      }
      return freeze({ householdId, settings: settings(header), run });
    }
    return { reset, start, adaptHousehold, fromArchive, validateWeeks: weeks => validateWeeks(weeks, pinned) };
  }

  function appendWeeks(program, input) {
    const { run } = program;
    const weeks = structuredClone(input);
    const used = new Set(run.weeks.flatMap(w => [w.definitionId, ...w.days.map(day => day.definition.id)]));
    validateWeeks(weeks, run.catalog.recipes, used);
    return freeze({ ...program, run: { ...run, weeks: [...run.weeks, ...slots(run.id, weeks)] } });
  }

  function repeatRun(program, key) {
    const { householdId, settings, run: previous } = program;
    const run = newRun(householdId, key, previous.template, previous.catalog);
    if (run.id === previous.id) throw Error('Duplicate run ID');
    return freeze({ householdId, settings, run });
  }

  // Wellness follows the account. An active household or a matching date alone
  // is never evidence of origin. Only a confirmed legacy run may claim an entry.
  function adaptPrivate(userId, snapshot, { program, sourceHouseholdId = null } = {}) {
    id(userId);
    if (!State.validPrivate(snapshot)) throw Error('Invalid legacy private data');
    const data = structuredClone(snapshot);
    const sourceRunId = sourceHouseholdId === null ? null : 'legacy/' + id(sourceHouseholdId);
    const run = sourceRunId && sourceRunId === program?.run.id ? program.run : null;
    const result = {
      userId, sourceHouseholdId, runId: run?.id ?? null, experiments: data.experiments,
      unresolved: {}
    };
    for (const name of ['bank', 'journal']) {
      const linked = [], unresolved = [];
      for (const [date, value] of Object.entries(data[name])) {
        if (run && Object.hasOwn(run.aliases, date)) linked.push([run.aliases[date], value]);
        else unresolved.push([date, value]);
      }
      result[name] = Object.fromEntries(linked);
      result.unresolved[name] = Object.fromEntries(unresolved);
    }
    return freeze(result);
  }

  const api = { createPrograms, appendWeeks, repeatRun, resolveWeeks: Engine.resolveWeeks, adaptPrivate };
  if (node) module.exports = api;
  else root.BankPrograms = api;
})(globalThis);
