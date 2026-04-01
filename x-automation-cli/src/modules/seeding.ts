import type { Page } from 'playwright';
import type { Logger } from 'winston';
import type { AppConfig } from '../config';
import { X_ENDPOINTS } from '../constants';
import type { SeedingJobPayload } from '../types/jobs';
import { AiContentService } from '../ai/content';
import { buildTweetUrl, fetchWithAccountAuth, waitFromRange } from './common';

export async function runSeedingModule(
  config: AppConfig,
  logger: Logger,
  page: Page,
  payload: SeedingJobPayload,
  ai: AiContentService,
  accountScreenName?: string
): Promise<{ created: string[] }> {
  const created: string[] = [];
  const targetPosts = payload.posts?.slice() ?? [];
  if (payload.suggestions?.length) {
    for (const suggestion of payload.suggestions) {
      const content = await ai.generateFromSuggestion(suggestion);
      targetPosts.push({ content });
    }
  }

  for (const post of targetPosts) {
    const body = {
      variables: {
        tweet_text: post.content,
        dark_request: false,
        media: { media_entities: [], possibly_sensitive: false },
        semantic_annotation_ids: [],
        reply: post.replyToTweetId ? { in_reply_to_tweet_id: post.replyToTweetId, exclude_reply_user_ids: [] } : undefined,
        attachment_url: post.quoteTweetId ? `https://x.com/i/status/${post.quoteTweetId}` : undefined,
        community: post.communityId ? { community_id: post.communityId } : undefined
      },
      features: {}
    };

    const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.createTweet, body);
    const tweetId = response?.data?.create_tweet?.tweet_results?.result?.rest_id;
    if (!tweetId) {
      throw new Error(response?.errors?.[0]?.message ?? 'CreateTweet failed');
    }

    created.push(tweetId);
    logger.info('Seeded post', { tweetId });

    if (payload.likeAfterPost) {
      await likeTweet(page, tweetId);
    }
    if (payload.commentAfterPost && payload.commentContent?.length) {
      const comment = payload.commentContent[Math.floor(Math.random() * payload.commentContent.length)];
      await replyToTweet(page, tweetId, comment);
    }
    await waitFromRange(page, config.waitRanges.wait_time_between_actions);
  }

  for (const seedTweetId of payload.seedTweetIds ?? []) {
    const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.createRetweet, {
      variables: { tweet_id: seedTweetId, dark_request: false },
      features: {}
    });
    const retweetId = response?.data?.create_retweet?.retweet_results?.result?.rest_id;
    if (!retweetId) {
      throw new Error(response?.errors?.[0]?.message ?? 'CreateRetweet failed');
    }
    created.push(retweetId);
    logger.info('Retweeted post', { seedTweetId, retweetId });
    await waitFromRange(page, config.waitRanges.wait_time_between_actions);
  }

  return { created: created.map((tweetId) => buildTweetUrl(accountScreenName, tweetId)) };
}

export async function likeTweet(page: Page, tweetId: string): Promise<void> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.favoriteTweet, {
    variables: { tweet_id: tweetId },
    queryId: 'lI07N6Otwv1PhnEgXILM7A'
  });
  if (response?.errors?.[0]?.message) {
    throw new Error(response.errors[0].message);
  }
}

export async function replyToTweet(page: Page, tweetId: string, content: string): Promise<void> {
  const response = await fetchWithAccountAuth<any>(page, X_ENDPOINTS.createTweet, {
    variables: {
      tweet_text: content,
      dark_request: false,
      media: { media_entities: [], possibly_sensitive: false },
      semantic_annotation_ids: [],
      reply: { in_reply_to_tweet_id: tweetId, exclude_reply_user_ids: [] }
    },
    features: {}
  });
  if (response?.errors?.[0]?.message) {
    throw new Error(response.errors[0].message);
  }
}
