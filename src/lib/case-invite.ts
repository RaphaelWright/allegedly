import "server-only";
import { cookies } from "next/headers";
import { secretToken } from "@allegedly/contracts";

const name = "allegedly-case";
const path = "/desk";

/** Remember an invite while someone signs in or signs up. Half an hour at most. */
export async function holdInvite(token: string) {
  (await cookies()).set(name, secretToken.parse(token), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path,
    maxAge: 1800,
  });
}
export async function heldInvite() {
  const held = secretToken.safeParse((await cookies()).get(name)?.value);
  return held.success ? held.data : null;
}
export async function dropInvite() {
  (await cookies()).delete({ name, path });
}
