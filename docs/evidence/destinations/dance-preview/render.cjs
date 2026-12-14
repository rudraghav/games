// Build the same offline floor and table simulations with a dance cast.
const render = require('../tables-preview/render.cjs');
render(__dirname).catch((error) => {
  console.error(error.message.slice(0, 500));
  process.exitCode = 1;
});
