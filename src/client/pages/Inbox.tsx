import { useCallback, useEffect, useRef, useState } from "react";
import type { AddressDTO, EmailListItem, Folder } from "../../shared/types";
import { api } from "../api";
import { useEvents } from "../useEvents";
import { Sidebar } from "../components/Sidebar";
import { MessageList } from "../components/MessageList";
import { MessageView } from "../components/MessageView";

export function Inbox() {
  const [folder, setFolder] = useState<Folder>("inbox");
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [starredOnly, setStarredOnly] = useState(false);
  const [addressId, setAddressId] = useState<number | null>(null);
  const [addresses, setAddresses] = useState<AddressDTO[]>([]);
  const [q, setQ] = useState("");
  const [search, setSearch] = useState("");

  const [emails, setEmails] = useState<EmailListItem[]>([]);
  const [cursor, setCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  useEffect(() => {
    api.addresses().then((r) => setAddresses(r.addresses)).catch(() => {});
  }, []);

  const load = useCallback(
    async (reset: boolean) => {
      setLoading(true);
      try {
        const r = await api.listEmails({
          folder,
          unread: unreadOnly,
          starred: starredOnly,
          q: search || undefined,
          addressId,
          cursor: reset ? null : cursor,
        });
        setEmails((prev) => (reset ? r.emails : [...prev, ...r.emails]));
        setCursor(r.cursor);
      } finally {
        setLoading(false);
      }
    },
    [folder, unreadOnly, starredOnly, search, addressId, cursor],
  );

  // Reload from scratch whenever filters change.
  const loadRef = useRef(load);
  loadRef.current = load;
  useEffect(() => {
    setSelectedId(null);
    loadRef.current(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folder, unreadOnly, starredOnly, search, addressId]);

  // Live updates: when new mail arrives, refresh the list from the top while
  // keeping the current selection and filters.
  useEvents(() => loadRef.current(true));

  return (
    <div className="flex h-full bg-canvas text-fg">
      <Sidebar
        folder={folder}
        setFolder={setFolder}
        unreadOnly={unreadOnly}
        setUnreadOnly={setUnreadOnly}
        starredOnly={starredOnly}
        setStarredOnly={setStarredOnly}
        addresses={addresses}
        addressId={addressId}
        setAddressId={setAddressId}
      />
      <main className="flex min-w-0 flex-1 flex-col">
        <div className="border-b border-line px-4 py-2.5">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSearch(q.trim());
            }}
          >
            <div className="relative max-w-xl">
              <svg
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <circle cx="11" cy="11" r="7" />
                <path d="m21 21-4.3-4.3" />
              </svg>
              <input
                className="w-full rounded-full border border-line bg-surface-2 py-2 pl-10 pr-4 text-sm outline-none placeholder:text-muted focus:border-accent"
                placeholder="Search subject, sender…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
            </div>
          </form>
        </div>
        <div className="flex min-h-0 flex-1">
          <div
            className={`w-[380px] flex-shrink-0 overflow-auto border-r border-line max-md:w-full ${
              selectedId ? "max-md:hidden" : ""
            }`}
          >
            <MessageList
              emails={emails}
              selectedId={selectedId}
              onSelect={setSelectedId}
              onLoadMore={() => loadRef.current(false)}
              hasMore={cursor !== null}
              loading={loading}
            />
          </div>
          <div className="min-w-0 flex-1 overflow-auto bg-surface">
            {selectedId ? (
              <MessageView
                id={selectedId}
                onChanged={() => loadRef.current(true)}
                onClosed={() => setSelectedId(null)}
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center text-muted">
                <svg className="mb-3 h-12 w-12 opacity-40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <rect x="3" y="5" width="18" height="14" rx="2" />
                  <path d="m3 7 9 6 9-6" />
                </svg>
                Select a message
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
