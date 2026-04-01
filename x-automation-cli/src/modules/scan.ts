import fs from 'node:fs';
import { format } from '@fast-csv/format';
import type { Logger } from 'winston';
import type { Page } from 'playwright';
import type { AppConfig } from '../config';
import { X_ENDPOINTS } from '../constants';
import type { ScanJobPayload } from '../types/jobs';
import { fetchWithAccountAuth, resolveExportPath, waitFromRange } from './common';
import type { AppDatabase } from '../db/db';

type ScanRecord = Record<string, unknown>;

export async function runScanModule(
  config: AppConfig,
  logger: Logger,
  page: Page,
  payload: ScanJobPayload,
  db: AppDatabase,
  jobId: string
): Promise<{ accounts: number; posts: number; csv?: string }> {
  let accountCount = 0;
  let postCount = 0;
  const csvRows: ScanRecord[] = [];
  const maxPages = payload.maxPages ?? 1;

  for (const profileId of payload.profileIds ?? []) {
    if (payload.scanFollowers !== false) {
      const followers = await queryTimelinePages(page, X_ENDPOINTS.followers, {
        userId: profileId,
        count: payload.membersPerAccount ?? 20,
        includePromotedContent: false
      }, maxPages);
      const accounts = extractUsers(followers);
      persistAccounts(db, csvRows, jobId, payload.accountUid, 'followers', accounts);
      accountCount += accounts.length;
      await waitFromRange(page, payload.schedule_time_between_actions ?? config.waitRanges.wait_time_between_actions);
    }

    if (payload.scanFollowing) {
      const following = await queryTimelinePages(page, X_ENDPOINTS.following, {
        userId: profileId,
        count: payload.membersPerAccount ?? 20,
        includePromotedContent: false
      }, maxPages);
      const accounts = extractUsers(following);
      persistAccounts(db, csvRows, jobId, payload.accountUid, 'following', accounts);
      accountCount += accounts.length;
      await waitFromRange(page, payload.schedule_time_between_actions ?? config.waitRanges.wait_time_between_actions);
    }
  }

  for (const postId of payload.postIds ?? []) {
    if (!payload.scanRetweeters) continue;
    const retweeters = await queryTimelinePages(page, X_ENDPOINTS.retweeters, {
      tweetId: postId,
      count: payload.membersPerAccount ?? 20,
      includePromotedContent: false
    }, maxPages);
    const accounts = extractUsers(retweeters);
    persistAccounts(db, csvRows, jobId, payload.accountUid, 'retweeters', accounts);
    accountCount += accounts.length;
  }

  for (const keyword of payload.keywords ?? []) {
    const timeline = await queryTimelinePages(page, X_ENDPOINTS.searchTimeline, {
      rawQuery: keyword,
      count: payload.postsPerAccount ?? 20,
      querySource: 'typed_query',
      product: payload.searchProduct ?? 'Latest'
    }, maxPages);
    const posts = extractTweets(timeline);
    persistPosts(db, csvRows, jobId, payload.accountUid, 'keyword', posts, { keyword });
    postCount += posts.length;
    await waitFromRange(page, payload.schedule_time_between_actions ?? config.waitRanges.wait_time_between_actions);
  }

  for (const hashtag of payload.hashtags ?? []) {
    const timeline = await queryTimelinePages(page, X_ENDPOINTS.searchTimeline, {
      rawQuery: `#${hashtag}`,
      count: payload.postsPerAccount ?? 20,
      querySource: 'typed_query',
      product: payload.searchProduct ?? 'Latest'
    }, maxPages);
    const posts = extractTweets(timeline);
    for (const record of posts) {
      db.insertScanHashtag(jobId, payload.accountUid, hashtag, record);
      csvRows.push({ type: 'hashtag', hashtag, ...record });
    }
    postCount += posts.length;
  }

  if (payload.scanHomeTimeline) {
    const home = await queryTimelinePages(page, X_ENDPOINTS.homeTimeline, { count: payload.postsPerAccount ?? 20 }, maxPages);
    const posts = extractTweets(home);
    persistPosts(db, csvRows, jobId, payload.accountUid, 'home', posts);
    postCount += posts.length;
  }

  for (const communityId of payload.communityIds ?? []) {
    const communityPosts = await queryTimelinePages(page, X_ENDPOINTS.communitiesTimeline, {
      communityId,
      count: payload.postsPerAccount ?? 20,
      displayLocation: 'Community',
      rankingMode: payload.communityScanType ?? 'Recency',
      withCommunity: true,
      includePromotedContent: false
    }, maxPages);
    const posts = extractTweets(communityPosts);
    persistPosts(db, csvRows, jobId, payload.accountUid, 'community', posts, { communityId });
    postCount += posts.length;

    if (payload.scanCommunityMembers) {
      const members = await queryTimelinePages(page, X_ENDPOINTS.membersSlice, {
        communityId,
        count: payload.membersPerAccount ?? 20,
        includePromotedContent: false
      }, maxPages);
      const accounts = extractUsers(members);
      persistAccounts(db, csvRows, jobId, payload.accountUid, 'community_members', accounts, { communityId });
      accountCount += accounts.length;
    }
  }

  let csvPath: string | undefined;
  if (payload.exportCsvPath || csvRows.length) {
    csvPath = payload.exportCsvPath ?? resolveExportPath(config, `${jobId}.csv`);
    await exportCsv(csvPath, csvRows);
    logger.info('CSV exported', { csvPath, rows: csvRows.length });
  }

  return { accounts: accountCount, posts: postCount, csv: csvPath };
}

