import { createApp } from './app.js';
import { env } from './config/env.js';
import { startExpirePendingJob } from './jobs/expirePending.js';

const app = createApp();
startExpirePendingJob();

app.listen(env.PORT, () => {
  console.log(`Server listening on http://localhost:${env.PORT}`);
});
