import { parentPort, workerData, threadId } from 'node:worker_threads';
import { AppDatabase } from '../db/db';
import { createJobLogger } from '../logger';
import { runJobWorker } from './worker';
import type { AppConfig } from '../config';
import type { JobPayload } from '../types/jobs';

interface WorkerDataShape {
  config: AppConfig;
  jobId: string;
  payload: JobPayload;
}

async function main(): Promise<void> {
  const data = workerData as WorkerDataShape;
  const db = new AppDatabase(data.config);
  const { logger, logFile } = createJobLogger(`${data.config.paths.logsDir}/${data.payload.module}`, data.jobId);
  db.upsertSession(`${threadId}`, 'Active');
  db.markJobRunning(data.jobId, logFile);
  try {
    const result = await runJobWorker(data.config, db, logger, data.jobId, data.payload);
    parentPort?.postMessage({ ok: true, result });
  } catch (error) {
    const err = error instanceof Error ? error : new Error(String(error));
    db.logRestart(`${threadId}`, err.message);
    parentPort?.postMessage({ ok: false, error: { message: err.message, stack: err.stack } });
  } finally {
    db.upsertSession(`${threadId}`, 'Inactive');
  }
}

main().catch((error) => {
  const err = error instanceof Error ? error : new Error(String(error));
  parentPort?.postMessage({ ok: false, error: { message: err.message, stack: err.stack } });
});
