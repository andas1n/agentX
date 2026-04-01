import path from 'node:path';
import { loadConfig } from './config';
import { AppDatabase } from './db/db';
import { JobQueue } from './queue/JobQueue';
import { ProxyManager } from './proxy/manager';
import type { JobPayload } from './types/jobs';

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const configPath = getArgValue(args, '--config');
  const config = loadConfig(configPath);
  const db = new AppDatabase(config);
  const queue = new JobQueue(config, db);

  queue.bootstrapAccounts();

  const command = args[0] ?? 'help';
  switch (command) {
    case 'bootstrap':
      queue.bootstrapJobs();
      console.log('Config accounts and jobs loaded into SQLite');
      break;
    case 'enqueue': {
      const payloadArg = getArgValue(args, '--payload');
      if (!payloadArg) throw new Error('Missing --payload path');
      const payload = JSON.parse(require('node:fs').readFileSync(path.resolve(payloadArg), 'utf8')) as JobPayload;
      const jobId = queue.enqueue(payload);
      console.log(`Enqueued ${jobId}`);
      break;
    }
    case 'run-due':
      await queue.runDueJobs();
      console.log('Due jobs processed');
      break;
    case 'daemon':
      queue.schedule();
      console.log('Scheduler started');
      break;
    case 'rotate-proxy': {
      const manager = new ProxyManager(config, db);
      const result = await manager.rotateIfConfigured();
      console.log(JSON.stringify(result, null, 2));
      break;
    }
    case 'jobs':
      console.log(JSON.stringify(db.listJobDetails(), null, 2));
      break;
    default:
      printHelp();
  }
}

function getArgValue(args: string[], flag: string): string | undefined {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

function printHelp(): void {
  console.log(`Usage:
  npm run dev -- bootstrap --config config.json
  npm run dev -- enqueue --config config.json --payload job.json
  npm run dev -- run-due --config config.json
  npm run dev -- daemon --config config.json
  npm run dev -- rotate-proxy --config config.json
  npm run dev -- jobs --config config.json`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.stack : error);
  process.exitCode = 1;
});
