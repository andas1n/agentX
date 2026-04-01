import type { Page } from 'playwright';
import type { Logger } from 'winston';
import type { AppConfig } from '../config';
import { X_ENDPOINTS } from '../constants';
import type { InteractionJobPayload } from '../types/jobs';
import { AiContentService } from '../ai/content';
import { fetchWithAccountAuth, waitFromRange } from './common';
import { likeTweet, replyToTweet } from './seeding';
import { runDmModule } from './dm';
import { fetchCommunityTimeline, fetchFollowers, fetchFollowing, fetchHomeTimeline, fetchRetweeters, searchTweets, type TimelineTweet } from './timeline';

export async function runInteractionModule(
  config: AppConfig,
  logger: Logger,
  page: Page,
  payload: InteractionJobPayload,
  ai: AiContentService
): Promise<{ actions: number; targets: number }> {
  let actions = 0;
  const candidateTweets = await collectCandidateTweets(page, payload);
  const limit = payload.perSourceLimit ?? candidateTweets.length;

  for (const tweet of candidateTweets.slice(0, limit)) {
    if (payload.reactPost || payload.likePost) {
      await likeTweet(page, tweet.tweetId);
      actions += 1;
    }
    if (payload.followUid || payload.followPostCreator) {
      const followUserId = tweet.userId;
      if (followUserId && shouldFollowAuthor(payload)) {
        await followUser(page, followUserId);
        actions += 1;
      }
    }
    if (payload.followPostReposter) {
      for (const retweeter of await fetchRetweeters(page, tweet.tweetId, 5)) {
        await followUser(page, retweeter.userId);
        actions += 1;
      }
    }
    if (payload.savePost) {
      await bookmarkTweet(page, tweet.tweetId);
      actions += 1;
    }
    if (payload.sharePost) {
      await retweetTweet(page, tweet.tweetId);
      actions += 1;
    }
    if (payload.commentPost) {
      const comment = payload.comments?.[Math.floor(Math.random() * payload.comments.length)] ?? await ai.generateComment(tweet.content ?? '');
      await replyToTweet(page, tweet.tweetId, comment);
      actions += 1;
    }
    if (payload.sendMessage && tweet.userId) {
      await runDmModule(config, logger, page, {
        module: 'dm',
        accountUid: payload.accountUid,
        messages: [payload.comments?.[0] ?? 'Hi'],
        profileIds: [tweet.userId]
      });
      actions += 1;
    }
    logger.info('Interaction completed', { tweetId: tweet.tweetId, userId: tweet.userId });
    await waitFromRange(page, payload.schedule_time_between_actions ?? config.waitRanges.wait_time_between_actions);
  }
  return { actions, targets: candidateTweets.length };
}

async function collectCandidateTweets(page: Page, payload: InteractionJobPayload): Promise<TimelineTweet[]> {
  const results: TimelineTweet[] = [];

  for (const query of payload.searchQueries ?? []) {
    results.push(...await searchTweets(page, query, 20, 'Latest'));
  }

  if (payload.source === 'home') {
    results.push(...await fetchHomeTimeline(page, payload.perSourceLimit ?? 20));
  }

  for (const communityId of payload.communityIds ?? []) {
    results.push(...await fetchCommunityTimeline(page, communityId, payload.perSourceLimit ?? 20));
  }

  if (payload.source === 'followers') {
    for (const sourceProfileId of payload.sourceProfileIds ?? payload.targetProfileIds ?? []) {
      for (const user of await fetchFollowers(page, sourceProfileId, payload.perSourceLimit ?? 20)) {
        results.push(...await searchTweets(page, `from:${user.screenName ?? user.userId}`, 3, 'Latest'));
      }
    }
  }

  if (payload.source === 'following') {
    for (const sourceProfileId of payload.sourceProfileIds ?? payload.targetProfileIds ?? []) {
      for (const user of await fetchFollowing(page, sourceProfileId, payload.perSourceLimit ?? 20)) {
        results.push(...await searchTweets(page, `from:${user.screenName ?? user.userId}`, 3, 'Latest'));
      }
    }
  }

  for (const targetProfileId of payload.targetProfileIds ?? []) {
    results.push(...await searchTweets(page, `from:${targetProfileId}`, 5, 'Latest'));
  }

  const unique = new Map<string, TimelineTweet>();
  for (const tweet of results) unique.set(tweet.tweetId, tweet);
  return [...unique.values()];
}

function shouldFollowAuthor(payload: InteractionJobPayload): boolean {
  if (payload.followAuthorRandomly) {
    return Math.random() >= 0.5;
  }
  return true;
}

async function followUser(page: Page, userId: string): Promise<void> {
  const response = await fetchWithAccountAuth<any>(page, `${X_ENDPOINTS.follow}?user_id=${userId}&follow=true`, {}, 'POST');
  if (response?.errors?.[0]?.message) {
    throw new Error(response.errors[0].message);
  }
}

async function bookmarkTweet(page: Page, tweetId: string): Promise<void> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.createBookmark, {
    variables: { tweet_id: tweetId },
    queryId: 'aoDbu3RHznuiSkQ9aNM67Q'
  });
  if (response?.errors?.[0]?.message) {
    throw new Error(response.errors[0].message);
  }
}

async function retweetTweet(page: Page, tweetId: string): Promise<void> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.createRetweet, {
    variables: { tweet_id: tweetId, dark_request: false },
    features: {}
  });
  if (response?.errors?.[0]?.message) {
    throw new Error(response.errors[0].message);
  }
}
