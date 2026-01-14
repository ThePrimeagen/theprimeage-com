import type { Context } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import type { Env, User, MembershipTier } from "./types";
import {
  getUserById,
  getUserByProvider,
  createUser,
  updateUser,
  createSession,
  getSession,
  deleteSession,
} from "./db";
import { createSignedToken, verifySignedToken } from "./crypto";

const SESSION_COOKIE = "session_id";
const OAUTH_STATE_COOKIE = "oauth_state";

export async function getCurrentUser(
  c: Context<{ Bindings: Env }>
): Promise<User | null> {
  const signedToken = getCookie(c, SESSION_COOKIE);
  if (!signedToken) {
    return null;
  }

  // Verify the signed token
  const verification = await verifySignedToken(
    signedToken,
    c.env.SESSION_SECRET
  );
  if (!verification.valid || !verification.token) {
    // Invalid signature - clear the cookie
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return null;
  }

  const session = await getSession(c.env.DB, verification.token);
  if (!session) {
    // Session not found or expired - clear the cookie
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return null;
  }

  return getUserById(c.env.DB, session.user_id);
}

export async function setSession(
  c: Context<{ Bindings: Env }>,
  userId: string
): Promise<void> {
  // Create signed token
  const signedToken = await createSignedToken(c.env.SESSION_SECRET);

  // Extract the raw token (before signature) to store in DB
  const [rawToken] = signedToken.split(".");

  if (!rawToken) {
    throw new Error("Failed to create session token");
  }

  // Create session in database with raw token
  await createSession(c.env.DB, userId, rawToken);

  // Set the signed token in cookie
  setCookie(c, SESSION_COOKIE, signedToken, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30, // 30 days
  });
}

export async function clearSession(
  c: Context<{ Bindings: Env }>
): Promise<void> {
  const signedToken = getCookie(c, SESSION_COOKIE);
  if (signedToken) {
    // Verify and extract the raw token
    const verification = await verifySignedToken(
      signedToken,
      c.env.SESSION_SECRET
    );
    if (verification.valid && verification.token) {
      await deleteSession(c.env.DB, verification.token);
    }
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
  }
}

export function setOAuthState(
  c: Context<{ Bindings: Env }>,
  state: string
): void {
  setCookie(c, OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    secure: true,
    sameSite: "Lax",
    path: "/",
    maxAge: 600, // 10 minutes
  });
}

export function getOAuthState(
  c: Context<{ Bindings: Env }>
): string | undefined {
  return getCookie(c, OAUTH_STATE_COOKIE);
}

export function clearOAuthState(c: Context<{ Bindings: Env }>): void {
  deleteCookie(c, OAUTH_STATE_COOKIE, { path: "/" });
}

// Twitch OAuth
export function getTwitchAuthUrl(
  clientId: string,
  redirectUri: string,
  state: string
): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "user:read:email user:read:subscriptions",
    state,
  });
  return `https://id.twitch.tv/oauth2/authorize?${params}`;
}

export async function exchangeTwitchCode(
  clientId: string,
  clientSecret: string,
  code: string,
  redirectUri: string
): Promise<{
  access_token: string;
  refresh_token: string;
  expires_in: number;
} | null> {
  const response = await fetch("https://id.twitch.tv/oauth2/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  });

  if (!response.ok) {
    return null;
  }
  return response.json() as Promise<{
    access_token: string;
    refresh_token: string;
    expires_in: number;
  }>;
}

export async function getTwitchUser(
  accessToken: string,
  clientId: string
): Promise<{
  id: string;
  login: string;
  display_name: string;
  profile_image_url: string;
} | null> {
  const response = await fetch("https://api.twitch.tv/helix/users", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Client-Id": clientId,
    },
  });

  if (!response.ok) {
    return null;
  }
  const data = (await response.json()) as {
    data: Array<{
      id: string;
      login: string;
      display_name: string;
      profile_image_url: string;
    }>;
  };
  return data.data[0] ?? null;
}

