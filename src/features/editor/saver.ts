import {
  readStory,
  sameStory,
  storyDocument,
  type StoryDocument,
} from "@allegedly/contracts";
import { latestDraft, saveDocument } from "@/app/desk/story-actions";
import { recovery } from "./recovery";
import type { EditorStore, SaveStatus } from "./store";

const pause = 1200;
const retry = 8000;

/**
 * Sends edits to the API shortly after they stop. Each edit is also kept in
 * this browser until the API has it, so a lost connection or closed tab does
 * not lose work.
 */
export function createSaver(id: string, revision: number, store: EditorStore) {
  let saved = store.getState().story;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<SaveStatus> | null = null;
  const status = (next: SaveStatus) => store.setState({ status: next });
  const dirty = () => store.getState().story !== saved;
  const later = (delay: number) => {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delay);
  };

  async function send(story: StoryDocument): Promise<SaveStatus> {
    if (!storyDocument.safeParse(story).success) return "invalid";
    status("saving");
    try {
      const result = await saveDocument(id, revision, story);
      if ("revision" in result) {
        revision = result.revision;
        saved = story;
        return "saved";
      }
      if (result.error === "invalid") return "invalid";
      // A save can succeed while its answer is lost. The retry then looks like
      // a conflict with our own work.
      const latest = await latestDraft(id);
      if (sameStory(latest.document, readStory(story))) {
        revision = latest.revision;
        saved = story;
        return "saved";
      }
      return "conflict";
    } catch {
      return "offline";
    }
  }
  /** Save everything now. True once the API has the latest edit. */
  async function flush() {
    clearTimeout(timer);
    if (store.getState().status === "conflict") return false;
    while (running) await running;
    if (!dirty()) return true;
    const work = (async () => {
      let outcome: SaveStatus = "saved";
      while (dirty() && outcome === "saved")
        outcome = await send(store.getState().story);
      if (outcome === "saved") await recovery.forget(id);
      return outcome;
    })();
    running = work;
    const outcome = await work;
    running = null;
    status(outcome === "saved" && dirty() ? "waiting" : outcome);
    if (outcome === "offline") later(retry);
    return outcome === "saved" && !dirty();
  }

  return {
    flush,
    dirty,
    /** Bring back edits from an earlier visit. Returns what happened. */
    async recover(): Promise<"none" | "restored" | "conflict"> {
      const kept = await recovery.read(id);
      if (!kept) return "none";
      if (kept.story?.id !== id || sameStory(kept.story, saved)) {
        await recovery.forget(id);
        return "none";
      }
      store.getState().change(() => kept.story);
      if (kept.revision === revision) return "restored";
      status("conflict");
      return "conflict";
    },
    start() {
      const stop = store.subscribe((now, before) => {
        if (now.story === before.story) return;
        if (now.story === saved && now.status !== "conflict") {
          status("saved");
          return void recovery.forget(id);
        }
        void recovery.keep(id, { story: now.story, revision });
        if (now.status === "conflict") return;
        if (now.status !== "saving") status("waiting");
        later(pause);
      });
      const online = () => dirty() && later(0);
      window.addEventListener("online", online);
      if (dirty()) later(pause);
      return () => {
        stop();
        clearTimeout(timer);
        window.removeEventListener("online", online);
      };
    },
    /** Settle a conflict by replacing the other version with this one. */
    async keepMine() {
      try {
        ({ revision } = await latestDraft(id));
      } catch {
        return false;
      }
      status("waiting");
      return flush();
    },
    async useTheirs() {
      await recovery.forget(id);
      saved = store.getState().story;
      window.location.reload();
    },
  };
}
export type Saver = ReturnType<typeof createSaver>;
