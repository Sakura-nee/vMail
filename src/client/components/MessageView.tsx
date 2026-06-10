import { useEffect, useMemo, useState } from "react";
import type { EmailDetail } from "../../shared/types";
import { api } from "../api";

interface Props {
  id: number;
  onChanged: () => void;
  onClosed: () => void;
}

function fmtFull(iso: string): string {
  const d = new Date(iso.replace(" ", "T") + "Z");
  return isNaN(d.getTime()) ? iso : d.toLocaleString();
}

function fmtSize(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Wrap message HTML in a full document whose <base target="_blank"> makes every
// link open in a new tab instead of navigating inside the sandboxed iframe.
function wrapHtml(inner: string): string {
  return `<!doctype html><html><head><meta charset="utf-8"><base target="_blank"><style>
    html,body{margin:0;padding:12px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1f2328;background:#fff;word-break:break-word}
    img{max-width:100%;height:auto}a{color:#2563eb}
  </style></head><body>${inner}</body></html>`;
}

// Plain-text fallback: escape, then linkify bare URLs to open in a new tab.
function wrapText(text: string): string {
  const escaped = escapeHtml(text);
  const linked = escaped.replace(
    /(https?:\/\/[^\s<]+)/g,
    (url) => `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`,
  );
  return wrapHtml(`<pre style="white-space:pre-wrap;font-family:inherit;margin:0">${linked}</pre>`);
}

export function MessageView({ id, onChanged, onClosed }: Props) {
  const [email, setEmail] = useState<EmailDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setEmail(null);
    setError(null);
    api
      .getEmail(id)
      .then((r) => {
        if (active) {
          setEmail(r.email);
          onChanged(); // refresh list (read state may have changed)
        }
      })
      .catch((e) => active && setError(e.message ?? "failed to load"));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const srcDoc = useMemo(() => {
    if (!email) return "";
    if (email.html) return wrapHtml(email.html);
    return wrapText(email.text || "(empty message)");
  }, [email]);

  if (error) return <div className="flex h-full items-center justify-center text-muted">{error}</div>;
  if (!email) return <div className="flex h-full items-center justify-center text-muted">Loading…</div>;

  async function toggleStar() {
    if (!email) return;
    await api.patchEmail(email.id, { is_starred: !email.is_starred });
    setEmail({ ...email, is_starred: email.is_starred ? 0 : 1 });
    onChanged();
  }

  async function trashOrPurge() {
    if (!email) return;
    if (email.folder === "trash") {
      if (!confirm("Permanently delete this email?")) return;
      await api.deleteEmail(email.id, true);
    } else {
      await api.deleteEmail(email.id, false);
    }
    onChanged();
    onClosed();
  }

  const toolBtn =
    "flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-muted transition-colors hover:bg-surface-2 hover:text-fg";

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-1 border-b border-line px-3 py-2">
        <button className={toolBtn} onClick={onClosed}>
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5m7-7-7 7 7 7" />
          </svg>
          Back
        </button>
        <div className="flex-1" />
        <button className={toolBtn} onClick={toggleStar}>
          <span className={email.is_starred ? "text-yellow-500" : ""}>{email.is_starred ? "★" : "☆"}</span>
          {email.is_starred ? "Starred" : "Star"}
        </button>
        <a className={toolBtn} href={api.rawUrl(email.id)} target="_blank" rel="noopener noreferrer">
          View original
        </a>
        <button
          className="flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm text-danger transition-colors hover:bg-danger/10"
          onClick={trashOrPurge}
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 6h18M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2m2 0v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
          </svg>
          {email.folder === "trash" ? "Delete forever" : "Trash"}
        </button>
      </div>

      <div className="border-b border-line px-5 py-4">
        <h2 className="mb-2 text-xl font-semibold">{email.subject || "(no subject)"}</h2>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span>
            <strong>{email.from_name || email.from_address}</strong>{" "}
            <span className="text-muted">&lt;{email.from_address}&gt;</span>
          </span>
          <span className="text-muted">{fmtFull(email.received_at)}</span>
        </div>
        <div className="mt-1 text-xs text-muted">to {email.to_address}</div>
      </div>

      {email.attachments.length > 0 && (
        <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3">
          {email.attachments.map((a) => (
            <a
              key={a.id}
              className="flex items-center gap-1.5 rounded-full border border-line bg-surface-2 px-3 py-1.5 text-sm hover:border-accent"
              href={api.attachmentUrl(email.id, a.id)}
              target="_blank"
              rel="noopener noreferrer"
            >
              📎 {a.filename} <span className="text-muted">({fmtSize(a.size)})</span>
            </a>
          ))}
        </div>
      )}

      <div className="min-h-0 flex-1">
        <iframe
          title="message"
          className="msgframe"
          sandbox="allow-popups allow-popups-to-escape-sandbox"
          srcDoc={srcDoc}
        />
      </div>
    </div>
  );
}
