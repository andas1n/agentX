import type { Page } from 'playwright';
import { X_ENDPOINTS } from '../constants';
import { fetchWithAccountAuth } from './common';

export interface TimelineTweet {
  tweetId: string;
  userId?: string;
  content?: string;
  screenName?: string;
}

export interface TimelineUser {
  userId: string;
  screenName?: string;
  name?: string;
}

export async function searchTweets(page: Page, query: string, count = 20, product: 'Latest' | 'Media' | 'People' = 'Latest'): Promise<TimelineTweet[]> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.searchTimeline, {
    variables: {
      rawQuery: query,
      count,
      querySource: 'typed_query',
      product
    },
    features: {}
  });
  return extractTweets(response);
}

export async function fetchFollowers(page: Page, userId: string, count = 20): Promise<TimelineUser[]> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.followers, {
    variables: { userId, count, includePromotedContent: false },
    features: {}
  });
  return extractUsers(response);
}

export async function fetchFollowing(page: Page, userId: string, count = 20): Promise<TimelineUser[]> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.following, {
    variables: { userId, count, includePromotedContent: false },
    features: {}
  });
  return extractUsers(response);
}

export async function fetchRetweeters(page: Page, tweetId: string, count = 20): Promise<TimelineUser[]> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.retweeters, {
    variables: { tweetId, count, includePromotedContent: false },
    features: {}
  });
  return extractUsers(response);
}

export async function fetchHomeTimeline(page: Page, count = 20): Promise<TimelineTweet[]> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.homeTimeline, {
    variables: { count },
    features: {}
  });
  return extractTweets(response);
}

export async function fetchCommunityTimeline(page: Page, communityId: string, count = 20, rankingMode: 'Recency' | 'Relevance' = 'Recency'): Promise<TimelineTweet[]> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.communitiesTimeline, {
    variables: {
      communityId,
      count,
      displayLocation: 'Community',
      rankingMode,
      withCommunity: true,
      includePromotedContent: false
    },
    features: {}
  });
  return extractTweets(response);
}

export function extractTweets(body: any): TimelineTweet[] {
  const tweets = new Map<string, TimelineTweet>();
  walk(body, (value) => {
    const legacy = value?.legacy;
    const tweetId = value?.rest_id;
    const userResult = value?.core?.user_results?.result;
    if (legacy && tweetId && legacy.full_text) {
      tweets.set(tweetId, {
        tweetId,
        userId: userResult?.rest_id,
        content: legacy.full_text,
        screenName: userResult?.legacy?.screen_name ?? legacy.screen_name
      });
    }
  });
  return [...tweets.values()];
}

export function extractUsers(body: any): TimelineUser[] {
  const users = new Map<string, TimelineUser>();
  walk(body, (value) => {
    const result = value?.result;
    if (result?.rest_id && result?.legacy) {
      users.set(result.rest_id, {
        userId: result.rest_id,
        screenName: result.legacy.screen_name,
        name: result.legacy.name
      });
    }
  });
  return [...users.values()];
}

function walk(value: unknown, visit: (node: any) => void): void {
  if (!value || typeof value !== 'object') return;
  visit(value);
  if (Array.isArray(value)) {
    for (const item of value) walk(item, visit);
    return;
  }
  for (const child of Object.values(value as Record<string, unknown>)) {
    walk(child, visit);
  }
}
