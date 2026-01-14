import type {
  User,
  Content,
  ContentWithAuthor,
  Comment,
  CommentWithAuthor,
  Vote,
  Session,
  ContentStatus,
  VoteTargetType,
  ContentType,
  Provider,
  MembershipTier,
} from "./types";

function generateId(): string {
  return crypto.randomUUID();
}

// User functions
export function getUserById(db: D1Database, id: string): Promise<User | null> {
  return db.prepare("SELECT * FROM users WHERE id = ?").bind(id).first<User>();
}

export function getUserByProvider(
  db: D1Database,
  provider: Provider,
  providerId: string
): Promise<User | null> {
  return db
    .prepare("SELECT * FROM users WHERE provider = ? AND provider_id = ?")
    .bind(provider, providerId)
    .first<User>();
}

export async function createUser(
  db: D1Database,
  data: {
    provider: Provider;
    provider_id: string;
    display_name: string;
    profile_icon?: string | null;
    membership_tier?: MembershipTier;
    membership_expires_at?: number | null;
    is_admin?: number;
  }
): Promise<User> {
  const id = generateId();
  await db
    .prepare(
      `
    INSERT INTO users (id, provider, provider_id, display_name, profile_icon, membership_tier, membership_expires_at, is_admin)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `
    )
    .bind(
      id,
      data.provider,
      data.provider_id,
      data.display_name,
      data.profile_icon || null,
      data.membership_tier || null,
      data.membership_expires_at || null,
      data.is_admin || 0
    )
    .run();

  return (await getUserById(db, id))!;
}

export async function updateUser(
  db: D1Database,
  id: string,
  data: Partial<User>
): Promise<void> {
  const fields: string[] = [];
  const values: (string | number | null)[] = [];

  if (data.display_name !== undefined) {
    fields.push("display_name = ?");
    values.push(data.display_name);
  }
  if (data.profile_icon !== undefined) {
    fields.push("profile_icon = ?");
    values.push(data.profile_icon);
  }
  if (data.membership_tier !== undefined) {
    fields.push("membership_tier = ?");
    values.push(data.membership_tier);
  }
  if (data.membership_expires_at !== undefined) {
    fields.push("membership_expires_at = ?");
    values.push(data.membership_expires_at);
  }
  if (data.karma !== undefined) {
    fields.push("karma = ?");
    values.push(data.karma);
  }
  if (data.accepted_posts !== undefined) {
    fields.push("accepted_posts = ?");
    values.push(data.accepted_posts);
  }
  if (data.rejected_posts !== undefined) {
    fields.push("rejected_posts = ?");
    values.push(data.rejected_posts);
  }
  if (data.total_posts !== undefined) {
    fields.push("total_posts = ?");
    values.push(data.total_posts);
  }
  if (data.is_admin !== undefined) {
    fields.push("is_admin = ?");
    values.push(data.is_admin);
  }
  if (data.is_vip !== undefined) {
    fields.push("is_vip = ?");
    values.push(data.is_vip);
  }

  fields.push("updated_at = ?");
  values.push(Math.floor(Date.now() / 1000));
  values.push(id);

  await db
    .prepare(`UPDATE users SET ${fields.join(", ")} WHERE id = ?`)
    .bind(...values)
    .run();
}

export async function updateUserKarma(
  db: D1Database,
  userId: string,
  delta: number
): Promise<void> {
  await db
    .prepare("UPDATE users SET karma = karma + ?, updated_at = ? WHERE id = ?")
    .bind(delta, Math.floor(Date.now() / 1000), userId)
    .run();
}

// Content functions
export function getContentById(
  db: D1Database,
  id: string
): Promise<ContentWithAuthor | null> {
  return db
    .prepare(
      `
    SELECT c.*, u.display_name as author_display_name, u.profile_icon as author_profile_icon
    FROM content c
    JOIN users u ON c.author_id = u.id
    WHERE c.id = ?
  `
    )
    .bind(id)
    .first<ContentWithAuthor>();
}

export async function getContentList(
  db: D1Database,
  options: {
    status?: ContentStatus | ContentStatus[];
    orderBy?: "recent" | "top";
    limit?: number;
    offset?: number;
  }
): Promise<ContentWithAuthor[]> {
  let query = `
    SELECT c.*, u.display_name as author_display_name, u.profile_icon as author_profile_icon
    FROM content c
    JOIN users u ON c.author_id = u.id
  `;

  const bindings: (string | number)[] = [];

  if (options.status) {
    if (Array.isArray(options.status)) {
      const placeholders = options.status.map(() => "?").join(", ");
      query += ` WHERE c.status IN (${placeholders})`;
      bindings.push(...options.status);
    } else {
      query += " WHERE c.status = ?";
      bindings.push(options.status);
    }
  }

  if (options.orderBy === "top") {
    query += " ORDER BY (c.likes - c.dislikes) DESC, c.created_at DESC";
  } else {
    query += " ORDER BY c.created_at DESC";
  }

  query += ` LIMIT ? OFFSET ?`;
  bindings.push(options.limit || 50, options.offset || 0);

  const result = await db
    .prepare(query)
    .bind(...bindings)
    .all<ContentWithAuthor>();
  return result.results || [];
}

