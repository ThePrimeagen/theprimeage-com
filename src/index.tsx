import { Hono } from "hono";
import {
  getVoteWeight,
  canUserPost,
  isAdminOrMod,
  type Env,
} from "./lib/types";
import {
  validateInput,
  createContentSchema,
  createCommentSchema,
  voteSchema,
  updateStatusSchema,
} from "./lib/validation";
import { parseContentUrl } from "./lib/url-parser";
import {
  getContentById,
  getContentList,
  createContent,
  updateContentStatus,
  getCommentsByContentId,
  createComment,
  createOrUpdateVote,
  removeVote,
  recoverNegativeKarma,
} from "./lib/db";
import {
  getCurrentUser,
  setSession,
  clearSession,
  getTwitchAuthUrl,
  getYouTubeAuthUrl,
  handleTwitchCallback,
  handleYouTubeCallback,
  setOAuthState,
  getOAuthState,
  clearOAuthState,
} from "./lib/auth";
import { Layout } from "./templates/layout";
import { ContentList } from "./templates/content-list";
import { ContentPage } from "./templates/content-page";
import { UserPage } from "./templates/user-page";

const app = new Hono<{ Bindings: Env }>();

// Security middleware - add comprehensive security headers
app.use("*", async (c, next) => {
  await next();

  // Prevent MIME sniffing
  c.header("X-Content-Type-Options", "nosniff");

  // Prevent clickjacking
  c.header("X-Frame-Options", "DENY");

  // XSS Protection (for older browsers)
  c.header("X-XSS-Protection", "1; mode=block");

  // Referrer Policy - only send origin on cross-origin requests
  c.header("Referrer-Policy", "strict-origin-when-cross-origin");

  // Content Security Policy - restrict resource loading
  c.header(
    "Content-Security-Policy",
    "default-src 'self'; " +
      "script-src 'self' 'unsafe-inline' https://platform.twitter.com https://www.youtube.com; " +
      "style-src 'self' 'unsafe-inline'; " +
      "img-src 'self' data: https: http:; " +
      "frame-src https://platform.twitter.com https://www.youtube.com https://www.youtube-nocookie.com; " +
      "connect-src 'self'; " +
      "font-src 'self'; " +
      "object-src 'none'; " +
      "base-uri 'self'; " +
      "form-action 'self'; " +
      "frame-ancestors 'none'; " +
      "upgrade-insecure-requests;"
  );

  // Strict-Transport-Security (HSTS) - force HTTPS for 1 year
  c.header(
    "Strict-Transport-Security",
    "max-age=31536000; includeSubDomains; preload"
  );

  // Permissions Policy - disable unnecessary browser features
  c.header("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
});

// Static CSS
app.get("/styles.css", (c) => {
  c.header("Content-Type", "text/css");
  return c.body(CSS_STYLES);
});

// Home redirect
app.get("/", (c) => c.redirect("/recent"));

// Recent content (default view)
app.get("/recent", async (c) => {
  const user = await getCurrentUser(c);
  const contents = await getContentList(c.env.DB, {
    status: "none",
    orderBy: "recent",
  });

  return c.html(
    <Layout title="Recent" user={user} currentPath="/recent">
      <ContentList
        contents={contents}
        user={user}
        pageTitle="Recent Submissions"
        showSubmitButton={true}
      />
    </Layout>
  );
});

// Top content
app.get("/top", async (c) => {
  const user = await getCurrentUser(c);
  const contents = await getContentList(c.env.DB, {
    status: "none",
    orderBy: "top",
  });

  return c.html(
    <Layout title="Top" user={user} currentPath="/top">
      <ContentList
        contents={contents}
        user={user}
        pageTitle="Top Content"
        showSubmitButton={true}
      />
    </Layout>
  );
});

// Accepted content
app.get("/accepted", async (c) => {
  const user = await getCurrentUser(c);
  const contents = await getContentList(c.env.DB, {
    status: "accepted",
    orderBy: "recent",
  });

  return c.html(
    <Layout title="Accepted" user={user} currentPath="/accepted">
      <ContentList
        contents={contents}
        user={user}
        pageTitle="Accepted Posts"
        showSubmitButton={false}
      />
    </Layout>
  );
});

// Rejected content (admin/mod only)
app.get("/rejected", async (c) => {
  const user = await getCurrentUser(c);

  if (!isAdminOrMod(user)) {
    return c.redirect("/recent");
  }

  const contents = await getContentList(c.env.DB, {
    status: "rejected",
    orderBy: "recent",
  });

  return c.html(
    <Layout title="Rejected" user={user} currentPath="/rejected">
      <ContentList
        contents={contents}
        user={user}
        pageTitle="Rejected Posts"
        showSubmitButton={false}
      />
    </Layout>
  );
});

// Single content page
app.get("/content/:id", async (c) => {
  const id = c.req.param("id");
  const user = await getCurrentUser(c);

  const content = await getContentById(c.env.DB, id);
  if (!content) {
    return c.html(
      <Layout title="Not Found" user={user} currentPath="">
        <div class="error-page">
          <h1>Content Not Found</h1>
          <p>The content you're looking for doesn't exist.</p>
          <a href="/recent">Go back to recent posts</a>
        </div>
      </Layout>,
      404
    );
  }

  // If rejected and not admin, hide
  if (content.status === "rejected" && !isAdminOrMod(user)) {
    return c.html(
      <Layout title="Content Hidden" user={user} currentPath="">
        <div class="error-page">
          <h1>Content Hidden</h1>
          <p>This content has been rejected and is not available.</p>
          <a href="/recent">Go back to recent posts</a>
        </div>
      </Layout>,
      403
    );
  }

  const comments = await getCommentsByContentId(c.env.DB, id);

  return c.html(
    <Layout title={content.title} user={user} currentPath="">
      <ContentPage content={content} comments={comments} user={user} />
    </Layout>
  );
});

// User profile
app.get("/user", async (c) => {
  const user = await getCurrentUser(c);

  if (!user) {
    return c.redirect("/recent");
  }

  return c.html(
    <Layout title="Profile" user={user} currentPath="/user">
      <UserPage user={user} />
    </Layout>
  );
});

// Auth routes
app.get("/auth/twitch", (c) => {
  const state = crypto.randomUUID();
  const redirectUri = new URL("/auth/twitch/callback", c.req.url).toString();
  const authUrl = getTwitchAuthUrl(c.env.TWITCH_CLIENT_ID, redirectUri, state);

  // Store state in cookie for CSRF protection
  setOAuthState(c, state);

  return c.redirect(authUrl);
});

app.get("/auth/twitch/callback", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  const storedState = getOAuthState(c);

  if (!code || !state || state !== storedState) {
    clearOAuthState(c);
    return c.redirect("/recent?error=auth_failed");
  }

  // Clear OAuth state cookie after validation
  clearOAuthState(c);

  const redirectUri = new URL("/auth/twitch/callback", c.req.url).toString();
  const user = await handleTwitchCallback(c, code, redirectUri);

  if (!user) {
    return c.redirect("/recent?error=auth_failed");
  }

  await setSession(c, user.id);
  return c.redirect("/recent");
});

