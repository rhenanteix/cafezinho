import { app } from "./app";
import { env } from "./config/env";
import { logger } from "./utils/logger";
import { runCleanup, startCleanupJob } from "./services/cleanup";

app.listen(env.port, () => {
  logger.info(`Cafezinho API rodando em http://localhost:${env.port}`);
  if (!env.isTest) {
    runCleanup().catch((err) => logger.error("falha na limpeza inicial", err));
    startCleanupJob();
  }
});
