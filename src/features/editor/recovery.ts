import type { StoryDocument } from "@allegedly/contracts";

/**
 * Edits that have not reached the server yet, kept in this browser only. They
 * are removed as soon as the save succeeds.
 */
export type Unsaved = { story: StoryDocument; revision: number };
const table = "drafts";

function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
) {
  return new Promise<T>((done, fail) => {
    const opening = indexedDB.open("allegedly-editor", 1);
    opening.onupgradeneeded = () => opening.result.createObjectStore(table);
    opening.onerror = () => fail(opening.error);
    opening.onsuccess = () => {
      const db = opening.result;
      const transaction = db.transaction(table, mode);
      const request = work(transaction.objectStore(table));
      transaction.oncomplete = () => {
        db.close();
        done(request.result);
      };
      transaction.onerror = transaction.onabort = () => {
        db.close();
        fail(transaction.error);
      };
    };
  });
}
// Private windows can refuse storage. Editing still works without it.
export const recovery = {
  read: (id: string) =>
    run<Unsaved | undefined>("readonly", (s) => s.get(id)).catch(
      () => undefined,
    ),
  keep: (id: string, unsaved: Unsaved) =>
    run("readwrite", (s) => s.put(unsaved, id)).then(
      () => true,
      () => false,
    ),
  forget: (id: string) =>
    run("readwrite", (s) => s.delete(id)).then(
      () => true,
      () => false,
    ),
};