app.get("/auth/youtube", (c) => {
  const state = crypto.randomUUID();
  const redirectUri = new URL("/auth/youtube/callback", c.req.url).toString();
  const authUrl = getYouTubeAuthUrl(
    c.env.YOUTUBE_CLIENT_ID,
    redirectUri,
    state
  );

  // Store state in cookie for CSRF protection
  setOAuthState(c, state);

  return c.redirect(authUrl);
});

app.get("/auth/youtube/callback", async (c) => {
  const code = c.req.query("code");
  const state = c.req.query("state");
  const storedState = getOAuthState(c);

  if (!code || !state || state !== storedState) {
    clearOAuthState(c);
    return c.redirect("/recent?error=auth_failed");
  }

  // Clear OAuth state cookie after validation
  clearOAuthState(c);

  const redirectUri = new URL("/auth/youtube/callback", c.req.url).toString();
  const user = await handleYouTubeCallback(c, code, redirectUri);

  if (!user) {
    return c.redirect("/recent?error=auth_failed");
  }

  await setSession(c, user.id);
  return c.redirect("/recent");
});

app.get("/auth/logout", async (c) => {
  await clearSession(c);
  return c.redirect("/recent");
});

// API routes
app.post("/api/content", async (c) => {
  const user = await getCurrentUser(c);

  if (!user) {
    return c.json(
      { success: false, error: "You must be logged in to submit content" },
      401
    );
  }

  if (!canUserPost(user.karma)) {
    return c.json(
      { success: false, error: "Your karma is too low to submit content" },
      403
    );
  }

  const body = await c.req.json();
  const validation = validateInput(createContentSchema, body);

  if (!validation.success) {
    return c.json({ success: false, error: validation.error }, 400);
  }

  const { url, title } = validation.data;

  // Parse content type and ID from URL
  const parsed = parseContentUrl(url);
  if (!parsed) {
    return c.json(
      {
        success: false,
        error: "Invalid URL. Please provide a Twitter or YouTube URL.",
      },
      400
    );
  }

  const content = await createContent(c.env.DB, {
    content_type: parsed.type,
    content_id: parsed.id,
    title,
    author_id: user.id,
  });

  return c.json({ success: true, content });
});

