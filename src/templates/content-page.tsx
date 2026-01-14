import type { FC } from "hono/jsx";
import {
  isAdminOrMod,
  type ContentWithAuthor,
  type CommentWithAuthor,
  type User,
} from "../lib/types";

export const ContentPage: FC<{
  content: ContentWithAuthor;
  comments: CommentWithAuthor[];
  user: User | null;
}> = ({ content, comments, user }) => {
  const score = content.likes - content.dislikes;
  const isAdmin = isAdminOrMod(user);

  return (
    <div class="content-page">
      <div class="content-detail">
        <div class="content-header-detail">
          <h1 class={content.status === "rejected" ? "strikethrough" : ""}>
            {content.status === "accepted" && (
              <span class="status-icon accepted">&#10003;</span>
            )}
            {content.title}
          </h1>

          {isAdmin && (
            <select
              class="status-dropdown"
              onchange={`updateStatus('${content.id}', this.value)`}
              value={content.status}
            >
              <option value="none" selected={content.status === "none"}>
                None
              </option>
              <option value="accepted" selected={content.status === "accepted"}>
                Accepted
              </option>
              <option value="rejected" selected={content.status === "rejected"}>
                Rejected
              </option>
            </select>
          )}
        </div>

        <div class="content-meta-detail">
          <span class="author">
            Posted by{" "}
            <img
              src={content.author_profile_icon || "/default-avatar.png"}
              alt=""
              class="author-avatar"
            />
            {content.author_display_name}
          </span>
          <span class="timestamp">{formatDate(content.created_at)}</span>
        </div>

        <div class="content-votes-detail">
          <button
            class="vote-btn vote-up"
            onclick={
              user
                ? `vote('${content.id}', 'content', 'up')`
                : "showLoginPrompt()"
            }
            title="Upvote"
          >
            &#9650; {content.likes}
          </button>
          <button
            class="vote-btn vote-down"
            onclick={
              user
                ? `vote('${content.id}', 'content', 'down')`
                : "showLoginPrompt()"
            }
            title="Downvote"
          >
            &#9660; {content.dislikes}
          </button>
          <span
            class={`vote-score ${score > 0 ? "positive" : score < 0 ? "negative" : ""}`}
          >
            Score: {score}
          </span>
        </div>

        <div class="content-embed-large">
          {content.status !== "rejected" ? (
            <ContentEmbedLarge
              type={content.content_type}
              contentId={content.content_id}
            />
          ) : (
            <div class="rejected-notice-large">
              <p>This content has been rejected by the moderation team.</p>
              <a
                href={getContentUrl(content.content_type, content.content_id)}
                target="_blank"
                rel="noopener"
              >
                View original content
              </a>
            </div>
          )}
        </div>
      </div>

      <div class="comments-section">
        <h2>Comments ({comments.length})</h2>

        {user ? (
          <form class="comment-form" onsubmit="submitComment(event)">
            <textarea
              id="commentText"
              name="text"
              placeholder="Add a comment..."
              required
              maxLength={2000}
            ></textarea>
            <button type="submit" class="btn btn-primary">
              Post Comment
            </button>
          </form>
        ) : (
          <div class="login-to-comment">
            <p>Login to leave a comment</p>
          </div>
        )}

        <div class="comments-list">
          {comments.length === 0 ? (
            <p class="no-comments">No comments yet. Be the first!</p>
          ) : (
            comments.map((comment) => (
              <CommentCard key={comment.id} comment={comment} user={user} />
            ))
          )}
        </div>
      </div>

      <script
        dangerouslySetInnerHTML={{
          __html: `
        async function submitComment(e) {
          e.preventDefault();
          const text = document.getElementById('commentText').value;
          
          try {
            const response = await fetch('/api/comments', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ 
                content_id: '${content.id}', 
                text 
              })
            });
            
            const data = await response.json();
            if (data.success) {
              window.location.reload();
            } else {
              alert(data.error || 'Failed to post comment');
            }
          } catch (err) {
            alert('Failed to post comment');
          }
        }
      `,
        }}
      />
    </div>
  );
};

const CommentCard: FC<{ comment: CommentWithAuthor; user: User | null }> = ({
  comment,
  user,
}) => {
  return (
    <div class="comment-card">
      <div class="comment-header">
        <img
          src={comment.author_profile_icon || "/default-avatar.png"}
          alt=""
          class="author-avatar"
        />
        <span class="comment-author">{comment.author_display_name}</span>
        <span class="comment-time">{formatDate(comment.created_at)}</span>
      </div>
      <div class="comment-text">{comment.text}</div>
      <div class="comment-actions">
        <button
          class="vote-btn vote-up"
          onclick={
            user
              ? `vote('${comment.id}', 'comment', 'up')`
              : "showLoginPrompt()"
          }
        >
          &#9650; {comment.likes}
        </button>
        <button
          class="vote-btn vote-down"
          onclick={
            user
              ? `vote('${comment.id}', 'comment', 'down')`
              : "showLoginPrompt()"
          }
        >
          &#9660; {comment.dislikes}
        </button>
      </div>
    </div>
  );
};

const ContentEmbedLarge: FC<{ type: string; contentId: string }> = ({
  type,
  contentId,
}) => {
  if (type === "twitter") {
    return (
      <div class="twitter-embed-large" data-tweet-id={contentId}>
        <blockquote class="twitter-tweet" data-conversation="none">
          <a href={`https://twitter.com/i/status/${contentId}`}>
            Loading tweet...
          </a>
        </blockquote>
      </div>
    );
  }

  if (type === "youtube") {
    return (
      <div class="youtube-embed-large">
        <iframe
          width="100%"
          height="500"
          src={`https://www.youtube.com/embed/${contentId}`}
          title="YouTube video player"
          frameborder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowfullscreen
        ></iframe>
      </div>
    );
  }

  return null;
};

function getContentUrl(type: string, contentId: string): string {
  if (type === "twitter") {
    return `https://twitter.com/i/status/${contentId}`;
  }
  if (type === "youtube") {
    return `https://www.youtube.com/watch?v=${contentId}`;
  }
  return "#";
}

function formatDate(timestamp: number): string {
  return new Date(timestamp * 1000).toLocaleString();
}

export default ContentPage;
