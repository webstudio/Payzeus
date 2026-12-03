const app = require('./app');
const config = require('./lib/config');
const { migrate } = require('./migrate');

migrate()
  .then(() => app.listen(config.port, '0.0.0.0', () => {
    console.log(`PayZeus API running on http://localhost:${config.port}  (demo mode: ${config.demoMode})`);
  }))
  .catch((e) => { console.error('Startup failed:', e.message); process.exit(1); });
