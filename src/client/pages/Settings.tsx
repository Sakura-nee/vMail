import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import type { AddressDTO, ApiKeyDTO } from "../../shared/types";
import { api, ApiError } from "../api";

export function Settings() {
  const [addresses, setAddresses] = useState<AddressDTO[]>([]);
  const [newAddr, setNewAddr] = useState("");
  const [newLabel, setNewLabel] = useState("");
  const [addrError, setAddrError] = useState<string | null>(null);

  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [pwMsg, setPwMsg] = useState<string | null>(null);

  const [keys, setKeys] = useState<ApiKeyDTO[]>([]);
  const [keyName, setKeyName] = useState("");
  const [keyError, setKeyError] = useState<string | null>(null);
  const [newKey, setNewKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const refresh = () => api.addresses().then((r) => setAddresses(r.addresses)).catch(() => {});
  const refreshKeys = () => api.listApiKeys().then((r) => setKeys(r.keys)).catch(() => {});
  useEffect(() => {
    refresh();
    refreshKeys();
  }, []);

  async function createKey(e: FormEvent) {
    e.preventDefault();
    setKeyError(null);
    setNewKey(null);
    setCopied(false);
    try {
      const r = await api.createApiKey(keyName.trim());
      setNewKey(r.key);
      setKeyName("");
      refreshKeys();
    } catch (err) {
      setKeyError(err instanceof ApiError ? err.message : "failed");
    }
  }

  async function removeKey(id: number) {
    if (!confirm("Revoke this API key? Apps using it will stop working.")) return;
    await api.deleteApiKey(id);
    refreshKeys();
  }

  async function copyKey() {
    if (!newKey) return;
    try {
      await navigator.clipboard.writeText(newKey);
      setCopied(true);
    } catch {
      /* clipboard may be blocked; user can select manually */
    }
  }

  async function addAddress(e: FormEvent) {
    e.preventDefault();
    setAddrError(null);
    try {
      await api.claimAddress(newAddr.trim(), newLabel.trim() || undefined);
      setNewAddr("");
      setNewLabel("");
      refresh();
    } catch (err) {
      setAddrError(err instanceof ApiError ? err.message : "failed");
    }
  }

  async function removeAddress(id: number) {
    if (!confirm("Remove this address? New mail to it will be rejected.")) return;
    await api.deleteAddress(id);
    refresh();
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault();
    setPwMsg(null);
    try {
      await api.changePassword(cur, next);
      setPwMsg("Password updated.");
      setCur("");
      setNext("");
    } catch (err) {
      setPwMsg(err instanceof ApiError ? err.message : "failed");
    }
  }

  const field =
    "rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent";
  const card = "flex flex-col gap-3 rounded-2xl border border-line bg-surface p-6";

  return (
    <div className="min-h-full bg-canvas text-fg">
      <div className="mx-auto flex max-w-2xl flex-col gap-5 px-5 py-8">
        <header className="flex flex-col gap-2">
          <Link to="/" className="text-sm text-accent hover:underline">
            ← Back to inbox
          </Link>
          <h1 className="text-2xl font-bold">Settings</h1>
        </header>

        <section className={card}>
          <h2 className="text-lg font-semibold">Your addresses</h2>
          <p className="text-sm text-muted">
            Mail sent to these addresses is delivered to your inbox. They must be under your
            configured mail domain.
          </p>
          <ul className="flex flex-col gap-2">
            {addresses.map((a) => (
              <li
                key={a.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2"
              >
                <span className="truncate text-sm">
                  {a.address}
                  {a.label ? <span className="text-muted"> — {a.label}</span> : null}
                </span>
                <button className="text-sm text-danger hover:underline" onClick={() => removeAddress(a.id)}>
                  Remove
                </button>
              </li>
            ))}
            {addresses.length === 0 && <li className="text-sm text-muted">No addresses yet</li>}
          </ul>
          <form className="flex flex-wrap gap-2" onSubmit={addAddress}>
            <input
              className={`${field} min-w-36 flex-1`}
              placeholder="name@yourdomain.com"
              value={newAddr}
              onChange={(e) => setNewAddr(e.target.value)}
            />
            <input
              className={`${field} min-w-36 flex-1`}
              placeholder="Label (optional)"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
            />
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-fg hover:opacity-90"
            >
              Add
            </button>
          </form>
          {addrError && <div className="text-sm text-danger">{addrError}</div>}
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">API keys</h2>
          <p className="text-sm text-muted">
            Use an API key to read your mail programmatically via the REST API. Send it as
            <code className="mx-1 rounded bg-surface-2 px-1">Authorization: Bearer &lt;key&gt;</code>
            to <code className="rounded bg-surface-2 px-1">/api/v1/emails</code>. A key only ever
            sees your own mail.
          </p>

          {newKey && (
            <div className="flex flex-col gap-2 rounded-lg border border-accent bg-surface-2 p-3">
              <span className="text-sm font-medium">
                Copy your new key now — it won't be shown again.
              </span>
              <div className="flex items-center gap-2">
                <code className="flex-1 truncate rounded bg-canvas px-2 py-1 text-sm">{newKey}</code>
                <button
                  className="rounded-lg bg-accent px-3 py-1 text-sm font-medium text-accent-fg hover:opacity-90"
                  onClick={copyKey}
                >
                  {copied ? "Copied" : "Copy"}
                </button>
              </div>
            </div>
          )}

          <ul className="flex flex-col gap-2">
            {keys.map((k) => (
              <li
                key={k.id}
                className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-3 py-2"
              >
                <span className="min-w-0 truncate text-sm">
                  {k.name}
                  <span className="text-muted"> — {k.prefix}…</span>
                  <span className="text-muted">
                    {k.last_used_at ? ` · last used ${k.last_used_at}` : " · never used"}
                  </span>
                </span>
                <button className="text-sm text-danger hover:underline" onClick={() => removeKey(k.id)}>
                  Revoke
                </button>
              </li>
            ))}
            {keys.length === 0 && <li className="text-sm text-muted">No API keys yet</li>}
          </ul>
          <form className="flex flex-wrap gap-2" onSubmit={createKey}>
            <input
              className={`${field} min-w-36 flex-1`}
              placeholder="Key name (e.g. my-script)"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
            />
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-fg hover:opacity-90"
            >
              Create key
            </button>
          </form>
          {keyError && <div className="text-sm text-danger">{keyError}</div>}
        </section>

        <section className={card}>
          <h2 className="text-lg font-semibold">Change password</h2>
          <form className="flex max-w-xs flex-col gap-3" onSubmit={changePassword}>
            <input
              className={field}
              type="password"
              placeholder="Current password"
              value={cur}
              onChange={(e) => setCur(e.target.value)}
            />
            <input
              className={field}
              type="password"
              placeholder="New password (min 8 chars)"
              value={next}
              onChange={(e) => setNext(e.target.value)}
            />
            <button
              type="submit"
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-fg hover:opacity-90"
            >
              Update password
            </button>
          </form>
          {pwMsg && <div className="text-sm text-muted">{pwMsg}</div>}
        </section>
      </div>
    </div>
  );
}
