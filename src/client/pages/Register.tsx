import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api";
import { useAuth } from "../auth";

export function Register() {
  const { setUser } = useAuth();
  const nav = useNavigate();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const r = await api.register(username, password, email || undefined);
      setUser(r.user);
      nav("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "registration failed");
    } finally {
      setBusy(false);
    }
  }

  const field =
    "rounded-lg border border-line bg-surface-2 px-3 py-2 text-sm outline-none focus:border-accent";

  return (
    <div className="flex h-full items-center justify-center bg-canvas px-4 text-fg">
      <form
        className="flex w-full max-w-sm flex-col gap-3 rounded-2xl border border-line bg-surface p-7 shadow-sm"
        onSubmit={submit}
      >
        <h1 className="text-2xl font-bold">Create account</h1>
        {error && <div className="text-sm text-danger">{error}</div>}
        <input className={field} placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
        <input className={field} placeholder="Email (optional)" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input
          className={field}
          type="password"
          placeholder="Password (min 8 chars)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button
          disabled={busy}
          type="submit"
          className="rounded-lg bg-accent py-2 text-sm font-medium text-accent-fg transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy ? "Creating…" : "Create account"}
        </button>
        <p className="text-sm text-muted">
          Have an account?{" "}
          <Link to="/login" className="text-accent hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
