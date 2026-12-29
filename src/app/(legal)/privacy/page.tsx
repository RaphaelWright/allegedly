import type { Metadata } from "next";
import Link from "next/link";
import { legal } from "../legal";

export const metadata: Metadata = {
  title: "Privacy · Allegedly.",
  description: "What Allegedly collects, who can see it and how to delete it.",
};
const Mail = () => <a href={"mailto:" + legal.contact}>{legal.contact}</a>;

// Every statement here describes the code as it is. When that changes, change
// this page and its date in the same commit.
export default function Page() {
  return (
    <>
      <h1>Between us.</h1>
      <div className="short">
        <p>
          <b>The short version:</b> your stories are private unless you send
          someone a link. We don’t sell your information, show ads or use
          tracking or analytics. You can delete your account, and everything in
          it, from your Profile.
        </p>
      </div>
      <p>
        Allegedly is run by {legal.company} (“we”). This notice covers the
        website, the app and the private links people send from it.
      </p>

      <h2>If you have an account</h2>
      <ul>
        <li>
          <b>Your sign-in:</b> your email address and password. We pass your
          password straight to WorkOS, our sign-in provider, and don’t store it
          ourselves. When you sign in, WorkOS also gets your IP address and
          browser type, to spot suspicious attempts. If you use Google, Google
          shares your basic profile, such as your name and email.
        </li>
        <li>
          <b>Your profile:</b> your display name, username, chosen look, your
          profile picture if you add one, and when you confirmed your age and accepted our terms.
        </li>
        <li>
          <b>What you make:</b> titles, text, drawings, votes you set up,
          pictures and voice notes. We remove hidden details from uploads, such
          as where a photo was taken.
        </li>
        <li>
          <b>Your links:</b> the name you give each one, its settings and who
          has opened it. We store links and PINs in a scrambled form that we
          can’t turn back into the original.
        </li>
        <li>
          <b>Stories you keep:</b> if you save a friend’s story to your Desk, we
          connect it to your account. We don’t tell them.
        </li>
        <li>
          <b>Notifications, if you turn them on:</b> the address your browser
          gives us for sending them, and the keys that encrypt them. They never
          include titles, names or what anyone wrote. We delete the address when
          you turn them off, sign out or delete your account.
        </li>
      </ul>

      <h2>If you work on a case</h2>
      <p>
        A case in Detective Mode holds only what its members add: clues, dates,
        strings, pictures, voice notes and chat messages. We don’t look anyone
        up, follow them or collect anything about them ourselves.
      </p>
      <ul>
        <li>
          Everyone on the case sees the whole board and chat, and the display
          name of whoever added each thing.
        </li>
        <li>
          Whoever opened the case can turn it into a story. That puts copies of
          the pictures and voice notes they pick in their own Receipts, and
          those copies stay if you later cover, crop or delete yours.
        </li>
        <li>
          Whoever opened the case can also make a viewing link. Anyone who has
          it can see the case name and every clue and string, including pictures
          and voice notes, without an account. It leaves out the chat and who
          pinned what. The board tells everyone on the case while a link is on.
          We count how many times it’s opened and show that number to whoever
          opened the case. We don’t record who opened it.
        </li>
        <li>
          If you leave or are removed, what you pinned stays, and only whoever
          opened the case can take it down. Deleting a file from your Receipts
          still takes it off every board. The chat keeps the last 300 messages.
        </li>
      </ul>

      <h2>If someone sent you a link</h2>
      <p>You don’t need an account. We keep:</p>
      <ul>
        <li>the name you type, if you give one</li>
        <li>your comments, votes and stickers</li>
        <li>when you first opened it and the last slide you saw</li>
        <li>a cookie that lets this browser open the story again</li>
      </ul>
      <p>
        Whoever sent it can see your name, your comments and when you first
        opened it. They see votes and stickers as totals without names, though
        in a small group they might guess. We don’t show them how far you got.
        Other people on the same link can see your name and comments.
      </p>
      <p>
        If the link marks its copies, your name and a code made for this browser
        are written across the story on your screen. Whoever sent it can see
        which guest a code belongs to. The page tells you before you open it.
      </p>

      <h2>If you report a story</h2>
      <p>
        We keep the reason you pick, what you write and whether it’s about you.
        If you want a reply, we keep your email address until we close the
        report, then erase it from there. We don’t record who you are otherwise,
        and we never tell the person who made the story who reported it, or that
        anyone did.
      </p>

      <h2>If someone reports a leak</h2>
      <p>
        Whoever made a story can tell us that a copy of it got out. We keep
        where they saw it, the code on the copy, what they write, and their
        email address until we close the report. If the code matches a guest, we
        can see the name that guest gave, and their account if they kept the
        story on their Desk. We don’t tell the guest about the report.
      </p>

      <h2>Who else can see things</h2>
      <p>
        Anyone with a working link, and its PIN if it has one, can open the
        story. They can also take screenshots, which we can’t prevent or undo.
        Scratch-offs and envelopes are for drama: the hidden words are still
        sent to the viewer’s browser. To hide something for good, use Crop or
        cover on the picture.
      </p>
      <p>
        Stories are encrypted on their way to and from us, but they are not
        end-to-end encrypted. That means we could technically open them. We’ll
        only do that to fix a problem you’ve asked us about, to look into a
        report, or when the law requires it. Each time, we record who opened it
        and why. We can see account details and numbers, such as how many links
        a story has, without opening it.
      </p>

      <h2>Companies that help us run it</h2>
      <p>They handle information for us so the app can work:</p>
      <ul>
        <li>
          <b>Cloudflare</b> runs the website and stores pictures and voice notes
        </li>
        <li>
          <b>Railway</b> runs the service behind it
        </li>
        <li>
          <b>Neon</b> stores the database
        </li>
        <li>
          <b>WorkOS</b> handles accounts and sign-in
        </li>
        <li>
          <b>Resend</b> sends account emails, such as sign-in codes
        </li>
        <li>
          <b>Your browser’s maker</b>, such as Google, Apple, Mozilla or
          Microsoft, delivers notifications if you turn them on. They are
          encrypted, so it sees when one is sent but not what it says
        </li>
      </ul>
      <p>
        Our main servers are in the United States, so your information is
        probably stored outside your country. Like most hosts, these companies
        may keep short-term technical logs that include IP addresses. We may
        also share information when the law requires it.
      </p>

      <h2>Cookies and your browser</h2>
      <p>
        We only use cookies the app needs: one keeps you signed in, one holds
        your place for ten minutes while you confirm your email, one keeps a
        case invite for up to half an hour while you sign in, and one remembers
        each private link you’ve opened, for as long as the link works and up to
        400 days. This browser remembers your last selection in the public template
        gallery. This tab remembers which shared boards it has
        opened, so a reload isn’t counted twice. It also keeps unsent gistboard edits until they save or you
        sign out here. The slide editor also keeps unsent edits in this browser.
        Signing out doesn’t remove those slide edits, so be careful on a shared
        computer.
      </p>

      <h2>How long we keep it</h2>
      <ul>
        <li>
          Your stories, links, cases and receipts stay until you delete them or
          your account.
        </li>
        <li>
          A link that has expired or been turned off stops working, but the
          comments and votes people left stay with the story until you delete
          it.
        </li>
        <li>
          When you delete your account, your stories and links go immediately
          and your files within minutes, or later if storage is having trouble.
          Database backups can hold deleted information for a limited time
          afterwards.
        </li>
        <li>
          After that we keep only a scrambled code that stops the deleted
          account from being reopened.
        </li>
        <li>
          Deleting your account also deletes cases you opened, for everyone on
          them, and your clues and messages on other people’s cases. Copies
          already used in someone else’s story stay with that story.
        </li>
        <li>
          Reports, and our own record of stories we opened or took down and
          accounts we suspended, stay after the story or account is deleted. The
          record holds internal codes and our notes, not the story.
        </li>
        <li>
          Comments and votes you left on other people’s stories stay there,
          without a connection to your account.
        </li>
      </ul>

      <h2>Your choices</h2>
      <p>
        You can change or delete your stories, turn off links, remove guests and{" "}
        <Link href="/desk/profile">delete your account</Link> yourself. You can
        delete your own comments from the browser you wrote them in.
      </p>
      <p>
        You can also email us to ask for a copy of your information, to correct
        it or to have it deleted. Depending on where you live, you may have
        other rights, including complaining to your local privacy regulator. We
        use your information to run the service you asked for, to keep it safe
        and to follow the law.
      </p>

      <h2 id="about-you">If a story is about you</h2>
      <p>
        You don’t need an account to ask us about it. Email <Mail /> and{" "}
        <Link href="/terms#report">tell us what we need to find it</Link>. If
        you have the private link, you can also report it from there.
      </p>

      <h2>Age</h2>
      <p>
        Allegedly is for people aged 18 and over. If you think someone younger
        is using it, tell us and we’ll delete their account.
      </p>

      <h2>Changes</h2>
      <p>
        If we change this notice, we’ll update the date below. If the change
        matters, we’ll tell people with an account before it takes effect.
      </p>
      <p>
        Questions go to <Mail />.
      </p>
    </>
  );
}
