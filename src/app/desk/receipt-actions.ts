"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { receiptInput, readTicket, uploadTicket } from "@allegedly/contracts";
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
  revalidatePath("/desk");
}
export async function viewReceipt(id: string) {
  return readTicket.parse(
    await (
      await workspace("receipts/" + z.uuid().parse(id) + "/access")
    ).json(),
  );
}
export async function removeReceipt(id: string) {
  try {
    await workspace("receipts/" + z.uuid().parse(id), "DELETE");
  } catch (error) {
    if (error instanceof WorkspaceError && error.status === 409)
      return { inUse: true };
    throw error;
  }
  revalidatePath("/desk");
  return { inUse: false };
}
