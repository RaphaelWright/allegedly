import { receiptInput } from "@allegedly/contracts";
import { finishReceipt, reserveReceipt } from "@/app/desk/receipt-actions";

/** The most pictures someone can choose at once. */
export const maxAtOnce = 10;
/** The rest of a file's progress is the API checking and filing it. */
const sending = 0.9;

export type Filed = { id: string; label: string };

/** fetch cannot say how much has been sent, so this uses the older request. */
function put(url: string, file: File, onSent: (share: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("Content-Type", file.type);
    request.upload.onprogress = (e) => {
      if (e.lengthComputable && e.total) onSent(e.loaded / e.total);
    };
    request.onload = () =>
      request.status >= 200 && request.status < 300
        ? resolve()
        : reject(new Error("Storage refused the file"));
    request.onerror = request.onabort = () =>
      reject(new Error("The upload was cut off"));
    request.send(file);
  });
}

/** Send an image or converted voice note straight to private storage, then have the API file it. */
export async function uploadReceipt(
  file: File,
  /** From 0 to 1. */
  onProgress: (share: number) => void = () => {},
): Promise<(Filed & { error?: undefined }) | { error: string }> {
  const input = receiptInput.safeParse({
    label: file.name.slice(-100),
    mime: file.type,
    bytes: file.size,
  });
  if (!input.success)
    return { error: "Choose a JPEG, PNG or WebP up to 8 MiB." };
  try {
    const ticket = await reserveReceipt(input.data);
    await put(ticket.url, file, (sent) => onProgress(sent * sending));
    await finishReceipt(ticket.id);
    return { id: ticket.id, label: input.data.label };
  } catch {
    return {
      error:
        "Couldn’t file that. Check the file and connection, then try again.",
    };
  }
}

/** File several pictures, two at a time. One failing never stops the others. */
export async function uploadReceipts(
  files: File[],
  /** The share sent, weighted by size, and how many are dealt with. */
  onProgress: (share: number, done: number) => void,
) {
  const shares = files.map(() => 0);
  const total = files.reduce((sum, file) => sum + file.size, 0) || 1;
  const results: Awaited<ReturnType<typeof uploadReceipt>>[] = [];
  let done = 0;
  let next = 0;
  const report = () =>
    onProgress(
      files.reduce((sum, file, i) => sum + file.size * shares[i], 0) / total,
      done,
    );
  async function work() {
    while (next < files.length) {
      const i = next++;
      results[i] = await uploadReceipt(files[i], (share) => {
        shares[i] = share;
        report();
      });
      shares[i] = 1;
      done++;
      report();
    }
  }
  await Promise.all([work(), work()]);
  // In the order they were chosen, whichever finished first.
  const filed = results.filter((r): r is Filed => r.error === undefined);
  const missed = files.filter((_, i) => results[i].error !== undefined);
  const error = !missed.length
    ? ""
    : files.length === 1
      ? (results[0].error ?? "")
      : `${missed.length} of ${files.length} didn’t go through: ${missed
          .map((file) => file.name)
          .join(
            ", ",
          )}. Use JPEG, PNG or WebP up to 8 MiB each, check your connection, then try those again.`;
  return { filed, error };
}
