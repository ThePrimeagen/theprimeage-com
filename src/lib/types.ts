export type Provider = "twitch" | "youtube";
export type MembershipTier =
  | "prime"
  | "t1"
  | "t2"
  | "t3"
  | "youtube_member"
  | null;
export type ContentType = "twitter" | "youtube";
export type ContentStatus = "none" | "accepted" | "rejected";
export type VoteTargetType = "content" | "comment";

export interface User {
  id: string;
  provider: Provider;
  provider_id: string;
  display_name: string;
  profile_icon: string | null;
  membership_tier: MembershipTier;
  membership_expires_at: number | null;
  karma: number;
  accepted_posts: number;
  rejected_posts: number;
  total_posts: number;
  is_admin: number;
  is_vip: number;
  created_at: number;
  updated_at: number;
}

export interface Content {
  id: string;
  content_type: ContentType;
  content_id: string;
  title: string;
  author_id: string;
  likes: number;
  dislikes: number;
  comment_count: number;
  status: ContentStatus;
  created_at: number;
  updated_at: number;
}

export interface ContentWithAuthor extends Content {
  author_display_name: string;
  author_profile_icon: string | null;
}

export interface Comment {
  id: string;
  content_id: string;
  author_id: string;
  text: string;
  likes: number;
  dislikes: number;
  created_at: number;
}

export interface CommentWithAuthor extends Comment {
  author_display_name: string;
  author_profile_icon: string | null;
}

export interface Vote {
  id: string;
  user_id: string;
  target_type: VoteTargetType;
  target_id: string;
  vote_value: number;
  created_at: number;
}

export interface Session {
  id: string;
  user_id: string;
  expires_at: number;
  created_at: number;
}

export interface Env {
  DB: D1Database;
  TWITCH_CLIENT_ID: string;
  TWITCH_CLIENT_SECRET: string;
  YOUTUBE_CLIENT_ID: string;
  YOUTUBE_CLIENT_SECRET: string;
  SESSION_SECRET: string;
  THEPRIMEAGEN_TWITCH_ID: string;
  SITE_NAME: string;
}

// Vote weight calculation
export function getVoteWeight(tier: MembershipTier, karma: number): number {
  let tierWeight = 1;

  if (tier === "prime" || tier === "t1" || tier === "youtube_member") {
    tierWeight = 2;
  } else if (tier === "t2") {
    tierWeight = 4;
  } else if (tier === "t3") {
    tierWeight = 10;
  }

  let karmaBonus = 0;
  if (karma >= 10000) {
    karmaBonus = 10;
  } else if (karma >= 1000) {
    karmaBonus = 5;
  } else if (karma >= 500) {
    karmaBonus = 2;
  } else if (karma >= 100) {
    karmaBonus = 1;
  }

  return tierWeight + karmaBonus;
}

// Check if user can post
export function canUserPost(karma: number): boolean {
  return karma >= -100;
}

// Check if user is admin or moderator
export function isAdminOrMod(user: User | null): boolean {
  return user !== null && (user.is_admin === 1 || user.is_vip === 1);
}
