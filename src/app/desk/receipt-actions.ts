"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import {
  editedReceipt,
  receiptEdit,
  receiptInput,
  readTicket,
  uploadTicket,
  type ReceiptEdit,
} from "@allegedly/contracts";
import { workspace, WorkspaceError } from "@/lib/workspace";

export async function reserveReceipt(input: z.infer<typeof receiptInput>) {
  return uploadTicket.parse(
    await (
      await workspace("receipts", "POST", receiptInput.parse(input))
    ).json(),
  );
}
export async function finishReceipt(id: string) {
  await workspace("receipts/" + z.uuid().parse(id) + "/finish", "POST");
  revalidatePath("/desk", "layout");
}
export async function viewReceipt(id: string) {
  return readTicket.parse(
    await (
      await workspace("receipts/" + z.uuid().parse(id) + "/access")
    ).json(),
  );
}
/** Cover or crop a receipt permanently. */
export async function editReceipt(
  id: string,
  edit: ReceiptEdit,
): Promise<z.infer<typeof editedReceipt> | { error: "changed" | "small" }> {
  try {
    const response = await workspace(
      "receipts/" + z.uuid().parse(id) + "/edit",
      "POST",
      receiptEdit.parse(edit),
    );
    const result = editedReceipt.parse(await response.json());
    revalidatePath("/desk", "layout");
    return result;
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 409)
      return { error: "changed" };
    if (error instanceof WorkspaceError && error.status === 400)
      return { error: "small" };
    throw error;
  }
}
export async function removeReceipt(id: string) {
  try {
    await workspace("receipts/" + z.uuid().parse(id), "DELETE");
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 409)
      return { inUse: true };
    throw error;
  }
  revalidatePath("/desk", "layout");
  return { inUse: false };
}
