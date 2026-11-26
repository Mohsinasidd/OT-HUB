require('dotenv').config();
const createApp = require('./app');
const { connectDB } = require('./config/db');

async function start() {
  await connectDB(process.env.MONGO_URI);
  const app = createApp();
  const port = process.env.PORT || 5000;
  app.listen(port, () => {
    console.log(`OT Hub server listening on port ${port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server', err); 
  process.exit(1);
});
