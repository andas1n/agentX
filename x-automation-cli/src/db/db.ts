import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import Database from 'better-sqlite3';
import type { AppConfig } from '../config';
import type { AccountRecord, JobDetailRow, JobPayload, JobRow } from '../types/jobs';

export class AppDatabase {
  private readonly db: Database.Database;

  constructor(config: AppConfig) {
    const databasePath = path.join(config.paths.dataDir, 'x-automation.db');
    this.db = new Database(databasePath);
    this.db.pragma('journal_mode = WAL');
    this.migrate();
  }

  private migrate(): void {
    const schemaPath = path.resolve(__dirname, 'schema.sql');
    const fallbackSchemaPath = path.resolve(process.cwd(), 'src', 'db', 'schema.sql');
    const sql = fs.readFileSync(fs.existsSync(schemaPath) ? schemaPath : fallbackSchemaPath, 'utf8');
    this.db.exec(sql);
  }

  upsertAccount(account: AccountRecord): void {
    const params = {
      uid: account.uid,
      password: account.password ?? null,
      twoFa: account.twoFa ?? null,
      cookie: account.cookie ?? null,
      token: account.token ?? null,
      email: account.email ?? null,
      proxy: account.proxy ?? null,
      userAgent: account.userAgent ?? null,
      categoryId: account.categoryId ?? null,
      profileAssign: account.profileAssign ?? null,
      profileId: account.profileId ?? null,
      screenName: account.screenName ?? null,
      status: account.status ?? null,
      uuid: account.uuid ?? null
    };
    this.db.prepare(`
      INSERT INTO account (uid, password, twoFa, cookie, token, email, proxy, user_agent, categoryId, profileAssign, profileId, status, uuid)
      VALUES (@uid, @password, @twoFa, @cookie, @token, @email, @proxy, @userAgent, @categoryId, @profileAssign, @profileId, @status, @uuid)
      ON CONFLICT(uid) DO UPDATE SET
        password = excluded.password,
        twoFa = excluded.twoFa,
        cookie = excluded.cookie,
        token = excluded.token,
        email = excluded.email,
        proxy = excluded.proxy,
        user_agent = excluded.user_agent,
        categoryId = excluded.categoryId,
        profileAssign = excluded.profileAssign,
        profileId = excluded.profileId,
        status = excluded.status,
        uuid = excluded.uuid
    `).run(params);
  }

  getAccount(uid: string): AccountRecord | undefined {
    const row = this.db.prepare('SELECT uid, password, twoFa, cookie, token, email, proxy, user_agent as userAgent, categoryId, profileAssign, profileId, status, uuid FROM account WHERE uid = ?').get(uid) as AccountRecord | undefined;
    return row;
  }

