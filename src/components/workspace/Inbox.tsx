"use client";
import { SubmitButton } from "@/components/workspace/SubmitButton";
import { useEffect } from "react";
import type { Inbox as Contents } from "@allegedly/contracts";
import { markAllSeen, markSeen } from "@/app/desk/inbox-actions";
import { Icon } from "@/components/Icon";
import { date, useDevice } from "./device";

type Item = Contents["items"][number];
const some = (count: number, one: string, many: string) =>
  count ? [count + " new " + (count === 1 ? one : many)] : [];
const news = (item: Item) => [
  ...some(item.comments, "comment", "comments"),
  ...some(item.votes, "vote", "votes"),
  ...some(item.reactions, "sticker", "stickers"),
];

/** Mark a gist's answers as read once its results are on screen. */
export function Seen({ gist, asOf }: { gist: string; asOf: string }) {
  useEffect(() => {
    // Worst case it stays unread, which is not worth an error message.
    markSeen(gist, asOf).catch(() => {});
  }, [gist, asOf]);
  return null;
}

export function Inbox({ inbox }: { inbox: Contents | null }) {
  const device = useDevice();
  if (!inbox)
    return (
      <p role="alert">
        Something isn’t adding up. Your inbox didn’t load, so try again in a
        minute.
      </p>
    );
  if (!inbox.items.length)
    return (
      <p>
        Suspiciously quiet. Votes, stickers and comments on your gists show up
        here.
      </p>
    );
  return (
    <>
      {inbox.items.some((item) => news(item).length) && (
        <form action={markAllSeen.bind(null, inbox.asOf)}>
          <SubmitButton className="text-link inbox-clear" pendingLabel="Marking as read…">Mark all as read</SubmitButton>
        </form>
      )}
      <ul className="inbox">
        {inbox.items.map((item) => {
          const fresh = news(item);
          return (
            <li
              key={item.gist}
              data-new={fresh.length > 0 || item.waiting > 0 || undefined}
            >
              <h2>{item.title}</h2>
              <small>
                {fresh.join(" · ") ||
                  (item.waiting ? "Someone’s at the door" : "Nothing new")}
                {device && " · " + date(item.at)}
              </small>
              {item.latest && (
                <blockquote>
                  <b>{item.latest.name}</b> {item.latest.text}
                </blockquote>
              )}
              {item.waiting > 0 && (
                <a
                  className="button"
                  href={"/desk/gists/" + item.gist + "/share"}
                  aria-label={
                    item.waiting + " waiting to be let in to " + item.title
                  }
                >
                  {item.waiting} waiting to be let in
                  <Icon name="out" />
                </a>
              )}
              <a
                className="text-link"
                href={"/desk/gists/" + item.gist + "/responses"}
                aria-label={"What the girls said about " + item.title}
              >
                What the girls said
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}
