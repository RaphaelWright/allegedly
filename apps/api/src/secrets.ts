import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";

export const newToken = () => randomBytes(32).toString("base64url");
/** Tokens carry 256 random bits, so a plain digest is safe to store. */
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");

const derive = (pin: string, salt: Buffer) =>
  new Promise<Buffer>((done, fail) =>
    scrypt(pin, salt, 32, (error, key) => (error ? fail(error) : done(key))),
  );
/** PINs are short, so they get a salt and a slow hash. */
export async function hashPin(pin: string) {
  const salt = randomBytes(16);
  return (
    salt.toString("base64url") +
    "." +
    (await derive(pin, salt)).toString("base64url")
  );
}
export async function checkPin(pin: string, stored: string) {
  const [salt, key] = stored
    .split(".")
    .map((part) => Buffer.from(part, "base64url"));
  return timingSafeEqual(await derive(pin, salt), key);
}
