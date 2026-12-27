import { BadRequestException } from "@nestjs/common";
import { Mp3Encoder } from "@breezystack/lamejs";
import { setImmediate as breathe } from "node:timers/promises";
import { voice } from "@allegedly/contracts";

/** Read 16-bit mono PCM at the agreed rate. Anything else is refused. */
function samples(bytes: Uint8Array) {
  const file = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (at: number) => file.toString("latin1", at, at + 4);
  if (file.length < 44 || tag(0) !== "RIFF" || tag(8) !== "WAVE")
    throw new Error();
  let known = false;
  for (let at = 12; at + 8 <= file.length;) {
    const size = file.readUInt32LE(at + 4);
    const start = at + 8;
    if (start + size > file.length) throw new Error();
    if (tag(at) === "fmt ") {
      known =
        size >= 16 &&
        file.readUInt16LE(start) === 1 &&
        file.readUInt16LE(start + 2) === 1 &&
        file.readUInt32LE(start + 4) === voice.rate &&
        file.readUInt16LE(start + 14) === 16;
      if (!known) throw new Error();
    }
    if (tag(at) === "data") {
      if (!known || size % 2) throw new Error();
      const pcm = new Int16Array(size / 2);
      for (let i = 0; i < pcm.length; i++)
        pcm[i] = file.readInt16LE(start + i * 2);
      return pcm;
    }
    at = start + size + (size % 2);
  }
  throw new Error();
}

/**
 * Encode a voice note again as MP3, which every phone can play. Only the sound
 * is carried over, so nothing else in the upload survives.
 */
export async function sanitiseVoice(bytes: Uint8Array) {
  let pcm: Int16Array;
  try {
    pcm = samples(bytes);
    const seconds = pcm.length / voice.rate;
    // Allow for rounding when the browser converts the recording.
    if (seconds < voice.shortest || seconds > voice.longest + 1)
      throw new Error();
  } catch {
    throw new BadRequestException(
      "Record a voice note between half a second and two minutes.",
    );
  }
  const encoder = new Mp3Encoder(1, voice.rate, 40);
  const parts: Buffer[] = [];
  const block = 1152 * 14;
  for (let at = 0; at < pcm.length; at += block) {
    // Copy: the encoder returns a signed array, whatever its types say.
    parts.push(Buffer.from(encoder.encodeBuffer(pcm.subarray(at, at + block))));
    // Encoding takes about a second. Let other requests in between blocks.
    await breathe();
  }
  parts.push(Buffer.from(encoder.flush()));
  return Buffer.concat(parts);
}
