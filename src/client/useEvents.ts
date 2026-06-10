import { useEffect, useRef } from "react";

// Subscribe to server-sent "mail" events and invoke `onMail` on each one.
// EventSource reconnects automatically on transient disconnects.
export function useEvents(onMail: () => void) {
  const cb = useRef(onMail);
  cb.current = onMail;

  useEffect(() => {
    const es = new EventSource("/api/events");
    es.addEventListener("mail", () => cb.current());
    return () => es.close();
  }, []);
}