app.post("/api/content/:id/status", async (c) => {
  const user = await getCurrentUser(c);

  if (!isAdminOrMod(user)) {
    return c.json({ success: false, error: "Unauthorized" }, 403);
  }

  const id = c.req.param("id");
  const body = await c.req.json();

  const validation = validateInput(updateStatusSchema, body);
  if (!validation.success) {
    return c.json({ success: false, error: validation.error }, 400);
  }

  await updateContentStatus(c.env.DB, id, validation.data.status);

  return c.json({ success: true });
});

app.post("/api/comments", async (c) => {
  const user = await getCurrentUser(c);

  if (!user) {
    return c.json(
      { success: false, error: "You must be logged in to comment" },
      401
    );
  }

  const body = await c.req.json();
  const validation = validateInput(createCommentSchema, body);

  if (!validation.success) {
    return c.json({ success: false, error: validation.error }, 400);
  }

  const { content_id, text } = validation.data;

  const comment = await createComment(c.env.DB, {
    content_id,
    author_id: user.id,
    text,
  });

  return c.json({ success: true, comment });
});

app.post("/api/vote", async (c) => {
  const user = await getCurrentUser(c);

  if (!user) {
    return c.json(
      { success: false, error: "You must be logged in to vote" },
      401
    );
  }

  const body = await c.req.json();
  const validation = validateInput(voteSchema, body);

  if (!validation.success) {
    return c.json({ success: false, error: validation.error }, 400);
  }

  const { target_type, target_id, direction } = validation.data;

  const weight = getVoteWeight(user.membership_tier, user.karma);

  if (direction === "none") {
    await removeVote(c.env.DB, user.id, target_type, target_id);
    return c.json({ success: true, removed: true });
  }

  const voteValue = direction === "up" ? weight : -weight;

  await createOrUpdateVote(c.env.DB, {
    user_id: user.id,
    target_type,
    target_id,
    vote_value: voteValue,
  });

  return c.json({ success: true, vote_value: voteValue });
});

// Scheduled cron handler
app.get("/cron/karma-recovery", async (c) => {
  await recoverNegativeKarma(c.env.DB);
  return c.json({ success: true });
});

// Export for Cloudflare Workers
export default {
  fetch: app.fetch,
  scheduled: (
    _event: ScheduledEvent,
    env: Env,
    ctx: ExecutionContext
  ): void => {
    // Run karma recovery daily
    ctx.waitUntil(recoverNegativeKarma(env.DB));
  },
};

