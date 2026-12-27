import { useEffect, useEffectEvent } from "react";
import { liveTicket } from "@allegedly/contracts";

const calm = 1500;

/**
 * Call onChange when the server says something changed. While the connection
 * is down it is called every so often instead, because some in-app browsers
 * and networks block sockets. Nothing runs while the page is hidden,
 * or without a place to get tickets.
 */
export function useLive(
  tickets: string | null,
  onChange: () => void,
  every = 30000,
) {
  const change = useEffectEvent(onChange);
  useEffect(() => {
    if (!tickets) return;
    const from = tickets;
    let socket: WebSocket | undefined;
    let connected = false;
    let asking = false;
    let over = false;
    let tries = 0;
    let last = 0;
    let queued: ReturnType<typeof setTimeout> | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;

    /** Several pings become one call, spread out so guests don't all ask at once. */
    const changed = () => {
      if (over || document.hidden || queued) return;
      const wait = 150 + Math.random() * 500;
      queued = setTimeout(
        () => {
          queued = undefined;
          last = Date.now();
          change();
        },
        Math.max(wait, last + calm - Date.now()),
      );
    };
    const again = () => {
      clearTimeout(retry);
      const wait = Math.min(60000, 1000 * 2 ** tries++);
      if (!over) retry = setTimeout(connect, wait * (0.75 + Math.random() / 2));
    };
    async function connect() {
      // Coming back to the page connects again.
      if (over || socket || asking || document.hidden) return;
      asking = true;
      try {
        const response = await fetch(from, { method: "POST" });
        if (over) return;
        if ([401, 403, 404].includes(response.status)) {
          // No longer welcome. Let the page find out why, then stop.
          changed();
          return;
        }
        const { url, ticket } = liveTicket.parse(await response.json());
        if (over) return;
        const opened = (socket = new WebSocket(url));
        opened.onopen = () => opened.send(ticket);
        opened.onmessage = ({ data }) => {
          if (data === "ready") {
            connected = true;
            tries = 0;
          }
          // Also when ready, to catch anything missed before connecting.
          changed();
        };
        opened.onclose = () => {
          connected = false;
          socket = undefined;
          again();
        };
      } catch {
        again();
      } finally {
        asking = false;
      }
    }
    const poll = setInterval(() => {
      if (!connected) changed();
    }, every);
    const look = () => {
      if (document.hidden) return;
      changed();
      if (!socket) {
        clearTimeout(retry);
        void connect();
      }
    };
    document.addEventListener("visibilitychange", look);
    void connect();
    return () => {
      over = true;
      clearInterval(poll);
      clearTimeout(queued);
      clearTimeout(retry);
      document.removeEventListener("visibilitychange", look);
      if (socket) {
        socket.onclose = null;
        socket.close();
      }
    };
  }, [tickets, every]);
}
