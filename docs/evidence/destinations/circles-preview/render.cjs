// Share the previous walkthrough's maps, dance cast, tables and offline adapter.
const path = require('node:path');
const render = require('../tables-preview/render.cjs');
render(path.resolve(__dirname, '../dance-preview'), __dirname).catch((error) => {
  console.error(error.message.slice(0, 500));
  process.exitCode = 1;
});