// CSS Styles
const CSS_STYLES = `
:root {
  --bg-primary: #0d1117;
  --bg-secondary: #161b22;
  --bg-tertiary: #21262d;
  --text-primary: #f0f6fc;
  --text-secondary: #8b949e;
  --text-muted: #6e7681;
  --border-color: #30363d;
  --accent-primary: #58a6ff;
  --accent-success: #3fb950;
  --accent-danger: #f85149;
  --accent-warning: #d29922;
  --twitch-purple: #9146ff;
  --youtube-red: #ff0000;
  --badge-prime: #6441a5;
  --badge-t1: #9146ff;
  --badge-t2: #00cec9;
  --badge-t3: #ff7675;
  --badge-youtube: #ff0000;
}

* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
  background-color: var(--bg-primary);
  color: var(--text-primary);
  line-height: 1.6;
  min-height: 100vh;
}

a {
  color: var(--accent-primary);
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}

.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 8px 16px;
  border-radius: 6px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  border: none;
  transition: all 0.2s;
}

.btn-primary {
  background-color: var(--accent-primary);
  color: var(--bg-primary);
}

.btn-primary:hover {
  background-color: #79c0ff;
}

.btn-secondary {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  border: 1px solid var(--border-color);
}

.btn-secondary:hover {
  background-color: var(--border-color);
}

.btn-twitch {
  background-color: var(--twitch-purple);
  color: white;
}

.btn-twitch:hover {
  background-color: #772ce8;
}

.btn-youtube {
  background-color: var(--youtube-red);
  color: white;
}

.btn-youtube:hover {
  background-color: #cc0000;
}

/* Header */
.header {
  background-color: var(--bg-secondary);
  border-bottom: 1px solid var(--border-color);
  padding: 12px 24px;
  position: sticky;
  top: 0;
  z-index: 100;
}

.header-content {
  max-width: 1400px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
}

.logo {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
}

.logo:hover {
  text-decoration: none;
  color: var(--accent-primary);
}

.nav {
  display: flex;
  gap: 8px;
}

.nav a {
  padding: 8px 16px;
  border-radius: 6px;
  color: var(--text-secondary);
  transition: all 0.2s;
}

.nav a:hover {
  background-color: var(--bg-tertiary);
  color: var(--text-primary);
  text-decoration: none;
}

.nav a.active {
  background-color: var(--accent-primary);
  color: var(--bg-primary);
}

.auth-section {
  display: flex;
  align-items: center;
  gap: 12px;
}

.login-buttons {
  display: flex;
  gap: 8px;
}

/* User menu */
.user-menu {
  position: relative;
}

.user-menu-button {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 12px 4px 4px;
  background-color: var(--bg-tertiary);
  border: 1px solid var(--border-color);
  border-radius: 20px;
  cursor: pointer;
  color: var(--text-primary);
}

.user-menu-button:hover {
  border-color: var(--text-secondary);
}

.user-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
}

.user-name {
  font-size: 14px;
}

.dropdown-arrow {
  font-size: 10px;
  color: var(--text-secondary);
}

.user-dropdown {
  position: absolute;
  top: 100%;
  right: 0;
  margin-top: 8px;
  background-color: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  min-width: 150px;
  display: none;
  overflow: hidden;
}

.user-dropdown.show {
  display: block;
}

.user-dropdown a {
  display: block;
  padding: 10px 16px;
  color: var(--text-primary);
}

.user-dropdown a:hover {
  background-color: var(--bg-tertiary);
  text-decoration: none;
}

/* Badges */
.badge {
  padding: 2px 8px;
  border-radius: 12px;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
}

.badge-prime { background-color: var(--badge-prime); color: white; }
.badge-t1 { background-color: var(--badge-t1); color: white; }
.badge-t2 { background-color: var(--badge-t2); color: var(--bg-primary); }
.badge-t3 { background-color: var(--badge-t3); color: var(--bg-primary); }
.badge-youtube { background-color: var(--badge-youtube); color: white; }
.badge-admin { background-color: var(--accent-danger); color: white; }
.badge-vip { background-color: var(--accent-warning); color: var(--bg-primary); }

/* Main content */
.main {
  max-width: 1000px;
  margin: 0 auto;
  padding: 24px;
}

/* Content list */
.content-list-page .page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 24px;
}

.content-list-page h1 {
  font-size: 24px;
}

.karma-warning,
.login-prompt {
  color: var(--text-secondary);
  font-size: 14px;
}

.empty-state {
  text-align: center;
  padding: 48px;
  color: var(--text-secondary);
}

.content-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

/* Content card */
.content-card {
  display: flex;
  gap: 16px;
  padding: 16px;
  background-color: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 8px;
}

.content-card.status-accepted {
  border-color: var(--accent-success);
}

.content-card.status-rejected {
  border-color: var(--accent-danger);
  opacity: 0.7;
}

.content-votes {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  min-width: 50px;
}

.vote-btn {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 18px;
  color: var(--text-secondary);
  padding: 4px 8px;
  border-radius: 4px;
  transition: all 0.2s;
}

.vote-btn:hover {
  background-color: var(--bg-tertiary);
}

.vote-btn.vote-up:hover {
  color: var(--accent-success);
}

.vote-btn.vote-down:hover {
  color: var(--accent-danger);
}

.vote-score {
  font-weight: 600;
  font-size: 14px;
}

.vote-score.positive {
  color: var(--accent-success);
}

.vote-score.negative {
  color: var(--accent-danger);
}

.content-main {
  flex: 1;
  min-width: 0;
}

.content-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 8px;
}

.content-title {
  font-size: 18px;
  font-weight: 600;
  color: var(--text-primary);
}

.content-title:hover {
  color: var(--accent-primary);
}

.content-title.strikethrough {
  text-decoration: line-through;
  color: var(--text-secondary);
}

.status-icon.accepted {
  color: var(--accent-success);
  margin-right: 8px;
}

.status-dropdown {
  padding: 4px 8px;
  background-color: var(--bg-tertiary);
  border: 1px solid var(--border-color);
  border-radius: 4px;
  color: var(--text-primary);
  font-size: 12px;
}

.content-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--text-secondary);
  margin-bottom: 12px;
}

.author {
  display: flex;
  align-items: center;
  gap: 4px;
}

.author-avatar {
  width: 20px;
  height: 20px;
  border-radius: 50%;
}

.separator {
  color: var(--border-color);
}

.content-embed-preview {
  margin-top: 12px;
}

.twitter-embed,
.youtube-embed {
  max-width: 100%;
  overflow: hidden;
  border-radius: 8px;
}

.youtube-embed iframe {
  max-width: 100%;
  border-radius: 8px;
}

.rejected-notice {
  padding: 16px;
  background-color: var(--bg-tertiary);
  border-radius: 8px;
  text-align: center;
  color: var(--text-secondary);
}

/* Content detail page */
.content-page {
  max-width: 800px;
  margin: 0 auto;
}

.content-header-detail {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 16px;
}

.content-header-detail h1 {
  font-size: 24px;
}

.content-meta-detail {
  display: flex;
  align-items: center;
  gap: 16px;
  color: var(--text-secondary);
  margin-bottom: 16px;
}

.content-votes-detail {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 24px;
}

.content-embed-large {
  margin-bottom: 32px;
}

.youtube-embed-large iframe {
  max-width: 100%;
  border-radius: 8px;
}

.rejected-notice-large {
  padding: 32px;
  background-color: var(--bg-tertiary);
  border-radius: 8px;
  text-align: center;
}

/* Comments */
.comments-section {
  border-top: 1px solid var(--border-color);
  padding-top: 24px;
}

.comments-section h2 {
  margin-bottom: 16px;
}

.comment-form {
  margin-bottom: 24px;
}

.comment-form textarea {
  width: 100%;
  min-height: 100px;
  padding: 12px;
  background-color: var(--bg-tertiary);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  color: var(--text-primary);
  font-family: inherit;
  font-size: 14px;
  resize: vertical;
  margin-bottom: 8px;
}

.comment-form textarea:focus {
  outline: none;
  border-color: var(--accent-primary);
}

.login-to-comment {
  padding: 16px;
  background-color: var(--bg-tertiary);
  border-radius: 8px;
  text-align: center;
  color: var(--text-secondary);
  margin-bottom: 24px;
}

.comments-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.no-comments {
  color: var(--text-secondary);
  text-align: center;
  padding: 24px;
}

.comment-card {
  padding: 16px;
  background-color: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 8px;
}

.comment-header {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
}

.comment-author {
  font-weight: 500;
}

.comment-time {
  color: var(--text-muted);
  font-size: 12px;
}

.comment-text {
  color: var(--text-primary);
  white-space: pre-wrap;
  word-break: break-word;
}

.comment-actions {
  display: flex;
  gap: 12px;
  margin-top: 12px;
}

/* User page */
.user-page {
  max-width: 600px;
  margin: 0 auto;
}

.user-profile {
  display: flex;
  align-items: center;
  gap: 24px;
  padding: 24px;
  background-color: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  margin-bottom: 24px;
}

.user-avatar-large img {
  width: 100px;
  height: 100px;
  border-radius: 50%;
}

.user-info h1 {
  font-size: 24px;
  margin-bottom: 8px;
}

.user-badges {
  display: flex;
  gap: 8px;
  margin-bottom: 8px;
}

.user-provider {
  color: var(--text-secondary);
  font-size: 14px;
}

.user-stats,
.user-membership,
.karma-explanation {
  padding: 24px;
  background-color: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  margin-bottom: 24px;
}

.user-stats h2,
.user-membership h2,
.karma-explanation h2 {
  margin-bottom: 16px;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 16px;
}

.stat-card {
  padding: 16px;
  background-color: var(--bg-tertiary);
  border-radius: 8px;
  text-align: center;
}

.stat-value {
  font-size: 32px;
  font-weight: 700;
}

.stat-label {
  color: var(--text-secondary);
  font-size: 14px;
}

.stat-accepted .stat-value {
  color: var(--accent-success);
}

.stat-rejected .stat-value {
  color: var(--accent-danger);
}

.membership-info {
  line-height: 1.8;
}

.vote-power {
  margin-top: 16px;
  padding: 16px;
  background-color: var(--bg-tertiary);
  border-radius: 8px;
}

.vote-power ul {
  margin-left: 20px;
  color: var(--text-secondary);
}

.karma-explanation ul {
  margin-left: 20px;
}

.karma-explanation li {
  margin-bottom: 8px;
}

.positive {
  color: var(--accent-success);
}

.negative {
  color: var(--accent-danger);
}

.member-joined {
  text-align: center;
  color: var(--text-secondary);
  font-size: 14px;
}

/* Modal */
.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background-color: rgba(0, 0, 0, 0.7);
  display: none;
  align-items: center;
  justify-content: center;
  z-index: 200;
}

.modal-overlay.show {
  display: flex;
}

.modal {
  background-color: var(--bg-secondary);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  width: 90%;
  max-width: 500px;
  max-height: 90vh;
  overflow-y: auto;
}

.modal-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid var(--border-color);
}

.modal-header h2 {
  font-size: 18px;
}

.modal-close {
  background: none;
  border: none;
  font-size: 24px;
  color: var(--text-secondary);
  cursor: pointer;
}

.modal-close:hover {
  color: var(--text-primary);
}

.submit-form {
  padding: 20px;
}

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  margin-bottom: 8px;
  font-weight: 500;
}

.form-group input {
  width: 100%;
  padding: 10px 12px;
  background-color: var(--bg-tertiary);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-primary);
  font-size: 14px;
}

.form-group input:focus {
  outline: none;
  border-color: var(--accent-primary);
}

.form-actions {
  display: flex;
  gap: 12px;
  justify-content: flex-end;
}

/* Error page */
.error-page {
  text-align: center;
  padding: 48px;
}

.error-page h1 {
  margin-bottom: 16px;
}

.error-page p {
  color: var(--text-secondary);
  margin-bottom: 24px;
}

/* Footer */
.footer {
  text-align: center;
  padding: 24px;
  color: var(--text-muted);
  font-size: 14px;
  border-top: 1px solid var(--border-color);
  margin-top: 48px;
}

/* Responsive */
@media (max-width: 768px) {
  .header-content {
    flex-wrap: wrap;
  }
  
  .nav {
    order: 3;
    width: 100%;
    justify-content: center;
    margin-top: 12px;
  }
  
  .content-card {
    flex-direction: column;
  }
  
  .content-votes {
    flex-direction: row;
    justify-content: flex-start;
  }
  
  .user-profile {
    flex-direction: column;
    text-align: center;
  }
  
  .stats-grid {
    grid-template-columns: 1fr;
  }
}

/* Global scripts */
`;

// Add client-side JavaScript
app.get("/app.js", (c) => {
  c.header("Content-Type", "application/javascript");
  return c.body(`
    async function vote(targetId, targetType, direction) {
      try {
        const response = await fetch('/api/vote', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ target_id: targetId, target_type: targetType, direction })
        });
        
        const data = await response.json();
        if (data.success) {
          window.location.reload();
        } else {
          alert(data.error || 'Failed to vote');
        }
      } catch (err) {
        alert('Failed to vote');
      }
    }
    
    async function updateStatus(contentId, status) {
      try {
        const response = await fetch('/api/content/' + contentId + '/status', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ status })
        });
        
        const data = await response.json();
        if (data.success) {
          window.location.reload();
        } else {
          alert(data.error || 'Failed to update status');
        }
      } catch (err) {
        alert('Failed to update status');
      }
    }
    
    function showLoginPrompt() {
      alert('You must be logged in to vote');
    }
  `);
});
