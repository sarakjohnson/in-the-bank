/* Storage codecs only. No network, device storage or automatic upgrades. */
(function (root) {
  'use strict';
  const node = typeof module !== 'undefined' && module.exports;
  const Engine = node ? require('./engine.js') : root.BankEngine;
  const State = node ? require('./state.js') : root.BankState;
  const Programs = node ? require('./programs.js') : root.BankPrograms;
  const record = x => !!x && typeof x === 'object' && !Array.isArray(x);
  const every = (x, fn) => record(x) && Object.entries(x).every(([k, v]) => fn(k, v));
  const only = (x, keys) => every(x, k => keys.includes(k));
  const exact = (x, keys) => only(x, keys) && Object.keys(x).length === keys.length;
  const text = (v, n) => typeof v === 'string' && v.length > 0 && v.length <= n && !/[\r\n]/.test(v);
  const token = v => typeof v === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,95}$/.test(v);
  const revision = v => Number.isSafeInteger(v) && v > 0;
  const checks = x => every(x, (key, v) => text(key, 240) && typeof v === 'boolean');
  const journals = x => every(x, (_, entry) => every(entry, (_, v) => typeof v === 'string'));
  const hasPrefix = (v, prefix) => typeof v === 'string' && v.startsWith(prefix) && token(v.slice(prefix.length));
  const runFor = (run, home) => token(home) && (run === 'legacy/' + home || hasPrefix(run, 'run/' + home + '/'));
  // PostgreSQL jsonb::text includes a space after each separator outside strings.
  function fits(value) {
    const json = JSON.stringify(value);
    if (/\\u0000/.test(json.replace(/\\\\/g, ''))) return false;
    const separators = json.replace(/"(?:[^"\\]|\\.)*"/g, '').match(/[,:]/g);
    return new TextEncoder().encode(json).length + (separators?.length || 0) <= 1048576;
  }

  function createStorage(seed) {
    const { recipes, dinners } = seed;
    const model = Programs.createPrograms(seed), engine = Engine.createEngine(recipes, dinners);
    function validWeek(data, runId) {
      if (!exact(data, ['version','id','days','meals','variations','completed','purchased','prep','manual','shopping']) ||
          data.version !== 1 || !hasPrefix(data.id, runId + '/week/') || !Array.isArray(data.days) ||
          !data.days.length || data.days.length > 8) return false;
      const week = { id: data.id.slice(runId.length + 6), days: data.days };
      model.validateWeeks([week]);
      const ids = new Set();
      for (const def of data.days) {
        if (!token(def.id) || (def.theme !== undefined && !text(def.theme, 120))) return false;
        const key = runId + '/day/' + def.id;
        ids.add(key);
        const meals = data.meals[key] ?? {}, variations = data.variations[key] ?? {};
        if (!only(meals, ['breakfast','lunch','dinner']) || !only(variations, ['breakfast','lunch','dinner'])) return false;
        const effective = { ...def, ...meals, variations: { ...def.variations, ...variations } };
        if (meals.lunch === 'auto') return false;
        if (effective.lunch === 'leftover') effective.lunch = 'auto';
        for (const [type, name] of Object.entries(effective.variations)) if (name === '') delete effective.variations[type];
        model.validateWeeks([{ id: week.id, days: [effective] }]);
      }
      const shopping = data.shopping;
      return [data.meals, data.variations].every(map => every(map, (k, v) => ids.has(k) && record(v))) &&
        every(data.completed, (k, v) => ids.has(k) && typeof v === 'boolean') &&
        checks(data.purchased) && checks(data.prep) && Array.isArray(data.manual) && data.manual.every(s => text(s, 180)) &&
        (shopping === null || (exact(shopping, ['status','signature']) && ['needed','ordered','done'].includes(shopping.status) && text(shopping.signature, 100000)));
    }

    function valid(kind, value, { householdId, runId, week } = {}) {
      try {
        if (!record(value) || !fits(value)) return false;
        if (kind === 'household') {
          if (value.version !== 4) return engine.validImport(value);
          if (!exact(value, ['version','activeRunId','breakfast','lunch','dinner','ratings','pantry'])) return false;
          const { activeRunId, version, ...settings } = value;
          return (activeRunId === null || runFor(activeRunId, householdId)) &&
            engine.validImport({ ...State.householdDefaults(), ...settings });
        }
        if (kind === 'private') {
          if (!Object.hasOwn(value, 'version')) return State.validPrivate(value);
          return value.version === 2 && exact(value, ['version','experiments','unresolved']) &&
            exact(value.unresolved, ['bank','journal']) &&
            State.validPrivate({ ...value.unresolved, experiments: value.experiments });
        }
        if (!runFor(runId, householdId)) return false;
        if (kind === 'meta') return exact(value, ['version','templateId','templateRevision','title','mode','templateWeeks','seedRevision']) &&
          value.version === 1 && value.seedRevision === 1 && token(value.templateId) && revision(value.templateRevision) &&
          revision(value.templateWeeks) && value.templateWeeks <= 2147483647 && ['finite','rolling'].includes(value.mode) &&
          text(value.title, 120) && !!value.title.trim();
        if (kind === 'week') return validWeek(value, runId);
        if (kind === 'personal') {
          if (!valid('week', week, { householdId, runId }) || value.id !== week.id) return false;
          const ids = week.days.map(day => runId + '/day/' + day.id);
          return exact(value, ['version','id','bank','journal']) && value.version === 2 &&
            only(value.bank, ids) && checks(value.bank) && only(value.journal, ids) && journals(value.journal);
        }
        return false;
      } catch { return false; }
    }

    function project(program, history) {
      const { householdId, run, settings } = program;
      const context = { householdId, runId: run.id };
      function checked(kind, value, week) {
        if (!valid(kind, value, { ...context, week })) throw Error('Invalid program ' + kind);
        return structuredClone(value);
      }
      const { breakfast, lunch, dinner, ratings, pantry } = settings, template = run.template;
      const household = checked('household', { version: 4, activeRunId: run.id, breakfast, lunch, dinner, ratings, pantry });
      const meta = checked('meta', { version: 1, templateId: template.id, templateRevision: template.revision,
        title: template.title, mode: template.mode, templateWeeks: template.weeks.length, seedRevision: run.catalog.seedRevision });
      const weekIds = new Set(), dayIds = new Set();
      model.validateWeeks(run.weeks.map(w => ({ id: w.definitionId, days: w.days.map(d => d.definition) })));
      if (meta.templateWeeks > run.weeks.length) throw Error('Incomplete template');
      const pickWeek = (map, id, fallback) => Object.hasOwn(map, id) ? map[id] : fallback;
      const weeks = run.weeks.map(({ id, days, definitionId }) => {
        if (id !== run.id + '/week/' + definitionId) throw Error('Invalid week identity');
        weekIds.add(id);
        for (const d of days) {
          if (d.id !== run.id + '/day/' + d.definition.id) throw Error('Invalid day identity');
          dayIds.add(d.id);
        }
        const pick = map => Object.fromEntries(days.filter(d => Object.hasOwn(map, d.id)).map(d => [d.id, map[d.id]]));
        return checked('week', { version: 1, id, days: days.map(d => d.definition), meals: pick(run.meals),
          variations: pick(run.variations), completed: pick(run.completed), purchased: pickWeek(run.purchased, id, {}),
          prep: pickWeek(run.prep, id, {}), manual: pickWeek(run.manual, id, []), shopping: pickWeek(run.shopping, id, null) });
      });
      function requireKeys(maps, ids) {
        if (!maps.every(map => every(map, key => ids.has(key)))) throw Error('Unknown slot in program data');
      }
      requireKeys([run.purchased, run.prep, run.manual, run.shopping], weekIds);
      requireKeys([run.meals, run.variations, run.completed], dayIds);
      const first = run.weeks[0].days[0].id;
      if (run.meals[first]?.lunch === 'leftover') throw Error('No previous dinner');
      const shared = { household, meta, weeks };
      if (!history) return { shared };
      if (!token(history.userId) || (history.runId !== null && history.runId !== run.id)) throw Error('Private run mismatch');
      requireKeys([history.bank, history.journal], history.runId ? dayIds : new Set());
      const personal = checked('private', { version: 2, experiments: history.experiments, unresolved: history.unresolved });
      const entries = weeks.map(week => {
        const keys = week.days.map(d => run.id + '/day/' + d.id);
        const pick = map => Object.fromEntries(keys.filter(k => Object.hasOwn(map, k)).map(k => [k, map[k]]));
        return checked('personal', { version: 2, id: week.id, bank: pick(history.bank), journal: pick(history.journal) }, week);
      });
      return { shared, private: { userId: history.userId, header: personal, weeks: entries } };
    }
    // Read only the documented shared projection. Missing historical settings
    // mean that exact replay is unavailable, even when current settings exist.
    function restoreArchive(row, weekRows, recipeRows) {
      if (!exact(row, ['household_id','run_id','meta','week_count','revision','archived_household'])) {
        throw Error('Invalid archive fields');
      }
      const { household_id: householdId, run_id: runId, meta, archived_household: header } = row;
      const ctx = { householdId, runId };
      const belongs = r => r.household_id === householdId && r.run_id === runId && revision(r.revision);
      if (!revision(row.revision) || !valid('meta', meta, ctx) || header?.version !== 4 ||
          header.activeRunId !== runId || !valid('household', header, ctx) ||
          !Array.isArray(weekRows) || weekRows.length !== row.week_count || weekRows.length < meta.templateWeeks ||
          !Array.isArray(recipeRows)) throw Error('Invalid or incomplete archive');
      const reviewed = recipeRows.map(r => {
        if (!exact(r, ['household_id','run_id','recipe_id','revision','content']) || !belongs(r)) throw Error('Invalid recipe pin');
        return { recipe_id: r.recipe_id, revision: r.revision, content: r.content };
      });
      const weeks = weekRows.map((w, i) => {
        if (!exact(w, ['household_id','run_id','position','revision','data']) || !belongs(w) ||
            w.position !== i || !valid('week', w.data, ctx)) throw Error('Invalid archived week');
        return structuredClone(w.data);
      });
      const first = runId + '/day/' + weeks[0].days[0].id;
      if (weeks[0].meals[first]?.lunch === 'leftover') throw Error('No previous dinner');
      const archive = Programs.createPrograms({ recipes, dinners, reviewed });
      return archive.fromArchive(householdId, structuredClone(header), meta, weeks);
    }
    return { valid, project, restoreArchive };
  }
  const api = { createStorage };
  if (node) module.exports = api;
  else root.BankProgramStorage = api;
})(globalThis);
