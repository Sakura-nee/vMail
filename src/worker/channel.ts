import { DurableObject } from "cloudflare:workers";
import type { Env } from "./env";

const HEARTBEAT_MS = 25_000;
const encoder = new TextEncoder();

// One instance per user (addressed by userId). Holds the live SSE connections
// for that user in memory and fans out "new mail" notifications to them.
// No persistent storage is used — if the DO is evicted, clients reconnect.
export class UserChannel extends DurableObject<Env> {
  private writers = new Set<WritableStreamDefaultWriter<Uint8Array>>();
  private heartbeat: ReturnType<typeof setInterval> | null = null;

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/notify") {
      this.broadcast("mail", '{"type":"mail"}');
      return new Response(null, { status: 204 });
    }

    if (url.pathname === "/subscribe") {
      const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
      const writer = writable.getWriter();
      this.writers.add(writer);
      this.ensureHeartbeat();

      // Initial comment so the stream opens immediately.
      writer.write(encoder.encode(": connected\n\n")).catch(() => this.drop(writer));

      request.signal.addEventListener("abort", () => this.drop(writer));

      return new Response(readable, {
        headers: {
          "Content-Type": "text/event-stream",
          "Cache-Control": "no-cache, no-transform",
          Connection: "keep-alive",
        },
      });
    }

    return new Response("not found", { status: 404 });
  }

  private broadcast(event: string, data: string) {
    const frame = encoder.encode(`event: ${event}\ndata: ${data}\n\n`);
    for (const w of this.writers) {
      w.write(frame).catch(() => this.drop(w));
    }
  }

  private ensureHeartbeat() {
    if (this.heartbeat) return;
    this.heartbeat = setInterval(() => {
      if (this.writers.size === 0) {
        clearInterval(this.heartbeat!);
        this.heartbeat = null;
        return;
      }
      const ping = encoder.encode(": ping\n\n");
      for (const w of this.writers) w.write(ping).catch(() => this.drop(w));
    }, HEARTBEAT_MS);
  }

  private drop(writer: WritableStreamDefaultWriter<Uint8Array>) {
    if (!this.writers.delete(writer)) return;
    writer.close().catch(() => {});
  }
}
