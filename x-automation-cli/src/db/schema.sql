CREATE TABLE IF NOT EXISTS account (
  uid TEXT PRIMARY KEY,
  password TEXT,
  twoFa TEXT,
  cookie TEXT,
  token TEXT,
  email TEXT,
  proxy TEXT,
  user_agent TEXT,
  categoryId INTEGER,
  profileAssign TEXT,
  profileId TEXT,
  status TEXT,
  uuid TEXT
);

CREATE TABLE IF NOT EXISTS post (
  id TEXT PRIMARY KEY,
  url TEXT,
  content TEXT,
  media TEXT,
  accountUid TEXT
);

CREATE TABLE IF NOT EXISTS category (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS chrome_profile (
  id TEXT PRIMARY KEY,
  os TEXT,
  browser TEXT,
  language TEXT,
  network TEXT,
  config TEXT,
  command TEXT,
  version TEXT,
  profilePath TEXT,
  accountUid TEXT
);

CREATE TABLE IF NOT EXISTS interaction (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  accountUid TEXT,
  targetId TEXT,
  action TEXT,
  status TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS script_action (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  module TEXT,
  payload TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS history_post_action (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  accountUid TEXT,
  postId TEXT,
  action TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scanAccount (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jobId TEXT,
  accountUid TEXT,
  profileId TEXT,
  username TEXT,
  name TEXT,
  followersCount INTEGER,
  friendsCount INTEGER,
  description TEXT,
  rawJson TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scanPost (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jobId TEXT,
  accountUid TEXT,
  tweetId TEXT,
  url TEXT,
  content TEXT,
  favoriteCount INTEGER,
  replyCount INTEGER,
  retweetCount INTEGER,
  rawJson TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scanHashTag (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jobId TEXT,
  accountUid TEXT,
  hashtag TEXT,
  tweetId TEXT,
  url TEXT,
  content TEXT,
  rawJson TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS scanInteraction (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  jobId TEXT,
  accountUid TEXT,
  targetId TEXT,
  action TEXT,
  status TEXT,
  rawJson TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS accounts_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  accountUid TEXT,
  postId TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS job (
  id TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL DEFAULT 0,
  data TEXT NOT NULL,
  startAt TEXT NOT NULL,
  endAt TEXT,
  customResult TEXT
);

CREATE TABLE IF NOT EXISTS job_detail (
  id TEXT PRIMARY KEY,
  jobId TEXT NOT NULL,
  status TEXT NOT NULL CHECK(status IN ('QUEUE','running','done','error')),
  retried INTEGER NOT NULL DEFAULT 0,
  logRunning TEXT,
  logs TEXT
);

CREATE TABLE IF NOT EXISTS history_action (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  job_id TEXT,
  job_detail_id TEXT,
  action_name TEXT,
  status TEXT,
  success_count INTEGER DEFAULT 0,
  error_count INTEGER DEFAULT 0,
  content TEXT,
  timestamp TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS proxies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  host TEXT,
  port TEXT,
  username TEXT,
  password TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  threadId TEXT,
  status TEXT CHECK(status IN ('Active','Inactive')),
  proxyId INTEGER
);

CREATE TABLE IF NOT EXISTS ip_changes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  oldHost TEXT,
  newHost TEXT,
  changeTime TEXT,
  provider TEXT,
  isReused INTEGER,
  usageCount INTEGER
);

CREATE TABLE IF NOT EXISTS logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  provider TEXT,
  message TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS restarts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  threadId TEXT,
  reason TEXT,
  createdAt TEXT DEFAULT CURRENT_TIMESTAMP
);
