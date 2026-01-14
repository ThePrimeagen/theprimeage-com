import type { FC } from "hono/jsx";
import { isAdminOrMod, type ContentWithAuthor, type User } from "../lib/types";

export const ContentList: FC<{
  contents: ContentWithAuthor[];
  user: User | null;
  pageTitle: string;
  showSubmitButton?: boolean;
}> = ({ contents, user, pageTitle, showSubmitButton }) => {
  const canSubmit = user && user.karma >= -100;

  return (
    <div class="content-list-page">
      <div class="page-header">
        <h1>{pageTitle}</h1>
        {showSubmitButton && user && canSubmit && (
          <button class="btn btn-primary" onclick="showSubmitModal()">
            Submit Content
          </button>
        )}
        {showSubmitButton && user && !canSubmit && (
          <span class="karma-warning">
            You need at least -100 karma to submit content
          </span>
        )}
        {showSubmitButton && !user && (
          <span class="login-prompt">Login to submit content</span>
        )}
      </div>

      {contents.length === 0 ? (
        <div class="empty-state">
          <p>No content yet. Be the first to submit!</p>
        </div>
      ) : (
        <div class="content-list">
          {contents.map((content) => (
            <ContentCard key={content.id} content={content} user={user} />
          ))}
        </div>
      )}

      {showSubmitButton && user && canSubmit && <SubmitModal />}
    </div>
  );
};

const ContentCard: FC<{ content: ContentWithAuthor; user: User | null }> = ({
  content,
  user,
}) => {
  const score = content.likes - content.dislikes;
  const isAdmin = isAdminOrMod(user);

  return (
    <article class={`content-card status-${content.status}`}>
      <div class="content-votes">
        <button
          class="vote-btn vote-up"
          onclick={
            user
              ? `vote('${content.id}', 'content', 'up')`
              : "showLoginPrompt()"
          }
          title="Upvote"
        >
          &#9650;
        </button>
        <span
          class={`vote-score ${score > 0 ? "positive" : score < 0 ? "negative" : ""}`}
        >
          {score}
        </span>
        <button
          class="vote-btn vote-down"
          onclick={
            user
              ? `vote('${content.id}', 'content', 'down')`
              : "showLoginPrompt()"
          }
          title="Downvote"
        >
          &#9660;
        </button>
      </div>

      <div class="content-main">
        <div class="content-header">
          <a
            href={`/content/${content.id}`}
            class={`content-title ${content.status === "rejected" ? "strikethrough" : ""}`}
          >
            {content.status === "accepted" && (
              <span class="status-icon accepted">&#10003;</span>
            )}
            {content.title}
          </a>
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

        <div class="content-meta">
          <span class="author">
            <img
              src={content.author_profile_icon || "/default-avatar.png"}
              alt=""
              class="author-avatar"
            />
            {content.author_display_name}
          </span>
          <span class="separator">|</span>
          <span class="comments-count" title="Comments">
            &#128172; {content.comment_count}
          </span>
          <span class="separator">|</span>
          <span class="timestamp">{formatTime(content.created_at)}</span>
        </div>

        <div class="content-embed-preview">
          {content.status !== "rejected" && (
            <ContentEmbed
              type={content.content_type}
              contentId={content.content_id}
            />
          )}
          {content.status === "rejected" && (
            <div class="rejected-notice">
              <p>This content has been rejected.</p>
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
    </article>
  );
};

const ContentEmbed: FC<{ type: string; contentId: string }> = ({
  type,
  contentId,
}) => {
  if (type === "twitter") {
    return (
      <div class="twitter-embed" data-tweet-id={contentId}>
        <blockquote class="twitter-tweet">
          <a href={`https://twitter.com/i/status/${contentId}`}>
            Loading tweet...
          </a>
        </blockquote>
      </div>
    );
  }

  if (type === "youtube") {
    return (
      <div class="youtube-embed">
        <iframe
          width="560"
          height="315"
          src={`https://www.youtube.com/embed/${contentId}`}
          title="YouTube video player"
          frameborder="0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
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

function formatTime(timestamp: number): string {
  const date = new Date(timestamp * 1000);
  const now = new Date();
  const diff = now.getTime() - date.getTime();

  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);

  if (minutes < 1) {
    return "just now";
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }
  if (hours < 24) {
    return `${hours}h ago`;
  }
  if (days < 7) {
    return `${days}d ago`;
  }

  return date.toLocaleDateString();
}

const SubmitModal: FC = () => {
  return (
    <>
      <div class="modal-overlay" id="submitModal" onclick="hideSubmitModal()">
        <div class="modal" onclick="event.stopPropagation()">
          <div class="modal-header">
            <h2>Submit Content</h2>
            <button class="modal-close" onclick="hideSubmitModal()">
              &times;
            </button>
          </div>
          <form class="submit-form" onsubmit="submitContent(event)">
            <div class="form-group">
              <label for="contentUrl">Twitter/YouTube URL</label>
              <input
                type="url"
                id="contentUrl"
                name="url"
                placeholder="https://twitter.com/... or https://youtube.com/..."
                required
              />
            </div>
            <div class="form-group">
              <label for="contentTitle">Title</label>
              <input
                type="text"
                id="contentTitle"
                name="title"
                placeholder="Give your submission a title"
                required
                maxLength={200}
              />
            </div>
            <div class="form-actions">
              <button
                type="button"
                class="btn btn-secondary"
                onclick="hideSubmitModal()"
              >
                Cancel
              </button>
              <button type="submit" class="btn btn-primary">
                Submit
              </button>
            </div>
          </form>
        </div>
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html: `
        function showSubmitModal() {
          document.getElementById('submitModal').classList.add('show');
        }
        function hideSubmitModal() {
          document.getElementById('submitModal').classList.remove('show');
        }
        async function submitContent(e) {
          e.preventDefault();
          const url = document.getElementById('contentUrl').value;
          const title = document.getElementById('contentTitle').value;
          
          try {
            const response = await fetch('/api/content', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ url, title })
            });
            
            const data = await response.json();
            if (data.success) {
              window.location.reload();
            } else {
              alert(data.error || 'Failed to submit content');
            }
          } catch (err) {
            alert('Failed to submit content');
          }
        }
      `,
        }}
      />
    </>
  );
};

export default ContentList;
