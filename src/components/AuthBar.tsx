import { useEffect, useState } from "react";
import { fetchAvatarObjectUrl, isAuthApiEnabled } from "../lib/auth/api";
import { isLocalDevSession, type AuthUser } from "../lib/auth/session";
import { useChatsUnreadCount } from "../lib/chats/useChatsUnreadCount";
import { Icon } from "./Icon";

type Props = {
  user: AuthUser;
  onProfile: () => void;
  onChats: () => void;
  onHome?: () => void;
  onSearch?: () => void;
  onBrowseLibrary?: () => void;
  onCatalog?: () => void;
  /** The nav button for the page on screen; it is drawn filled and marked aria-current. */
  active?: HeaderNav;
};

export type HeaderNav = "home" | "search" | "browse" | "catalog";

function navButtonProps(nav: HeaderNav, active: HeaderNav | undefined) {
  const current = nav === active;
  return {
    className: `button ghost auth-nav-button${current ? " is-current" : ""}`,
    "aria-current": current ? ("page" as const) : undefined,
  };
}

function useAccountAvatar(user: AuthUser): string | null {
  const live = isAuthApiEnabled() && !isLocalDevSession();
  const [src, setSrc] = useState<string | null>(null);

  useEffect(() => {
    if (!live || !user.avatarAt) {
      setSrc(null);
      return;
    }
    let url: string | null = null;
    let cancelled = false;
    void fetchAvatarObjectUrl(user.id).then((next) => {
      if (cancelled) {
        if (next) URL.revokeObjectURL(next);
        return;
      }
      url = next;
      setSrc(next);
    });
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [live, user.avatarAt, user.id]);

  return src;
}

export function AuthBar({
  user,
  onProfile,
  onChats,
  onHome,
  onSearch,
  onBrowseLibrary,
  onCatalog,
  active,
}: Props) {
  const unread = useChatsUnreadCount();
  const chatsLabel = `Chats, ${unread} unread`;
  const hasTools = Boolean(onHome || onSearch || onBrowseLibrary || onCatalog);
  const avatarSrc = useAccountAvatar(user);
  const accountLabel = user.displayName ?? user.email;

  return (
    <>
      <div className="auth-bar-account">
        <button
          type="button"
          className="button ghost auth-nav-button inbox-notify"
          aria-label={chatsLabel}
          title={chatsLabel}
          onClick={onChats}
        >
          <Icon name="chats" />
          <span className="nav-label">Chats</span>
          {unread > 0 ? <span className="inbox-notify-badge">{unread}</span> : null}
        </button>
        <button
          type="button"
          className="button ghost auth-user-button"
          title={`${user.email} — open profile`}
          aria-label={`${accountLabel}, open profile`}
          onClick={onProfile}
        >
          {avatarSrc ? (
            <img className="auth-user-avatar" src={avatarSrc} alt="" />
          ) : (
            <Icon name="profile" />
          )}
          <span className="auth-user-name">{accountLabel}</span>
        </button>
      </div>
      {hasTools ? (
        <nav className="auth-bar-tools" aria-label="Library">
          {onHome ? (
            <button type="button" {...navButtonProps("home", active)} aria-label="Home" onClick={onHome}>
              <Icon name="home" />
              <span className="nav-label">Home</span>
            </button>
          ) : null}
          {onSearch ? (
            <button type="button" {...navButtonProps("search", active)} aria-label="Search" onClick={onSearch}>
              <Icon name="search" />
              <span className="nav-label">Search</span>
            </button>
          ) : null}
          {onBrowseLibrary ? (
            <button
              type="button"
              {...navButtonProps("browse", active)}
              aria-label="Browse full library"
              onClick={onBrowseLibrary}
            >
              <Icon name="library" />
              <span className="nav-label">Browse full library</span>
            </button>
          ) : null}
          {onCatalog ? (
            <button type="button" {...navButtonProps("catalog", active)} aria-label="Catalog" onClick={onCatalog}>
              <Icon name="catalog" />
              <span className="nav-label">Catalog</span>
            </button>
          ) : null}
        </nav>
      ) : null}
    </>
  );
}
