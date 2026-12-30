require('dotenv').config()

const app = require('./app');
const { connectMongo } = require('./config/mongo');
const { initTables } = require('./config/sqlite');
const { ensureBootstrapAdmin } = require('./config/bootstrap');
const { seedDemoData } = require('./config/demoSeed');

async function startServer() {
  try {
    await initTables();
    console.log('SQLite ready');
    await ensureBootstrapAdmin();
    await seedDemoData();
    await connectMongo();

    const port = process.env.PORT || 3000;
    const server = app.listen(port, () => {
      console.log(`ClinicQ running on http://localhost:${port}`);
    });
    server.on('error', (error) => {
      console.error(error.message);
      process.exit(1);
    });
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

startServer();