export async function createContent(
  db: D1Database,
  data: {
    content_type: ContentType;
    content_id: string;
    title: string;
    author_id: string;
  }
): Promise<Content> {
  const id = generateId();
  await db
    .prepare(
      `
    INSERT INTO content (id, content_type, content_id, title, author_id)
    VALUES (?, ?, ?, ?, ?)
  `
    )
    .bind(id, data.content_type, data.content_id, data.title, data.author_id)
    .run();

  // Update user's total posts
  await db
    .prepare("UPDATE users SET total_posts = total_posts + 1 WHERE id = ?")
    .bind(data.author_id)
    .run();

  return (await db
    .prepare("SELECT * FROM content WHERE id = ?")
    .bind(id)
    .first<Content>())!;
}

export async function updateContentStatus(
  db: D1Database,
  contentId: string,
  status: ContentStatus
): Promise<void> {
  // Get the content first
  const content = await db
    .prepare("SELECT * FROM content WHERE id = ?")
    .bind(contentId)
    .first<Content>();
  if (!content) {
    return;
  }

  const oldStatus = content.status;
  const authorId = content.author_id;

  // Update content status
  await db
    .prepare("UPDATE content SET status = ?, updated_at = ? WHERE id = ?")
    .bind(status, Math.floor(Date.now() / 1000), contentId)
    .run();

  // Update user stats based on status change
  if (oldStatus !== status) {
    // Remove old status count
    if (oldStatus === "accepted") {
      await db
        .prepare(
          "UPDATE users SET accepted_posts = accepted_posts - 1, karma = karma - 50 WHERE id = ?"
        )
        .bind(authorId)
        .run();
    } else if (oldStatus === "rejected") {
      await db
        .prepare(
          "UPDATE users SET rejected_posts = rejected_posts - 1, karma = karma + 50 WHERE id = ?"
        )
        .bind(authorId)
        .run();
    }

    // Add new status count
    if (status === "accepted") {
      await db
        .prepare(
          "UPDATE users SET accepted_posts = accepted_posts + 1, karma = karma + 50 WHERE id = ?"
        )
        .bind(authorId)
        .run();
    } else if (status === "rejected") {
      await db
        .prepare(
          "UPDATE users SET rejected_posts = rejected_posts + 1, karma = karma - 50 WHERE id = ?"
        )
        .bind(authorId)
        .run();
    }
  }
}

// Comment functions
export async function getCommentsByContentId(
  db: D1Database,
  contentId: string,
  limit = 100,
  offset = 0
): Promise<CommentWithAuthor[]> {
  const result = await db
    .prepare(
      `
    SELECT c.*, u.display_name as author_display_name, u.profile_icon as author_profile_icon
    FROM comments c
    JOIN users u ON c.author_id = u.id
    WHERE c.content_id = ?
    ORDER BY c.created_at DESC
    LIMIT ? OFFSET ?
  `
    )
    .bind(contentId, limit, offset)
    .all<CommentWithAuthor>();
  return result.results || [];
}

export async function createComment(
  db: D1Database,
  data: {
    content_id: string;
    author_id: string;
    text: string;
  }
): Promise<Comment> {
  const id = generateId();
  await db
    .prepare(
      `
    INSERT INTO comments (id, content_id, author_id, text)
    VALUES (?, ?, ?, ?)
  `
    )
    .bind(id, data.content_id, data.author_id, data.text)
    .run();

  // Update content's comment count
  await db
    .prepare(
      "UPDATE content SET comment_count = comment_count + 1 WHERE id = ?"
    )
    .bind(data.content_id)
    .run();

  return (await db
    .prepare("SELECT * FROM comments WHERE id = ?")
    .bind(id)
    .first<Comment>())!;
}

// Vote functions
export function getUserVote(
  db: D1Database,
  userId: string,
  targetType: VoteTargetType,
  targetId: string
): Promise<Vote | null> {
  return db
    .prepare(
      `
    SELECT * FROM votes WHERE user_id = ? AND target_type = ? AND target_id = ?
  `
    )
    .bind(userId, targetType, targetId)
    .first<Vote>();
}

