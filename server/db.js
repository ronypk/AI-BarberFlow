// Minimal JSON-file store. Swap for PostgreSQL/SQLite later; keep this interface.
const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, 'data', 'db.json');
let state = { users: [], shops: [], services: [], barbers: [], appointments: [], notifications: [], reviews: [], seq: 0 };
if (fs.existsSync(FILE)) state = { ...state, ...JSON.parse(fs.readFileSync(FILE, 'utf8')) };
const save = () => fs.writeFileSync(FILE, JSON.stringify(state, null, 2));
const nextId = () => ++state.seq;
module.exports = { state, save, nextId };
