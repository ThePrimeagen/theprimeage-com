import type { FC } from "hono/jsx";
import type { User } from "../lib/types";

export const UserPage: FC<{ user: User }> = ({ user }) => {
  const membershipLabel = getMembershipLabel(user.membership_tier);

  return (
    <div class="user-page">
      <div class="user-profile">
        <div class="user-avatar-large">
          <img
            src={user.profile_icon || "/default-avatar.png"}
            alt={user.display_name}
          />
        </div>

        <div class="user-info">
          <h1>{user.display_name}</h1>

          <div class="user-badges">
            {user.is_admin === 1 && (
              <span class="badge badge-admin">Admin</span>
            )}
            {user.is_vip === 1 && <span class="badge badge-vip">VIP</span>}
            {membershipLabel && (
              <span class={`badge badge-${user.membership_tier}`}>
                {membershipLabel}
              </span>
            )}
          </div>

          <div class="user-provider">
            <span class={`provider-icon ${user.provider}`}></span>
            Connected via {user.provider === "twitch" ? "Twitch" : "YouTube"}
          </div>
        </div>
      </div>

      <div class="user-stats">
        <h2>Stats</h2>

        <div class="stats-grid">
          <div class="stat-card">
            <div class="stat-value">{user.karma}</div>
            <div class="stat-label">Prime Points (PPs)</div>
          </div>

          <div class="stat-card">
            <div class="stat-value">{user.total_posts}</div>
            <div class="stat-label">Total Posts</div>
          </div>

          <div class="stat-card stat-accepted">
            <div class="stat-value">{user.accepted_posts}</div>
            <div class="stat-label">Accepted Posts</div>
          </div>

          <div class="stat-card stat-rejected">
            <div class="stat-value">{user.rejected_posts}</div>
            <div class="stat-label">Rejected Posts</div>
          </div>
        </div>
      </div>

      <div class="user-membership">
        <h2>Membership Status</h2>

        {user.membership_tier ? (
          <div class="membership-info">
            <p class="membership-status">
              <strong>{membershipLabel}</strong> subscriber
            </p>
            {user.membership_expires_at && (
              <p class="membership-expires">
                Expires:{" "}
                {new Date(
                  user.membership_expires_at * 1000
                ).toLocaleDateString()}
              </p>
            )}
            <div class="vote-power">
              <p>
                Your vote power: <strong>{getVotePower(user)}</strong>
              </p>
              <ul>
                <li>Base vote: 1</li>
                <li>
                  Subscription bonus: +
                  {getSubscriptionBonus(user.membership_tier)}
                </li>
                <li>Karma bonus: +{getKarmaBonus(user.karma)}</li>
              </ul>
            </div>
          </div>
        ) : (
          <div class="membership-info">
            <p>You are not currently subscribed to ThePrimeagen.</p>
            <p>
              Subscribe on{" "}
              <a href="https://twitch.tv/ThePrimeagen" target="_blank">
                Twitch
              </a>{" "}
              or{" "}
              <a href="https://youtube.com/@ThePrimeagen" target="_blank">
                YouTube
              </a>{" "}
              to boost your vote power!
            </p>
            <div class="vote-power">
              <p>
                Your vote power: <strong>{getVotePower(user)}</strong>
              </p>
              <ul>
                <li>Base vote: 1</li>
                <li>Subscription bonus: +0</li>
                <li>Karma bonus: +{getKarmaBonus(user.karma)}</li>
              </ul>
            </div>
          </div>
        )}
      </div>

      <div class="karma-explanation">
        <h2>How Karma Works</h2>
        <ul>
          <li>
            Post accepted by ThePrimeagen:{" "}
            <span class="positive">+50 karma</span>
          </li>
          <li>
            Post rejected by ThePrimeagen:{" "}
            <span class="negative">-50 karma</span>
          </li>
          <li>
            Each upvote on your posts: <span class="positive">+1 karma</span>
          </li>
          <li>
            Each downvote on your posts: <span class="negative">-1 karma</span>
          </li>
          <li>If karma is below 0, you gain +1 karma each day automatically</li>
          <li>You cannot post new content if karma is below -100</li>
        </ul>
      </div>

      <div class="member-joined">
        <p>
          Member since: {new Date(user.created_at * 1000).toLocaleDateString()}
        </p>
      </div>
    </div>
  );
};

function getMembershipLabel(tier: string | null): string | null {
  switch (tier) {
    case "prime":
      return "Twitch Prime";
    case "t1":
      return "Tier 1";
    case "t2":
      return "Tier 2";
    case "t3":
      return "Tier 3";
    case "youtube_member":
      return "YouTube Member";
    default:
      return null;
  }
}

function getSubscriptionBonus(tier: string | null): number {
  switch (tier) {
    case "prime":
    case "t1":
    case "youtube_member":
      return 1;
    case "t2":
      return 3;
    case "t3":
      return 9;
    default:
      return 0;
  }
}

function getKarmaBonus(karma: number): number {
  if (karma >= 10000) {
    return 10;
  }
  if (karma >= 1000) {
    return 5;
  }
  if (karma >= 500) {
    return 2;
  }
  if (karma >= 100) {
    return 1;
  }
  return 0;
}

function getVotePower(user: User): number {
  let power = 1;

  switch (user.membership_tier) {
    case "prime":
    case "t1":
    case "youtube_member":
      power = 2;
      break;
    case "t2":
      power = 4;
      break;
    case "t3":
      power = 10;
      break;
  }

  power += getKarmaBonus(user.karma);
  return power;
}

export default UserPage;