export async function createOrUpdateVote(
  db: D1Database,
  data: {
    user_id: string;
    target_type: VoteTargetType;
    target_id: string;
    vote_value: number;
  }
): Promise<{ oldValue: number; newValue: number }> {
  const existing = await getUserVote(
    db,
    data.user_id,
    data.target_type,
    data.target_id
  );
  const oldValue = existing?.vote_value || 0;
  const newValue = data.vote_value;

  if (existing) {
    // Update existing vote
    await db
      .prepare("UPDATE votes SET vote_value = ? WHERE id = ?")
      .bind(newValue, existing.id)
      .run();
  } else {
    // Create new vote
    const id = generateId();
    await db
      .prepare(
        `
      INSERT INTO votes (id, user_id, target_type, target_id, vote_value)
      VALUES (?, ?, ?, ?, ?)
    `
      )
      .bind(id, data.user_id, data.target_type, data.target_id, newValue)
      .run();
  }

  // Update the target's like/dislike counts
  const likesDelta =
    (newValue > 0 ? newValue : 0) - (oldValue > 0 ? oldValue : 0);
  const dislikesDelta =
    (newValue < 0 ? Math.abs(newValue) : 0) -
    (oldValue < 0 ? Math.abs(oldValue) : 0);

  const table = data.target_type === "content" ? "content" : "comments";

  if (likesDelta !== 0 || dislikesDelta !== 0) {
    await db
      .prepare(
        `UPDATE ${table} SET likes = likes + ?, dislikes = dislikes + ? WHERE id = ?`
      )
      .bind(likesDelta, dislikesDelta, data.target_id)
      .run();
  }

  // Update karma if this is content vote
  if (data.target_type === "content") {
    const content = await db
      .prepare("SELECT author_id FROM content WHERE id = ?")
      .bind(data.target_id)
      .first<{ author_id: string }>();
    if (content) {
      // Karma: +1 for upvote, -1 for downvote (net change)
      const karmaDelta = Math.sign(newValue) - Math.sign(oldValue);
      if (karmaDelta !== 0) {
        await updateUserKarma(db, content.author_id, karmaDelta);
      }
    }
  }

  return { oldValue, newValue };
}

export async function removeVote(
  db: D1Database,
  userId: string,
  targetType: VoteTargetType,
  targetId: string
): Promise<void> {
  const existing = await getUserVote(db, userId, targetType, targetId);
  if (!existing) {
    return;
  }

  // Remove vote
  await db.prepare("DELETE FROM votes WHERE id = ?").bind(existing.id).run();

  // Update counts
  const table = targetType === "content" ? "content" : "comments";
  if (existing.vote_value > 0) {
    await db
      .prepare(`UPDATE ${table} SET likes = likes - ? WHERE id = ?`)
      .bind(existing.vote_value, targetId)
      .run();
  } else if (existing.vote_value < 0) {
    await db
      .prepare(`UPDATE ${table} SET dislikes = dislikes - ? WHERE id = ?`)
      .bind(Math.abs(existing.vote_value), targetId)
      .run();
  }

  // Update karma
  if (targetType === "content") {
    const content = await db
      .prepare("SELECT author_id FROM content WHERE id = ?")
      .bind(targetId)
      .first<{ author_id: string }>();
    if (content) {
      await updateUserKarma(
        db,
        content.author_id,
        -Math.sign(existing.vote_value)
      );
    }
  }
}

// Session functions
export async function createSession(
  db: D1Database,
  userId: string,
  sessionId?: string
): Promise<Session> {
  const id = sessionId || generateId();
  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30; // 30 days

  await db
    .prepare(
      `
    INSERT INTO sessions (id, user_id, expires_at)
    VALUES (?, ?, ?)
  `
    )
    .bind(id, userId, expiresAt)
    .run();

  return {
    id,
    user_id: userId,
    expires_at: expiresAt,
    created_at: Math.floor(Date.now() / 1000),
  };
}

export async function getSession(
  db: D1Database,
  sessionId: string
): Promise<Session | null> {
  const session = await db
    .prepare("SELECT * FROM sessions WHERE id = ?")
    .bind(sessionId)
    .first<Session>();
  if (!session) {
    return null;
  }

  // Check if expired
  if (session.expires_at < Math.floor(Date.now() / 1000)) {
    await db.prepare("DELETE FROM sessions WHERE id = ?").bind(sessionId).run();
    return null;
  }

  return session;
}

export async function deleteSession(
  db: D1Database,
  sessionId: string
): Promise<void> {
  await db.prepare("DELETE FROM sessions WHERE id = ?").bind(sessionId).run();
}

// Cron: Recover karma for users below 0
export async function recoverNegativeKarma(db: D1Database): Promise<void> {
  await db.prepare("UPDATE users SET karma = karma + 1 WHERE karma < 0").run();
}
