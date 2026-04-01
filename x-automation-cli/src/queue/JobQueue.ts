import crypto from 'node:crypto';
import path from 'node:path';
import { Worker } from 'node:worker_threads';
import schedule from 'node-schedule';
import { Mutex } from 'async-mutex';
import type { AppConfig } from '../config';
import type { AppDatabase } from '../db/db';
import type { JobPayload, JobRow } from '../types/jobs';
import { createJobLogger } from '../logger';

export class JobQueue {
  private readonly accountLocks = new Map<string, Mutex>();

  constructor(private readonly config: AppConfig, private readonly db: AppDatabase) {}

  bootstrapAccounts(): void {
    for (const account of this.config.accounts) {
      this.db.upsertAccount(account);
    }
  }

  bootstrapJobs(): void {
    for (const job of this.config.jobs) {
      const jobId = crypto.randomUUID();
      this.db.enqueueJob(jobId, job, new Date().toISOString());
    }
  }

  enqueue(payload: JobPayload, startAt = new Date()): string {
    const jobId = crypto.randomUUID();
    this.db.enqueueJob(jobId, payload, startAt.toISOString());
    return jobId;
  }

  listDueJobs(): JobRow[] {
    return this.db.listDueJobs(new Date().toISOString());
  }

  async runDueJobs(): Promise<void> {
    const due = this.listDueJobs().slice(0, this.config.queue.maxWorkers);
    await Promise.all(due.map((job) => this.runSingleJob(job)));
  }

  schedule(): void {
    schedule.scheduleJob(`*/${Math.max(1, Math.round(this.config.queue.pollIntervalMs / 1000))} * * * * *`, async () => {
      await this.runDueJobs();
    });
  }

  private async runSingleJob(job: JobRow): Promise<void> {
    const payload = JSON.parse(job.data) as JobPayload;
    const lock = this.getLock(payload.accountUid);
    await lock.runExclusive(async () => {
      const { logger, logFile } = createJobLogger(path.join(this.config.paths.logsDir, payload.module), job.id);
      this.db.markJobRunning(job.id, logFile);
      try {
        const result = await this.spawnWorker(job.id, payload);
        this.db.markJobDone(job.id, result);
        this.db.appendHistory(job.id, payload.module, 'done', JSON.stringify(result), 1, 0);
      } catch (error) {
        const err = error instanceof Error ? error : new Error(String(error));
        logger.error('Job failed', { error: err.message, stack: err.stack });
        this.db.markJobError(job.id, err, this.config.queue.maxAttempts);
        this.db.appendHistory(job.id, payload.module, 'error', err.message, 0, 1);
      }
    });
  }

  private getLock(accountUid: string): Mutex {
    if (!this.accountLocks.has(accountUid)) {
      this.accountLocks.set(accountUid, new Mutex());
    }
    return this.accountLocks.get(accountUid)!;
  }

  private async spawnWorker(jobId: string, payload: JobPayload): Promise<unknown> {
    const compiledPath = path.resolve(__dirname, 'threadWorker.js');
    const sourcePath = path.resolve(process.cwd(), 'src', 'queue', 'threadWorker.ts');
    const workerPath = require('node:fs').existsSync(compiledPath) ? compiledPath : sourcePath;
    return new Promise((resolve, reject) => {
      const worker = new Worker(workerPath, {
        workerData: { config: this.config, jobId, payload },
        execArgv: workerPath.endsWith('.ts') ? ['--require', 'tsx/cjs'] : undefined
      });
      worker.once('message', (message: { ok: boolean; result?: unknown; error?: { message: string; stack?: string } }) => {
        if (message.ok) {
          resolve(message.result);
          return;
        }
        reject(new Error(message.error?.stack ?? message.error?.message ?? 'Worker failed'));
      });
      worker.once('error', reject);
      worker.once('exit', (code) => {
        if (code !== 0) {
          reject(new Error(`Worker exited with code ${code}`));
        }
      });
    });
  }
}
