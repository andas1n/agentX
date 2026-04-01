import fs from 'node:fs';
import path from 'node:path';
import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';

export function createJobLogger(logsDir: string, jobId: string): { logger: winston.Logger; logFile: string } {
  fs.mkdirSync(logsDir, { recursive: true });
  const logFile = path.join(logsDir, `${jobId}-%DATE%.log`);
  const transport = new DailyRotateFile({
    filename: logFile,
    datePattern: 'YYYY-MM-DD',
    zippedArchive: false,
    maxFiles: '14d'
  });

  const logger = winston.createLogger({
    level: 'info',
    format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
    transports: [transport, new winston.transports.Console({ format: winston.format.simple() })]
  });

  return { logger, logFile };
}
