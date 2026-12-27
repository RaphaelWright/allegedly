"use client";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { templates } from "@/features/content";
import { Kiss } from "./Brand";
import { Icon } from "./Icon";
const Story = dynamic(() => import("@/features/Story"), {
  loading: () => <p>Gathering the facts…</p>,
});
type Kind = "menu" | "launch" | "demo" | "terms" | "contact" | "template";
type Panel = { kind: Kind; index?: number };
const Panels = createContext<(p: Panel) => void>(() => {});
export function Launch({
  kind,
  className,
  children,
  label,
  index,
  signIn,
}: {
  kind: Kind;
  className?: string;
  children: React.ReactNode;
  label?: string;
  index?: number;
  /** Open sign-in rather than sign-up. */
  signIn?: boolean;
}) {
  const open = useContext(Panels);
  if (kind === "launch" && process.env.NEXT_PUBLIC_WORKSPACE_ENABLED === "true")
    return (
      <a className={className} href={signIn ? "/sign-in" : "/sign-up"}>
        {children}
      </a>
    );
  return (
    <button
      aria-label={label}
      className={className}
      onClick={() => open({ kind, index })}
    >
      {children}
    </button>
  );
}
export function Experience({ children }: { children: React.ReactNode }) {
  const [panel, setPanel] = useState<Panel | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const visible = Boolean(panel);
  useEffect(() => {
    if (!visible) return;
    const el = dialog.current;
    if (!el) return;
    trigger.current = document.activeElement as HTMLElement;
    el.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      el.close();
      document.body.style.overflow = previous;
      trigger.current?.focus({ preventScroll: true });
    };
  }, [visible]);
  const close = () => setPanel(null);
  const jump = (id: string) => {
    close();
    requestAnimationFrame(() => {
      const section = document.getElementById(id);
      section?.scrollIntoView();
      section?.focus({ preventScroll: true });
    });
  };
  const sample = templates[panel?.index ?? 0];
  return (
    <Panels.Provider value={setPanel}>
      {children}
      {panel && (
        <dialog
          ref={dialog}
          aria-label={
            panel.kind === "demo"
              ? "Interactive story"
              : panel.kind === "menu"
                ? "Contents"
                : panel.kind === "template"
                  ? sample.name
                  : "Allegedly announcement"
          }
          className={"modal modal-" + panel.kind}
          onCancel={close}
          onClick={(e) => {
            if (e.target === dialog.current) {
              const r = dialog.current.getBoundingClientRect();
              if (
                e.clientX < r.left ||
                e.clientX > r.right ||
                e.clientY < r.top ||
                e.clientY > r.bottom
              )
                close();
            }
          }}
        >
          <button className="x" aria-label="Close" onClick={close}>
            ×
          </button>
          {panel.kind === "menu" ? (
            <>
              <Kiss />
              <h2>Contents.</h2>
              {[
                ["how", "How it works"],
                ["templates", "Templates"],
                ["privacy", "Privacy"],
                ["faq", "Questions"],
              ].map(([id, label], i) => (
                <button
                  className="contents-link"
                  key={id}
                  onClick={() => jump(id)}
                >
                  <i>0{i + 1}</i>
                  {label}
                  <Icon name="out" />
                </button>
              ))}
              <Launch kind="launch" signIn>
                Log in
                <Icon name="out" />
              </Launch>
            </>
          ) : panel.kind === "demo" ? (
            <Story
              onLaunch={() =>
                process.env.NEXT_PUBLIC_WORKSPACE_ENABLED === "true"
                  ? window.location.assign("/sign-up")
                  : setPanel({ kind: "launch" })
              }
            />
          ) : panel.kind === "launch" ? (
            <>
              <small>PRIVATE INVITATION</small>
              <Kiss />
              <h2>
                The tea is
                <br />
                still brewing.
              </h2>
              <p>
                We’re getting everything ready for the girls. In the meantime,
                here’s a little preview.
              </p>
              <Launch kind="demo" className="button">
                Watch a demo
                <Icon name="play" />
              </Launch>
              <button className="text-link" onClick={() => jump("templates")}>
                Explore templates
                <Icon name="out" />
              </button>
            </>
          ) : panel.kind === "template" ? (
            <div className={"preview theme-" + panel.index}>
              <small>{sample.label}</small>
              <h2>{sample.title}</h2>
              <p>{sample.sample}</p>
              <b>{sample.name} · Sample page</b>
            </div>
          ) : (
            <>
              <small>ISSUE 001</small>
              <h2>{panel.kind === "terms" ? "Terms" : "Contact"}</h2>
              <p>
                {panel.kind === "terms"
                  ? "Product terms will be published here when the story platform launches."
                  : "Our public contact channel will be listed here when it opens."}
              </p>
            </>
          )}
        </dialog>
      )}
    </Panels.Provider>
  );
}
