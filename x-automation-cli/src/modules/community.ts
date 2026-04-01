import type { Page } from 'playwright';
import type { Logger } from 'winston';
import type { AppConfig } from '../config';
import { X_URLS } from '../constants';
import type { CommunityJobPayload } from '../types/jobs';
import { waitFromRange } from './common';
import { runSeedingModule } from './seeding';
import { AiContentService } from '../ai/content';
import { fetchCommunityTimeline } from './timeline';

export async function runCommunityModule(
  config: AppConfig,
  logger: Logger,
  page: Page,
  payload: CommunityJobPayload,
  ai: AiContentService
): Promise<{ joined: number; posted: number; scanned: number }> {
  let joined = 0;
  let posted = 0;
  let scanned = 0;

  const communityIds = new Set<string>(payload.joinCommunityIds ?? []);
  for (const keyword of payload.joinKeywords ?? []) {
    for (const communityId of await discoverCommunitiesByKeyword(page, keyword, payload.communitiesPerKeyword ?? 3)) {
      communityIds.add(communityId);
    }
  }

  const finalCommunityIds = [...communityIds].slice(0, payload.communitiesPerAccount ?? communityIds.size ?? 0);
  for (const communityId of finalCommunityIds) {
    await page.goto(`${X_URLS.communityBase}${communityId}`, { waitUntil: 'domcontentloaded' });
    const joinButton = page.getByRole('button', { name: /join/i }).first();
    if (await joinButton.count()) {
      await joinButton.click();
      joined += 1;
      logger.info('Joined community', { communityId });
      await waitFromRange(page, payload.schedule_time_between_actions ?? config.waitRanges.wait_time_between_actions);
    }

    const communityPosts = await fetchCommunityTimeline(page, communityId, payload.communityMembers ?? payload.postsPerCommunity ?? 5, payload.communityScanType ?? 'Recency');
    scanned += communityPosts.length;

    const suggestions = payload.listPostCommunity?.length ? payload.listPostCommunity : ['Describe the feeling of happiness.'];
    const posts = [];
    const limit = payload.postsPerCommunity ?? 1;
    for (let index = 0; index < limit; index += 1) {
      const seedSource = suggestions[index % suggestions.length];
      const content = await ai.generateFromSuggestion(seedSource);
      posts.push({ content, communityId, quoteTweetId: payload.repostToCommunity ? communityPosts[index % Math.max(communityPosts.length, 1)]?.tweetId : undefined });
    }
    const result = await runSeedingModule(config, logger, page, {
      module: 'seeding',
      accountUid: payload.accountUid,
      posts
    }, ai);
    posted += result.created.length;
  }

  return { joined, posted, scanned };
}

async function discoverCommunitiesByKeyword(page: Page, keyword: string, limit: number): Promise<string[]> {
  await page.goto(`${X_URLS.communitySearch}${encodeURIComponent(keyword)}`, { waitUntil: 'domcontentloaded' });
  const links = await page.locator('a[href*="/i/communities/"]').evaluateAll((els) =>
    els.map((el) => (el as HTMLAnchorElement).href).filter(Boolean)
  );
  const ids = new Set<string>();
  for (const href of links) {
    const match = href.match(/\/i\/communities\/(\d+)/);
    if (match?.[1]) ids.add(match[1]);
  }
  return [...ids].slice(0, limit);
}