  ensureChromeProfile(accountUid: string, profilesDir: string): { id: string; profilePath: string } {
    const existing = this.db.prepare('SELECT id, profilePath FROM chrome_profile WHERE accountUid = ?').get(accountUid) as { id: string; profilePath: string } | undefined;
    if (existing?.profilePath) {
      return existing;
    }
    const id = accountUid;
    const profilePath = path.join(profilesDir, accountUid.replace(/[^a-zA-Z0-9._-]/g, '_'));
    fs.mkdirSync(profilePath, { recursive: true });
    this.db.prepare(
      'INSERT OR REPLACE INTO chrome_profile (id, os, browser, language, network, config, command, version, profilePath, accountUid) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, os.platform(), 'chrome', 'en', null, JSON.stringify({ accountUid }), null, process.version, profilePath, accountUid);
    return { id, profilePath };
  }

  saveSeedPost(accountUid: string, postId: string, url: string, content: string): void {
    this.db.prepare('INSERT OR REPLACE INTO post (id, url, content, media, accountUid) VALUES (?, ?, ?, ?, ?)').run(postId, url, content, null, accountUid);
    this.db.prepare('INSERT INTO accounts_posts (accountUid, postId) VALUES (?, ?)').run(accountUid, postId);
  }

  enqueueJob(id: string, payload: JobPayload, startAt: string): void {
    this.db.prepare('INSERT INTO job (id, attempts, data, startAt) VALUES (?, 0, ?, ?)').run(id, JSON.stringify(payload), startAt);
    this.db.prepare('INSERT INTO job_detail (id, jobId, status, retried) VALUES (?, ?, ?, 0)').run(`${id}:detail`, id, 'QUEUE');
  }

  listDueJobs(nowIso: string): JobRow[] {
    return this.db.prepare('SELECT id, attempts, data, startAt, endAt, customResult FROM job WHERE endAt IS NULL AND startAt <= ? ORDER BY startAt ASC').all(nowIso) as JobRow[];
  }

  markJobRunning(jobId: string, logFile: string): void {
    this.db.prepare('UPDATE job_detail SET status = ?, logRunning = ? WHERE jobId = ?').run('running', logFile, jobId);
  }

  markJobDone(jobId: string, result: unknown): void {
    this.db.prepare('UPDATE job SET endAt = ?, customResult = ? WHERE id = ?').run(new Date().toISOString(), JSON.stringify(result), jobId);
    this.db.prepare('UPDATE job_detail SET status = ?, logs = ? WHERE jobId = ?').run('done', JSON.stringify(result), jobId);
  }

  markJobError(jobId: string, error: Error, maxAttempts: number): void {
    const current = this.db.prepare('SELECT attempts FROM job WHERE id = ?').get(jobId) as { attempts: number } | undefined;
    const attempts = (current?.attempts ?? 0) + 1;
    this.db.prepare('UPDATE job SET attempts = ?, customResult = ? WHERE id = ?').run(attempts, JSON.stringify({ error: error.message }), jobId);
    const status = attempts >= maxAttempts ? 'error' : 'QUEUE';
    this.db.prepare('UPDATE job_detail SET status = ?, retried = ?, logs = ? WHERE jobId = ?').run(status, attempts, error.stack ?? error.message, jobId);
    if (attempts >= maxAttempts) {
      this.db.prepare('UPDATE job SET endAt = ? WHERE id = ?').run(new Date().toISOString(), jobId);
    }
  }

  appendHistory(jobId: string, action: string, status: string, content: string, successCount = 0, errorCount = 0): void {
    this.db.prepare(
      'INSERT INTO history_action (job_id, job_detail_id, action_name, status, success_count, error_count, content) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(jobId, `${jobId}:detail`, action, status, successCount, errorCount, content);
  }

  insertScanAccount(jobId: string, accountUid: string, record: Record<string, unknown>): void {
    this.db.prepare(
      'INSERT INTO scanAccount (jobId, accountUid, profileId, username, name, followersCount, friendsCount, description, rawJson) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(jobId, accountUid, record.profileId ?? null, record.username ?? null, record.name ?? null, record.followersCount ?? null, record.friendsCount ?? null, record.description ?? null, JSON.stringify(record));
  }

  insertScanPost(jobId: string, accountUid: string, record: Record<string, unknown>): void {
    this.db.prepare(
      'INSERT INTO scanPost (jobId, accountUid, tweetId, url, content, favoriteCount, replyCount, retweetCount, rawJson) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(jobId, accountUid, record.tweetId ?? null, record.url ?? null, record.content ?? null, record.favoriteCount ?? null, record.replyCount ?? null, record.retweetCount ?? null, JSON.stringify(record));
  }

  insertScanHashtag(jobId: string, accountUid: string, hashtag: string, record: Record<string, unknown>): void {
    this.db.prepare(
      'INSERT INTO scanHashTag (jobId, accountUid, hashtag, tweetId, url, content, rawJson) VALUES (?, ?, ?, ?, ?, ?, ?)'
    ).run(jobId, accountUid, hashtag, record.tweetId ?? null, record.url ?? null, record.content ?? null, JSON.stringify(record));
  }

  insertScanInteraction(jobId: string, accountUid: string, targetId: string, action: string, status: string, raw: unknown): void {
    this.db.prepare(
      'INSERT INTO scanInteraction (jobId, accountUid, targetId, action, status, rawJson) VALUES (?, ?, ?, ?, ?, ?)'
    ).run(jobId, accountUid, targetId, action, status, JSON.stringify(raw));
  }

  listJobDetails(): JobDetailRow[] {
    return this.db.prepare('SELECT id, jobId, status, retried, logRunning, logs FROM job_detail ORDER BY id DESC').all() as JobDetailRow[];
  }

  logProxy(provider: string, message: string): void {
    this.db.prepare('INSERT INTO logs (provider, message) VALUES (?, ?)').run(provider, message);
  }

  upsertSession(threadId: string, status: 'Active' | 'Inactive', proxyId: number | null = null): void {
    this.db.prepare('INSERT INTO sessions (threadId, status, proxyId) VALUES (?, ?, ?)').run(threadId, status, proxyId);
  }

  logRestart(threadId: string, reason: string): void {
    this.db.prepare('INSERT INTO restarts (threadId, reason) VALUES (?, ?)').run(threadId, reason);
  }

  recordIpChange(oldHost: string | null, newHost: string, provider: string, isReused: boolean, usageCount: number): void {
    this.db.prepare('INSERT INTO ip_changes (oldHost, newHost, changeTime, provider, isReused, usageCount) VALUES (?, ?, ?, ?, ?, ?)').run(oldHost, newHost, new Date().toISOString(), provider, isReused ? 1 : 0, usageCount);
  }
}
