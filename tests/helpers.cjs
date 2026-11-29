const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.resolve(__dirname, '../data.js'), 'utf8') + ';globalThis.catalog={recipes:RECIPES,dinners:DINNERS}', sandbox);
const catalog = JSON.parse(JSON.stringify(sandbox.catalog));
const household = () => ({ version: 1, meals: {}, variations: {}, pantry: [], purchased: {}, prep: {}, dinner: 2, lunch: 1, breakfast: 1, manual: {}, ratings: {} });
module.exports = { ...catalog, household };
