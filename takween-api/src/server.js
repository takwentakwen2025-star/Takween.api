const cfg = require('./config');
const app = require('./app');
const prisma = require('./prisma');

const server = app.listen(cfg.port, () => console.log(`Takween API يعمل على المنفذ ${cfg.port}`));

const stop = async () => {
  server.close(async () => { await prisma.$disconnect(); process.exit(0); });
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
