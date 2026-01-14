import type { FC, PropsWithChildren } from "hono/jsx";
import type { User } from "../lib/types";

export const Layout: FC<
  PropsWithChildren<{
    title: string;
    user: User | null;
    currentPath: string;
  }>
> = ({ title, user, currentPath, children }) => {
  return (
    <html lang="en">
      <head>
        <meta charset="UTF-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1.0" />
        <title>{title} - TheStartup</title>
        <link rel="stylesheet" href="/styles.css" />
        <script src="https://platform.twitter.com/widgets.js" async></script>
      </head>
      <body>
        <header class="header">
          <div class="header-content">
            <a href="/recent" class="logo">
              TheStartup
            </a>
            <nav class="nav">
              <a
                href="/recent"
                class={currentPath === "/recent" ? "active" : ""}
              >
                Recent
              </a>
              <a href="/top" class={currentPath === "/top" ? "active" : ""}>
                Top
              </a>
              <a
                href="/accepted"
                class={currentPath === "/accepted" ? "active" : ""}
              >
                Accepted
              </a>
              {(user?.is_admin || user?.is_vip) && (
                <a
                  href="/rejected"
                  class={currentPath === "/rejected" ? "active" : ""}
                >
                  Rejected
                </a>
              )}
            </nav>
            <div class="auth-section">
              {user ? (
                <UserMenu user={user} />
              ) : (
                <div class="login-buttons">
                  <a href="/auth/twitch" class="btn btn-twitch">
                    Login with Twitch
                  </a>
                  <a href="/auth/youtube" class="btn btn-youtube">
                    Login with YouTube
                  </a>
                </div>
              )}
            </div>
          </div>
        </header>
        <main class="main">{children}</main>
        <footer class="footer">
          <p>
            &copy; 2026 TheStartup - A place for the community to submit content
          </p>
        </footer>
      </body>
    </html>
  );
};

const UserMenu: FC<{ user: User }> = ({ user }) => {
  const badge = getMembershipBadge(user);

  return (
    <div class="user-menu">
      <button class="user-menu-button" onclick="toggleUserMenu()">
        <img
          src={user.profile_icon || "/default-avatar.png"}
          alt={user.display_name}
          class="user-avatar"
        />
        <span class="user-name">{user.display_name}</span>
        {badge && (
          <span class={`badge badge-${badge.type}`}>{badge.label}</span>
        )}
        <span class="dropdown-arrow">&#9662;</span>
      </button>
      <div class="user-dropdown" id="userDropdown">
        <a href="/user">Profile</a>
        <a href="/auth/logout">Logout</a>
      </div>
      <script
        dangerouslySetInnerHTML={{
          __html: `
        function toggleUserMenu() {
          document.getElementById('userDropdown').classList.toggle('show');
        }
        document.addEventListener('click', function(e) {
          if (!e.target.closest('.user-menu')) {
            document.getElementById('userDropdown')?.classList.remove('show');
          }
        });
      `,
        }}
      />
    </div>
  );
};

function getMembershipBadge(
  user: User
): { type: string; label: string } | null {
  if (!user.membership_tier) {
    return null;
  }

  switch (user.membership_tier) {
    case "prime":
      return { type: "prime", label: "Prime" };
    case "t1":
      return { type: "t1", label: "T1" };
    case "t2":
      return { type: "t2", label: "T2" };
    case "t3":
      return { type: "t3", label: "T3" };
    case "youtube_member":
      return { type: "youtube", label: "Member" };
    default:
      return null;
  }
}

export default Layout;
