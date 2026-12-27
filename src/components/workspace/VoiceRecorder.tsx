"use client";
import { Icon } from "@/components/Icon";
import { useEffect, useRef, useState } from "react";
import { voice } from "@allegedly/contracts";
import { clock } from "@/features/story/VoiceNote";
import { uploadReceipt } from "./upload";
import { prepareVoice } from "./voice";
import "./voice-recorder.css";

type Filed = { id: string; label: string };

/** Record or choose a voice note, listen back, then file it. */
export function VoiceRecorder({ onFiled }: { onFiled: (note: Filed) => void }) {
  const recorder = useRef<MediaRecorder | null>(null);
  const alive = useRef(true);
  const [phase, setPhase] = useState<"idle" | "asking" | "recording" | "busy">(
    "idle",
  );
  const [seconds, setSeconds] = useState(0);
  const [message, setMessage] = useState("");
  const [ready, setReady] = useState<{ file: File; url: string } | null>(null);
  const link = ready?.url;

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      // Never leave the microphone on after the panel closes.
      if (recorder.current?.state === "recording") recorder.current.stop();
    };
  }, []);
  useEffect(() => () => void (link && URL.revokeObjectURL(link)), [link]);
  useEffect(() => {
    if (phase !== "recording") return;
    const began = Date.now();
    const timer = setInterval(() => {
      const passed = (Date.now() - began) / 1000;
      setSeconds(passed);
      if (passed >= voice.longest) recorder.current?.stop();
    }, 200);
    return () => clearInterval(timer);
  }, [phase]);

  async function keep(source: Blob, label: string) {
    setPhase("busy");
    setMessage("Getting it ready…");
    const result = await prepareVoice(source, label);
    if (!alive.current) return;
    setPhase("idle");
    if ("error" in result) return setMessage(result.error);
    setMessage("Have a listen first.");
    setReady({ file: result.file, url: URL.createObjectURL(result.file) });
  }
  async function record() {
    setReady(null);
    setMessage("");
    setSeconds(0);
    if (!navigator.mediaDevices || typeof MediaRecorder === "undefined")
      return setMessage("This browser can’t record. Choose a file instead.");
    setPhase("asking");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      setPhase("idle");
      return setMessage(
        error instanceof DOMException && error.name === "NotAllowedError"
          ? "Your microphone is blocked. Allow it in your browser settings, or choose a file."
          : "We couldn’t find a microphone. Choose a file instead.",
      );
    }
    const release = () => stream.getTracks().forEach((track) => track.stop());
    if (!alive.current) return release();
    try {
      const parts: Blob[] = [];
      const session = new MediaRecorder(stream);
      session.ondataavailable = (e) => parts.push(e.data);
      session.onstop = () => {
        release();
        if (alive.current)
          void keep(new Blob(parts, { type: session.mimeType }), "Voice note");
      };
      session.start();
      recorder.current = session;
      setPhase("recording");
    } catch {
      release();
      setPhase("idle");
      setMessage("This browser can’t record. Choose a file instead.");
    }
  }
  async function file() {
    if (!ready) return;
    setPhase("busy");
    setMessage("Filing your voice note…");
    const result = await uploadReceipt(ready.file);
    if (!alive.current) return;
    setPhase("idle");
    if ("error" in result) return setMessage(result.error ?? "");
    setReady(null);
    setMessage("Voice note filed.");
    onFiled(result);
  }
  return (
    <div className="recorder">
      {phase === "recording" ? (
        <button
          type="button"
          className="recorder-stop"
          onClick={() => recorder.current?.stop()}
        >
          <i aria-hidden="true" /> Stop
          <span aria-hidden="true">
            {clock(seconds)} / {clock(voice.longest)}
          </span>
        </button>
      ) : (
        <button
          type="button"
          className="recorder-start"
          disabled={phase !== "idle"}
          onClick={record}
        >
          <i aria-hidden="true" /> {ready ? "Record again" : "Record"}
        </button>
      )}
      <p role="status">
        {phase === "recording" ? "Recording. We’re listening." : message}
      </p>
      {ready && (
        <>
          <audio controls src={ready.url} aria-label="Your recording" />
          <button
            type="button"
            className="button"
            disabled={phase !== "idle"}
            onClick={file}
          >
            Use this one
            <Icon name="out" />
          </button>
        </>
      )}
      {(phase === "idle" || phase === "busy") && (
        <label>
          Or choose a sound file
          <input
            type="file"
            // WhatsApp exports use .opus, which some phones do not list as audio.
            accept="audio/*,.opus,.m4a"
            disabled={phase !== "idle"}
            onChange={(e) => {
              const chosen = e.target.files?.[0];
              e.target.value = "";
              setReady(null);
              if (chosen) void keep(chosen, chosen.name.slice(-100));
            }}
          />
        </label>
      )}
      <small>
        Up to two minutes. Friends may recognise a voice, so get their okay.
      </small>
    </div>
  );
}
