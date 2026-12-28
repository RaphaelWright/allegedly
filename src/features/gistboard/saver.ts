import { spillBoard, type SpillBoard } from "@allegedly/contracts";
import { boardRecovery } from "./recovery";
import { latestDraft, saveBoard } from "@/app/desk/story-actions";

export type BoardStatus =
  "saved" | "waiting" | "saving" | "offline" | "invalid" | "conflict";
const pause = 1000;
const retry = 8000;
const same = (a: SpillBoard | null, b: SpillBoard) =>
  a !== null && JSON.stringify(spillBoard.parse(a)) === JSON.stringify(spillBoard.parse(b));

/** Saves the board shortly after each change, one save at a time. */
export function createBoardSaver(
  id: string,
  start: { revision: number; board: SpillBoard },
  report: (status: BoardStatus) => void,
) {
  const backup = boardRecovery(id);
  let active = false;
  let revision = start.revision;
  let saved = start.board;
  let latest = start.board;
  let status: BoardStatus = "saved";
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<boolean> | null = null;
  const tell = (next: BoardStatus) => {
    status = next;
    report(next);
  };

  async function send(board: SpillBoard): Promise<BoardStatus> {
    if (!spillBoard.safeParse(board).success) return "invalid";
    try {
      const result = await saveBoard(id, revision, board);
      if ("error" in result) {
        if (result.error === "invalid") return "invalid";
        // A save can succeed while its answer is lost. The retry then looks
        // like a conflict with our own work.
        const other = await latestDraft(id);
        if (!same(other.board, board)) return "conflict";
        revision = other.revision;
      } else revision = result.revision;
      saved = board;
      if (latest === saved) backup.forget();
      else if (active) backup.keep(revision, latest);
      return "saved";
    } catch {
      return "offline";
    }
  }
  /** Save everything now. True once the API has the latest change. */
  function flush(): Promise<boolean> {
    clearTimeout(timer);
    if (running) return running.then(() => flush());
    if (status === "conflict") return Promise.resolve(false);
    if (latest === saved) return Promise.resolve(true);
    running = (async () => {
      let outcome: BoardStatus = "saved";
      tell("saving");
      while (latest !== saved && outcome === "saved")
        outcome = await send(latest);
      running = null;
      tell(outcome);
      if (active && outcome === "offline") later(retry);
      return outcome === "saved";
    })();
    return running;
  }
  function later(delay: number) {
    clearTimeout(timer);
    timer = setTimeout(() => void flush(), delay);
  }
  return {
    restore() {
      const kept = backup.read();
      if (!kept) return;
      if (same(saved, kept.board)) {
        backup.forget();
        return;
      }
      latest = kept.board;
      if (kept.revision !== revision) {
        revision = kept.revision;
        tell("conflict");
      } else {
        tell("waiting");
        later(pause);
      }
      return kept.board;
    },
    discard: () => backup.forget(),
    flush,
    revision: () => revision,
    change(board: SpillBoard) {
      if (board === latest) return;
      latest = board;
      backup.keep(revision, board);
      if (status === "conflict") return;
      if (status !== "saving") tell("waiting");
      later(pause);
    },
    /** Retry when the connection returns or the page is put away. */
    watch() {
      active = true;
      const now = () => void flush();
      const hidden = () => document.hidden && now();
      window.addEventListener("online", now);
      document.addEventListener("visibilitychange", hidden);
      return () => {
        active = false;
        clearTimeout(timer);
        window.removeEventListener("online", now);
        document.removeEventListener("visibilitychange", hidden);
      };
    },
  };
}
