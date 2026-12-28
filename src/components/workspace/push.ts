import { pushKey } from "@allegedly/contracts";

const door = "/desk/push";
export const canPush = () =>
  "serviceWorker" in navigator &&
  "PushManager" in window &&
  "Notification" in window;

/** Null when this browser gets no notifications. Never waits for a worker. */
export async function subscription() {
  if (!canPush()) return null;
  const worker = await navigator.serviceWorker.getRegistration("/");
  return (await worker?.pushManager.getSubscription()) ?? null;
}
const tell = (method: "POST" | "DELETE", body: unknown) =>
  fetch(door, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000),
  });

let last: Promise<unknown> = Promise.resolve();
/** One change at a time, or a slow "still here" could undo a "turn off". */
function inTurn<T>(work: () => Promise<T>) {
  const mine = last.then(work);
  last = mine.catch(() => {});
  return mine;
}

/** The key a subscription was made with, written the way the server does. */
function keyOf({ options }: PushSubscription) {
  const bytes = new Uint8Array(options.applicationServerKey ?? []);
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "");
}
async function subscribe(key: string) {
  const { pushManager } = await navigator.serviceWorker.ready;
  const old = await pushManager.getSubscription();
  // Tied to the key it was made with, so a new key needs a new one.
  if (old && keyOf(old) !== key) await old.unsubscribe();
  const made = await pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: key,
  });
  const response = await tell("POST", made);
  if (!response.ok) throw new Error("Not saved");
}

/** Call straight from a tap. Browsers refuse to ask at any other time. */
export async function turnOn(key: string) {
  if ((await Notification.requestPermission()) !== "granted") return false;
  try {
    await inTurn(() => subscribe(key));
  } catch (error) {
    // Not saved means nothing would arrive, so do not leave it looking on.
    await (await subscription())?.unsubscribe().catch(() => {});
    throw error;
  }
  return true;
}

/** Best effort, and quick enough to run before signing out. */
export async function turnOff() {
  const stop = async () => {
    const made = await subscription();
    if (!made) return;
    // Either one alone stops them, so a failure of one is harmless.
    await Promise.allSettled([
      tell("DELETE", { endpoint: made.endpoint }),
      made.unsubscribe(),
    ]);
  };
  await Promise.race([
    inTurn(stop).catch(() => {}),
    new Promise((done) => setTimeout(done, 4000)),
  ]);
}

/** Tell the server this browser is still here, and whose it is now. */
export const keepUp = () => inTurn(stillHere);
async function stillHere() {
  const made = await subscription();
  if (!made || Notification.permission !== "granted") return;
  const response = await tell("POST", made);
  if (!response.ok) return;
  const { key } = pushKey.parse(await response.json());
  if (key && keyOf(made) !== key) await subscribe(key);
}
