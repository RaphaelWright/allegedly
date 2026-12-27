import { receiptInput } from "@allegedly/contracts";
import { finishReceipt, reserveReceipt } from "@/app/desk/receipt-actions";

/** Send an image or converted voice note straight to private storage, then have the API file it. */
export async function uploadReceipt(file: File) {
  const input = receiptInput.safeParse({
    label: file.name.slice(-100),
    mime: file.type,
    bytes: file.size,
  });
  if (!input.success)
    return { error: "Choose a JPEG, PNG or WebP up to 8 MiB." };
  try {
    const ticket = await reserveReceipt(input.data);
    const response = await fetch(ticket.url, {
      method: "PUT",
      body: file,
      headers: { "Content-Type": file.type },
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) throw new Error();
    await finishReceipt(ticket.id);
    return { id: ticket.id, label: input.data.label };
  } catch {
    return {
      error:
        "Couldn’t file that. Check the file and connection, then try again.",
    };
  }
}
