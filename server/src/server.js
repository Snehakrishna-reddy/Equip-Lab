require('dotenv').config();

const app = require('./app');
const connectDatabase = require('./config/database');

async function startServer() {
  await connectDatabase();

  const port = Number(process.env.PORT) || 5000;
  return app.listen(port, () => {
    console.log(`Equip Lab API listening on port ${port}`);
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Failed to start Equip Lab API:', error);
    process.exitCode = 1;
  });
}

module.exports = startServer;
