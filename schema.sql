-- Users table
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL, -- 'twitch' or 'youtube'
  provider_id TEXT NOT NULL,
  display_name TEXT NOT NULL,
  profile_icon TEXT,
  membership_tier TEXT, -- 'prime', 't1', 't2', 't3', 'youtube_member', null
  membership_expires_at INTEGER, -- Unix timestamp
  karma INTEGER DEFAULT 0,
  accepted_posts INTEGER DEFAULT 0,
  rejected_posts INTEGER DEFAULT 0,
  total_posts INTEGER DEFAULT 0,
  is_admin INTEGER DEFAULT 0, -- 1 if ThePrimeagen or moderator
  is_vip INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (unixepoch()),
  updated_at INTEGER DEFAULT (unixepoch()),
  UNIQUE(provider, provider_id)
);

-- Content/Posts table
CREATE TABLE IF NOT EXISTS content (
  id TEXT PRIMARY KEY,
  content_type TEXT NOT NULL, -- 'twitter' or 'youtube'
  content_id TEXT NOT NULL, -- Twitter tweet ID or YouTube video ID
  title TEXT NOT NULL,
  author_id TEXT NOT NULL,
  likes INTEGER DEFAULT 0,
  dislikes INTEGER DEFAULT 0,
  comment_count INTEGER DEFAULT 0,
  status TEXT DEFAULT 'none', -- 'none', 'accepted', 'rejected'
  created_at INTEGER DEFAULT (unixepoch()),
  updated_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (author_id) REFERENCES users(id)
);

-- Comments table
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  content_id TEXT NOT NULL,
  author_id TEXT NOT NULL,
  text TEXT NOT NULL,
  likes INTEGER DEFAULT 0,
  dislikes INTEGER DEFAULT 0,
  created_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (content_id) REFERENCES content(id),
  FOREIGN KEY (author_id) REFERENCES users(id)
);

-- Votes table (for both content and comments)
CREATE TABLE IF NOT EXISTS votes (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  target_type TEXT NOT NULL, -- 'content' or 'comment'
  target_id TEXT NOT NULL,
  vote_value INTEGER NOT NULL, -- positive for likes, negative for dislikes (includes weight)
  created_at INTEGER DEFAULT (unixepoch()),
  UNIQUE(user_id, target_type, target_id),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Sessions table for auth
CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  created_at INTEGER DEFAULT (unixepoch()),
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Indexes for performance
CREATE INDEX IF NOT EXISTS idx_content_status ON content(status);
CREATE INDEX IF NOT EXISTS idx_content_created_at ON content(created_at);
CREATE INDEX IF NOT EXISTS idx_content_score ON content(likes - dislikes);
CREATE INDEX IF NOT EXISTS idx_comments_content_id ON comments(content_id);
CREATE INDEX IF NOT EXISTS idx_votes_user_target ON votes(user_id, target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_users_karma ON users(karma);