async function queryTimeline(page: Page, endpoint: string, variables: Record<string, unknown>): Promise<any> {
  return fetchWithAccountAuth<any>(page, endpoint, { variables, features: {} });
}

async function queryTimelinePages(page: Page, endpoint: string, variables: Record<string, unknown>, maxPages: number): Promise<any[]> {
  const responses: any[] = [];
  let cursor: string | null = null;
  for (let pageIndex = 0; pageIndex < Math.max(1, maxPages); pageIndex += 1) {
    const response = await queryTimeline(page, endpoint, buildPagedVariables(endpoint, variables, cursor));
    responses.push(response);
    const nextCursor = extractNextCursor(response, endpoint);
    if (!nextCursor || nextCursor === cursor) {
      break;
    }
    cursor = nextCursor;
  }
  return responses;
}

function buildPagedVariables(endpoint: string, variables: Record<string, unknown>, cursor: string | null): Record<string, unknown> {
  if (!cursor) return variables;
  if (endpoint === X_ENDPOINTS.homeTimeline) {
    return { ...variables, cursor, requestContext: 'launch' };
  }
  if (endpoint === X_ENDPOINTS.communitiesTimeline || endpoint === X_ENDPOINTS.membersSlice) {
    return { ...variables, cursor, includePromotedContent: false };
  }
  if (endpoint === X_ENDPOINTS.searchTimeline) {
    return { ...variables, cursor, querySource: variables.querySource ?? 'typed_query' };
  }
  return { ...variables, cursor };
}

function persistAccounts(
  db: AppDatabase,
  csvRows: ScanRecord[],
  jobId: string,
  accountUid: string,
  source: string,
  records: ScanRecord[],
  extra: ScanRecord = {}
): void {
  for (const record of records) {
    db.insertScanAccount(jobId, accountUid, { source, ...extra, ...record });
    csvRows.push({ type: 'account', source, ...extra, ...record });
  }
}

function persistPosts(
  db: AppDatabase,
  csvRows: ScanRecord[],
  jobId: string,
  accountUid: string,
  source: string,
  records: ScanRecord[],
  extra: ScanRecord = {}
): void {
  for (const record of records) {
    db.insertScanPost(jobId, accountUid, { source, ...extra, ...record });
    csvRows.push({ type: 'post', source, ...extra, ...record });
  }
}

function extractUsers(body: any): ScanRecord[] {
  const users = new Map<string, ScanRecord>();
  walk(body, (value, root) => {
    const result = value?.result?.legacy;
    const restId = value?.result?.rest_id;
    if (result && restId) {
      users.set(restId, {
        profileId: restId,
        username: result.screen_name,
        name: result.name,
        followersCount: result.followers_count,
        friendsCount: result.friends_count,
        description: result.description,
        bannerUrl: value?.result?.custom_banner_media?.media_info?.original_img_url ?? result.profile_banner_url,
        nextCursor: extractNextCursor(root)
      });
    }
  });
  return [...users.values()];
}

function extractTweets(body: any): ScanRecord[] {
  const tweets = new Map<string, ScanRecord>();
  walk(body, (value, root) => {
    const legacy = value?.legacy;
    const core = value?.core?.user_results?.result?.legacy;
    const tweetId = value?.rest_id;
    if (legacy && tweetId && legacy.full_text) {
      tweets.set(tweetId, {
        tweetId,
        url: `https://x.com/${core?.screen_name ?? legacy.screen_name ?? 'i'}/status/${tweetId}`,
        content: legacy.full_text,
        favoriteCount: legacy.favorite_count,
        replyCount: legacy.reply_count,
        retweetCount: legacy.retweet_count,
        authorScreenName: core?.screen_name ?? legacy.screen_name,
        nextCursor: extractNextCursor(root)
      });
    }
  });
  return [...tweets.values()];
}

function extractNextCursor(body: any, endpoint?: string): string | null {
  let cursor: string | null = null;
  walk(body, (value) => {
    if (cursor) return;
    if (typeof value?.cursorType === 'string' && typeof value?.value === 'string') {
      if (endpoint === X_ENDPOINTS.searchTimeline && value.cursorType !== 'Bottom') return;
      cursor = value.value;
    }
    if (!cursor && typeof value?.content?.value === 'string' && value?.entryType === 'TimelineTimelineCursor') {
      cursor = value.content.value;
    }
  });
  return cursor;
}

function walk(value: unknown, visit: (node: any, root: any) => void, root: any = value): void {
  if (!value || typeof value !== 'object') return;
  visit(value, root);
  if (Array.isArray(value)) {
    for (const item of value) walk(item, visit, root);
    return;
  }
  for (const child of Object.values(value as Record<string, unknown>)) {
    walk(child, visit, root);
  }
}

async function exportCsv(filePath: string, rows: ScanRecord[]): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const stream = fs.createWriteStream(filePath);
    const csv = format({ headers: true });
    csv.pipe(stream).on('finish', () => resolve()).on('error', reject);
    rows.forEach((row) => csv.write(row));
    csv.end();
  });
}
