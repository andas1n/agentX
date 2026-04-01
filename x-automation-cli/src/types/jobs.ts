export type JobModule =
  | 'dm'
  | 'seeding'
  | 'interaction'
  | 'scan'
  | 'community'
  | 'change-info'
  | 'change-security';

export interface AccountRecord {
  uid: string;
  password?: string;
  twoFa?: string;
  cookie?: string;
  token?: string;
  email?: string;
  proxy?: string;
  userAgent?: string;
  categoryId?: number;
  profileAssign?: string;
  profileId?: string;
  screenName?: string;
  status?: string;
  uuid?: string;
}

export interface BaseJobPayload {
  accountUid: string;
  module: JobModule;
  schedule_time_after_finish?: number;
  schedule_time_between_actions?: [number, number];
}

export interface DmJobPayload extends BaseJobPayload {
  module: 'dm';
  messages: string[];
  profileIds: string[];
  allowDuplicates?: boolean;
  deleteAfterSend?: boolean;
}

export interface SeedingJobPayload extends BaseJobPayload {
  module: 'seeding';
  suggestions?: string[];
  posts?: Array<{ content: string; quoteTweetId?: string; replyToTweetId?: string; communityId?: string }>;
  seedTweetIds?: string[];
  seedingQuantity?: number;
  deleteAfterSeeding?: boolean;
  commentAfterPost?: boolean;
  likeAfterPost?: boolean;
  commentContent?: string[];
}

export interface InteractionJobPayload extends BaseJobPayload {
  module: 'interaction';
  targetProfileIds?: string[];
  searchQueries?: string[];
  postIds?: string[];
  source?: 'search' | 'followers' | 'following' | 'home' | 'community' | 'post-authors';
  sourceProfileIds?: string[];
  communityIds?: string[];
  perSourceLimit?: number;
  commentPost?: boolean;
  likePost?: boolean;
  followUid?: boolean;
  reactPost?: boolean;
  savePost?: boolean;
  sendMessage?: boolean;
  sharePost?: boolean;
  followPostCreator?: boolean;
  followPostReposter?: boolean;
  followAuthorRandomly?: boolean;
  comments?: string[];
}

export interface ScanJobPayload extends BaseJobPayload {
  module: 'scan';
  keywords?: string[];
  profileIds?: string[];
  hashtags?: string[];
  postIds?: string[];
  scanFollowers?: boolean;
  scanFollowing?: boolean;
  scanRetweeters?: boolean;
  scanHomeTimeline?: boolean;
  communityIds?: string[];
  communityScanType?: 'Recency' | 'Relevance';
  scanCommunityMembers?: boolean;
  searchProduct?: 'Latest' | 'Media' | 'People';
  maxPages?: number;
  membersPerAccount?: number;
  postsPerAccount?: number;
  exportCsvPath?: string;
}

export interface CommunityJobPayload extends BaseJobPayload {
  module: 'community';
  joinCommunityIds?: string[];
  joinKeywords?: string[];
  postsPerCommunity?: number;
  listPostCommunity?: string[];
  communitiesPerKeyword?: number;
  communitiesPerAccount?: number;
  communityMembers?: number;
  communityScanType?: 'Recency' | 'Relevance';
  repostToCommunity?: boolean;
}

export interface ChangeInfoJobPayload extends BaseJobPayload {
  module: 'change-info';
  name?: string;
  bio?: string;
  location?: string;
  website?: string;
  avatarPath?: string;
  coverPath?: string;
  birthday?: { month: string; day: string; year: string; visibilityYear?: string; visibilityDayMonth?: string };
  language?: string;
  deleteAfterChange?: boolean;
}

export interface ChangeSecurityJobPayload extends BaseJobPayload {
  module: 'change-security';
  username?: string;
  email?: string;
  password?: string;
  currentPassword?: string;
  logoutAllSessions?: boolean;
}

export type JobPayload =
  | DmJobPayload
  | SeedingJobPayload
  | InteractionJobPayload
  | ScanJobPayload
  | CommunityJobPayload
  | ChangeInfoJobPayload
  | ChangeSecurityJobPayload;

export interface JobRow {
  id: string;
  attempts: number;
  data: string;
  startAt: string;
  endAt: string | null;
  customResult: string | null;
}

export interface JobDetailRow {
  id: string;
  jobId: string;
  status: 'QUEUE' | 'running' | 'done' | 'error';
  retried: number;
  logRunning: string | null;
  logs: string | null;
}
