import type { EmailListItem } from "../../shared/types";

interface Props {
  emails: EmailListItem[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onLoadMore: () => void;
  hasMore: boolean;
  loading: boolean;
}

function fmtDate(iso: string): string {
  // Stored as "YYYY-MM-DD HH:MM:SS" (UTC). Render compactly.
  const d = new Date(iso.replace(" ", "T") + "Z");
  if (isNaN(d.getTime())) return iso;
  const now = new Date();
  const sameDay = d.toDateString() === now.toDateString();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export function MessageList(p: Props) {
  if (!p.loading && p.emails.length === 0) {
    return <div className="p-8 text-center text-sm text-muted">No messages</div>;
  }
  return (
    <div className="flex flex-col">
      {p.emails.map((e) => {
        const unread = !e.is_read;
        const selected = p.selectedId === e.id;
        return (
          <button
            key={e.id}
            onClick={() => p.onSelect(e.id)}
            className={`flex flex-col gap-0.5 border-b border-line px-4 py-3 text-left transition-colors ${
              selected ? "bg-accent/10" : "hover:bg-surface-2"
            } ${unread ? "bg-surface" : ""}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className={`flex min-w-0 items-center gap-2 ${unread ? "font-bold text-fg" : "text-fg/90"}`}
              >
                {unread && <span className="h-2 w-2 flex-shrink-0 rounded-full bg-accent" />}
                <span className="truncate">{e.from_name || e.from_address || "(unknown)"}</span>
              </span>
              <span className="flex-shrink-0 text-xs text-muted">{fmtDate(e.received_at)}</span>
            </div>
            <div className={`flex items-center gap-1 truncate ${unread ? "font-semibold" : ""}`}>
              {e.is_starred ? <span className="text-yellow-500">★</span> : null}
              <span className="truncate">{e.subject || "(no subject)"}</span>
              {e.has_attachments ? <span className="text-muted">📎</span> : null}
            </div>
            <div className="truncate text-xs text-muted">{e.snippet}</div>
          </button>
        );
      })}
      {p.hasMore && (
        <button
          className="m-3 rounded-md bg-surface-2 py-2 text-sm text-fg hover:opacity-80 disabled:opacity-60"
          onClick={p.onLoadMore}
          disabled={p.loading}
        >
          {p.loading ? "Loading…" : "Load more"}
        </button>
      )}
    </div>
  );
}