export async function getTwitchSubscription(
  accessToken: string,
  clientId: string,
  broadcasterId: string,
  userId: string
): Promise<MembershipTier> {
  const response = await fetch(
    `https://api.twitch.tv/helix/subscriptions/user?broadcaster_id=${broadcasterId}&user_id=${userId}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Client-Id": clientId,
      },
    }
  );

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as {
    data: Array<{ tier: string; is_gift: boolean }>;
  };
  if (!data.data || data.data.length === 0) {
    return null;
  }

  const sub = data.data[0];
  if (!sub) {
    return null;
  }

  switch (sub.tier) {
    case "1000":
      return sub.is_gift ? "t1" : "prime"; // Can't distinguish prime from gifted tier 1 easily
    case "2000":
      return "t2";
    case "3000":
      return "t3";
    default:
      return "t1";
  }
}

// YouTube OAuth
export function getYouTubeAuthUrl(
  clientId: string,
  redirectUri: string,
  state: string
): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope:
      "https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/userinfo.profile",
    state,
    access_type: "offline",
    prompt: "consent",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export async function exchangeYouTubeCode(
  clientId: string,
  clientSecret: string,
  code: string,
  redirectUri: string
): Promise<{
  access_token: string;
  refresh_token?: string;
  expires_in: number;
} | null> {
  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  });

  if (!response.ok) {
    return null;
  }
  return response.json() as Promise<{
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  }>;
}

export async function getYouTubeUser(accessToken: string): Promise<{
  id: string;
  name: string;
  picture: string;
} | null> {
  const response = await fetch(
    "https://www.googleapis.com/oauth2/v2/userinfo",
    {
      headers: { Authorization: `Bearer ${accessToken}` },
    }
  );

  if (!response.ok) {
    return null;
  }
  return response.json() as Promise<{
    id: string;
    name: string;
    picture: string;
  }>;
}

export async function getYouTubeMembership(
  accessToken: string,
  _channelId: string
): Promise<MembershipTier> {
  // This would need YouTube API to check membership status
  // For now, return null - in production, you'd use the YouTube Data API
  // to check if user is a member of the channel
  try {
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/members?part=snippet&mode=all_current`,
      {
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );

    if (!response.ok) {
      return null;
    }
    const data = (await response.json()) as { items: Array<unknown> };
    if (data.items && data.items.length > 0) {
      return "youtube_member";
    }
  } catch {
    // Membership API requires special access
  }

  return null;
}

// Handle OAuth callback and create/update user
export async function handleTwitchCallback(
  c: Context<{ Bindings: Env }>,
  code: string,
  redirectUri: string
): Promise<User | null> {
  const tokens = await exchangeTwitchCode(
    c.env.TWITCH_CLIENT_ID,
    c.env.TWITCH_CLIENT_SECRET,
    code,
    redirectUri
  );

  if (!tokens) {
    return null;
  }

  const twitchUser = await getTwitchUser(
    tokens.access_token,
    c.env.TWITCH_CLIENT_ID
  );
  if (!twitchUser) {
    return null;
  }

  // Check subscription status
  const membershipTier = await getTwitchSubscription(
    tokens.access_token,
    c.env.TWITCH_CLIENT_ID,
    c.env.THEPRIMEAGEN_TWITCH_ID,
    twitchUser.id
  );

  // Check if user exists
  let user = await getUserByProvider(c.env.DB, "twitch", twitchUser.id);

  // Check if this is ThePrimeagen
  const isAdmin = twitchUser.id === c.env.THEPRIMEAGEN_TWITCH_ID ? 1 : 0;

  if (user) {
    // Update user info
    await updateUser(c.env.DB, user.id, {
      display_name: twitchUser.display_name,
      profile_icon: twitchUser.profile_image_url,
      membership_tier: membershipTier,
      membership_expires_at: membershipTier
        ? Math.floor(Date.now() / 1000) + tokens.expires_in
        : null,
      is_admin: isAdmin || user.is_admin,
    });
    user = await getUserById(c.env.DB, user.id);
  } else {
    // Create new user
    user = await createUser(c.env.DB, {
      provider: "twitch",
      provider_id: twitchUser.id,
      display_name: twitchUser.display_name,
      profile_icon: twitchUser.profile_image_url,
      membership_tier: membershipTier,
      membership_expires_at: membershipTier
        ? Math.floor(Date.now() / 1000) + tokens.expires_in
        : null,
      is_admin: isAdmin,
    });
  }

  return user;
}

export async function handleYouTubeCallback(
  c: Context<{ Bindings: Env }>,
  code: string,
  redirectUri: string
): Promise<User | null> {
  const tokens = await exchangeYouTubeCode(
    c.env.YOUTUBE_CLIENT_ID,
    c.env.YOUTUBE_CLIENT_SECRET,
    code,
    redirectUri
  );

  if (!tokens) {
    return null;
  }

  const youtubeUser = await getYouTubeUser(tokens.access_token);
  if (!youtubeUser) {
    return null;
  }

  // Check membership status
  const membershipTier = await getYouTubeMembership(
    tokens.access_token,
    c.env.THEPRIMEAGEN_TWITCH_ID
  );

  // Check if user exists
  let user = await getUserByProvider(c.env.DB, "youtube", youtubeUser.id);

  if (user) {
    // Update user info
    await updateUser(c.env.DB, user.id, {
      display_name: youtubeUser.name,
      profile_icon: youtubeUser.picture,
      membership_tier: membershipTier,
      membership_expires_at: membershipTier
        ? Math.floor(Date.now() / 1000) + tokens.expires_in
        : null,
    });
    user = await getUserById(c.env.DB, user.id);
  } else {
    // Create new user
    user = await createUser(c.env.DB, {
      provider: "youtube",
      provider_id: youtubeUser.id,
      display_name: youtubeUser.name,
      profile_icon: youtubeUser.picture,
      membership_tier: membershipTier,
      membership_expires_at: membershipTier
        ? Math.floor(Date.now() / 1000) + tokens.expires_in
        : null,
    });
  }

  return user;
}
