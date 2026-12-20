#!/usr/bin/env node
// Read LeanSpec's own JSON. No generated index or second status store.
'use strict';
const {execFileSync} = require('node:child_process');
const {readdirSync} = require('node:fs');
const {resolve} = require('node:path');
const {strict: assert} = require('node:assert');

const cwd = resolve(__dirname, '..');
const lean = (...args) => JSON.parse(execFileSync('leanspec', [...args, '-o', 'json'], {cwd, encoding:'utf8'}));
const number = id => id.split('-')[0].padStart(3, '0');
const specs = new Map();
const priority = ['critical', 'high', 'medium', 'low'];
const label = s => s.id + '  ' + s.title;
const done = s => s.status === 'complete';
const live = s => ['planned','in-progress'].includes(s.status);
const waiting = s => s.deps.filter(d => !done(d));
const near = s => [...s.children, ...s.deps];
const resolved = s => near(s).every(r => done(r) || (r.status === 'archived' && r.parent === s));

function load() {
  const {adapter, schema} = lean('capabilities');
  assert.equal(adapter, 'markdown', 'This queue uses local Markdown folders');
  const states = schema.fields.find(f => f.semantic === 'status').kind.options.map(o => o.value);
  // "list" omits archived specs. Read every numbered folder to distinguish retired work from missing links.
  for (const folder of readdirSync(__dirname, {withFileTypes:true})) {
    if (!folder.isDirectory() || !/^\d+-/.test(folder.name)) continue;
    const id = number(folder.name);
    assert(!specs.has(id), 'Duplicate spec number ' + id);
    const {id: full, title, fields, links} = lean('view', folder.name);
    assert.equal(full, folder.name);
    const status = fields.status.value;
    const body = fields.content.value;
    assert(states.includes(status), 'Unknown status on ' + id);
    if (status !== 'archived') {
      for (const heading of ['Overview','Requirements','Non-goals','Acceptance criteria','Reference']) {
        assert(body.includes('## ' + heading + '\n'), id + ' missing ' + heading);
      }
      assert(/^- \[[ xX]\] /m.test(body), id + ' needs a checklist');
      if (status === 'complete') assert(!/^- \[ \] /m.test(body), id + ' has unfinished checks');
    }
    specs.set(id, {id, full, title, status, links, rank: priority.indexOf(fields.priority?.value || 'medium'),
      release: fields.tags?.value.includes('release'), deps:[], children:[]});
  }
  assert(specs.size, 'No numbered specs found');
  for (const s of specs.values()) {
    for (const {link_type: type, target_id: target} of s.links) {
      if (!['parent','depends_on'].includes(type)) continue;
      const ref = specs.get(number(target));
      assert(ref && (/^\d+$/.test(target) || target === ref.full),
        s.id + ' has unknown target ' + target);
      assert(!s.deps.includes(ref) && s.parent !== ref, s.id + ' repeats a link to ' + ref.id);
      if (type === 'parent') {
        assert(!s.parent, s.id + ' has multiple parents');
        s.parent = ref;
        ref.children.push(s);
      } else s.deps.push(ref);
    }
  }
  const visited = new Set();
  function visit(s, path=[]) {
    if (visited.has(s)) return;
    assert(!path.includes(s.id), 'Cycle ' + [...path,s.id].join(' → '));
    for (const ref of near(s)) visit(ref, [...path,s.id]);
    if (done(s)) assert(resolved(s),
      s.id + ' closed with unresolved work');
    if (live(s)) assert(!s.deps.some(d => d.status === 'archived'), s.id + ' depends on archived work');
    visited.add(s);
  }
  for (const s of specs.values()) visit(s);
}

function show(filter) {
  const all = [...specs.values()];
  const units = all.filter(s => !s.release && !s.children.length && s.status !== 'archived');
  if (filter === '--check') {
    console.log(all.length + ' specs checked · ' + all.filter(s => s.release).length + ' releases · ' +
      all.reduce((n,s) => n + s.deps.length, 0) + ' dependencies · no broken links or cycles');
    return;
  }
  if (filter) {
    const s = specs.get(number(filter));
    assert(s, 'Use a spec number, --check, or no argument.');
    console.log(label(s) + ' (' + s.status + ')');
    if (s.parent) console.log('Parent ' + label(s.parent));
    for (const d of s.deps) console.log('Needs ' + label(d) + ' (' + d.status + ')');
    for (const c of s.children) console.log(label(c) + ' · ' + c.status + blockers(c));
    const unlocks = all.filter(d => live(d) && d.deps.includes(s));
    if (unlocks.length) console.log('Direct dependents ' + unlocks.map(d => d.id).join(', '));
    return;
  }
  const active = units.filter(s => s.status === 'in-progress');
  const ready = units.filter(s => s.status === 'planned' && !waiting(s).length)
    .sort((a,b) => a.rank - b.rank || Number(a.id) - Number(b.id));
  console.log(active.length + ' active · ' + ready.length + ' ready · ' +
    units.filter(s => s.status === 'planned' && waiting(s).length).length + ' blocked · ' +
    units.filter(done).length + ' finished · ' + units.filter(s => s.status === 'draft').length + ' drafts');
  for (const s of active) console.log('Resume ' + label(s) + blockers(s));
  for (const s of ready.slice(0,5)) console.log('Ready  ' + label(s));
  for (const s of all.filter(s => live(s) && s.children.length && resolved(s))) console.log('Review ' + label(s));
}
function blockers(s) {
  return waiting(s).length ? ' · needs ' + waiting(s).map(d => d.id).join(', ') : '';
}
try { load(); show(process.argv[2]); }
catch (err) { console.error(err.message); process.exitCode = 1; }
