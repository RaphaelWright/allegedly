import { voice } from "@allegedly/contracts";

/** Phones record in different formats, so everything becomes the same WAV. */
function wav(sound: Float32Array) {
  const view = new DataView(new ArrayBuffer(44 + sound.length * 2));
  const text = (at: number, value: string) => {
    for (let i = 0; i < value.length; i++)
      view.setUint8(at + i, value.charCodeAt(i));
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + sound.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, voice.rate, true);
  view.setUint32(28, voice.rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, sound.length * 2, true);
  for (let i = 0; i < sound.length; i++)
    view.setInt16(
      44 + i * 2,
      Math.max(-1, Math.min(1, sound[i])) * 0x7fff,
      true,
    );
  return view.buffer;
}

/** Convert a recording or a chosen file. Explains why when it cannot. */
export async function prepareVoice(
  source: Blob,
  label: string,
): Promise<{ file: File } | { error: string }> {
  if (source.size > 30 * 1024 * 1024)
    return { error: "That file is too big. Keep it under two minutes." };
  let sound: AudioBuffer;
  try {
    // Decoding here also resamples to the context's rate.
    const context = new OfflineAudioContext(1, 1, voice.rate);
    sound = await context.decodeAudioData(await source.arrayBuffer());
  } catch {
    return { error: "This browser can’t read that sound. Try another file." };
  }
  if (sound.duration > voice.longest + 0.5)
    return { error: "Keep it under two minutes." };
  if (sound.duration < voice.shortest)
    return { error: "That was too short. Try again." };
  const mixed = new Float32Array(sound.length);
  for (let c = 0; c < sound.numberOfChannels; c++) {
    const channel = sound.getChannelData(c);
    for (let i = 0; i < mixed.length; i++)
      mixed[i] += channel[i] / sound.numberOfChannels;
  }
  if (!mixed.some((value) => Math.abs(value) > 0.005))
    return { error: "We didn’t hear anything. Check your microphone." };
  return {
    file: new File([wav(mixed)], label.slice(0, 100), { type: voice.mime }),
  };
}
