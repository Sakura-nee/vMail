import { Link } from "react-router-dom";
import type { AddressDTO, Folder } from "../../shared/types";
import { useAuth } from "../auth";
import { useTheme } from "../theme";

interface Props {
  folder: Folder;
  setFolder: (f: Folder) => void;
  unreadOnly: boolean;
  setUnreadOnly: (v: boolean) => void;
  starredOnly: boolean;
  setStarredOnly: (v: boolean) => void;
  addresses: AddressDTO[];
  addressId: number | null;
  setAddressId: (id: number | null) => void;
}

function NavButton({
  active,
  onClick,
  icon,
  children,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-3 rounded-full px-4 py-2 text-left text-sm font-medium transition-colors ${
        active ? "bg-accent/15 text-accent" : "text-fg hover:bg-surface-2"
      }`}
    >
      {icon}
      <span className="max-md:hidden">{children}</span>
    </button>
  );
}

export function Sidebar(p: Props) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();

  return (
    <aside className="flex w-60 flex-shrink-0 flex-col gap-4 border-r border-line bg-surface px-3 py-4 max-md:w-16">
      <div className="flex items-center gap-2 px-2 text-lg font-bold">
        <svg className="h-6 w-6 text-accent" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="m3 7 9 6 9-6" />
        </svg>
        <span className="max-md:hidden">vMail</span>
      </div>

      <nav className="flex flex-col gap-1">
        <NavButton
          active={p.folder === "inbox"}
          onClick={() => p.setFolder("inbox")}
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M22 12h-6l-2 3h-4l-2-3H2" />
              <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
            </svg>
          }
        >
          Inbox
        </NavButton>
        <NavButton
          active={p.folder === "trash"}
          onClick={() => p.setFolder("trash")}
          icon={
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
            </svg>
          }
        >
          Trash
        </NavButton>
      </nav>

      <div className="flex flex-col gap-1.5 px-1 max-md:hidden">
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            className="accent-accent"
            checked={p.unreadOnly}
            onChange={(e) => p.setUnreadOnly(e.target.checked)}
          />
          Unread only
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-muted">
          <input
            type="checkbox"
            className="accent-accent"
            checked={p.starredOnly}
            onChange={(e) => p.setStarredOnly(e.target.checked)}
          />
          Starred only
        </label>
      </div>

      <div className="flex min-h-0 flex-col gap-0.5 overflow-auto max-md:hidden">
        <div className="mb-1 px-2 text-xs font-semibold uppercase tracking-wide text-muted">Addresses</div>
        <button
          className={`truncate rounded-md px-2 py-1.5 text-left text-sm ${
            p.addressId === null ? "bg-surface-2 text-fg" : "text-muted hover:bg-surface-2"
          }`}
          onClick={() => p.setAddressId(null)}
        >
          All
        </button>
        {p.addresses.map((a) => (
          <button
            key={a.id}
            className={`truncate rounded-md px-2 py-1.5 text-left text-sm ${
              p.addressId === a.id ? "bg-surface-2 text-fg" : "text-muted hover:bg-surface-2"
            }`}
            onClick={() => p.setAddressId(a.id)}
            title={a.address}
          >
            {a.label || a.address}
          </button>
        ))}
      </div>

      <div className="mt-auto flex flex-col gap-2 px-1">
        <button
          onClick={toggle}
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm text-muted hover:bg-surface-2"
          title="Toggle theme"
        >
          {theme === "dark" ? (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
            </svg>
          ) : (
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
            </svg>
          )}
          <span className="max-md:hidden">{theme === "dark" ? "Light mode" : "Dark mode"}</span>
        </button>
        <Link
          to="/settings"
          className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-muted hover:bg-surface-2"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <span className="max-md:hidden">Settings</span>
        </Link>
        <div className="flex items-center justify-between gap-2 border-t border-line pt-2 max-md:hidden">
          <span className="truncate text-xs text-muted" title={user?.username}>
            {user?.username}
          </span>
          <button onClick={() => logout()} className="text-xs text-accent hover:underline">
            Log out
          </button>
        </div>
      </div>
    </aside>
  );
}
