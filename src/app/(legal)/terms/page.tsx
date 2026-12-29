import type { Metadata } from "next";
import Link from "next/link";
import { legal } from "../legal";

export const metadata: Metadata = {
  title: "Terms · Allegedly.",
  description: "The rules for telling stories on Allegedly.",
};
const Mail = () => <a href={"mailto:" + legal.contact}>{legal.contact}</a>;

export default function Page() {
  return (
    <>
      <h1>House rules.</h1>
      <div className="short">
        <p>
          <b>The short version:</b> be 18 or over, tell your own stories, and
          don’t use Allegedly to hurt anyone. Your stories stay yours. We can
          remove things that break the rules.
        </p>
      </div>
      <p>
        These terms are an agreement between you and {legal.company} (“we”). By
        making an account or opening a private link, you agree to them. Our{" "}
        <Link href="/privacy">privacy notice</Link> explains what happens to
        your information.
      </p>

      <h2>Who can use it</h2>
      <p>
        You must be 18 or over. That goes for making stories and for opening
        them. Give us an email address you can use, keep your password to
        yourself, and tell us if someone else gets into your account.
      </p>

      <h2>Your stories are yours</h2>
      <p>
        You own what you make. You let us store it, process it and show it to
        the people you share it with, only so we can run the service. That
        permission ends when you delete it, apart from backups that clear
        themselves over time.
      </p>
      <p>
        You’re responsible for what you share. Make sure you have the right to
        use the pictures, recordings and messages you add, and get permission
        before including someone else’s private details.
      </p>

      <h2>What’s not allowed</h2>
      <p>Funny and dramatic are fine. Don’t use Allegedly to:</p>
      <ul>
        <li>harass, bully, threaten or stalk anyone</li>
        <li>
          share intimate pictures or recordings of someone without their consent
        </li>
        <li>post sexual content involving anyone under 18</li>
        <li>
          share private details such as home addresses, phone numbers, ID or
          bank details, or medical information without permission
        </li>
        <li>
          state something false as fact in a way that could damage someone’s
          reputation
        </li>
        <li>attack people for who they are</li>
        <li>pretend to be someone else to deceive people</li>
        <li>
          pass on screenshots or copies of someone’s private story without their
          permission, unless you’re reporting it, getting help or advice, or the
          law allows or requires it
        </li>
        <li>break the law, or help someone else to</li>
        <li>
          get around PINs or approvals, break into accounts, or overload the
          service
        </li>
      </ul>
      <p>Calling something “alleged” doesn’t make it okay.</p>

      <h2 id="report">Report a story</h2>
      <p>
        If a story breaks these rules or shares something private about you, use{" "}
        <b>Report this story</b> at the bottom of its private link. You don’t
        need an account, or its PIN. If the link no longer works or you don’t
        have it, email <Mail /> and include:
      </p>
      <ul>
        <li>the private link, if you have it, or who sent it and when</li>
        <li>what’s wrong and which slide it’s on</li>
        <li>whether it’s about you</li>
      </ul>
      <p>
        Please don’t send us intimate pictures; describe them instead. We won’t
        tell the person who made the story who reported it. If someone is in
        immediate danger, contact your local emergency services first.
      </p>

      <h2>What we can do</h2>
      <p>
        We can take a story down, which stops its links, or suspend or close an
        account that breaks these rules or puts people at risk. A suspended
        account can’t be used, and links to its stories stop working. You can
        still delete it. When we reasonably can, we’ll tell you why, and you can
        reply if you think we got it wrong. We may pass information to the
        authorities when the law requires it or someone is in danger.
      </p>

      <h2>Leaving</h2>
      <p>
        You can stop at any time and{" "}
        <Link href="/desk/profile">delete your account</Link> from your Profile.
        It happens right away and we can’t undo it.
      </p>

      <h2>The service</h2>
      <p>
        Allegedly is new and still changing. It’s free at the moment. We’ll
        never charge you without asking first. We work to keep it running and
        your stories safe, but we can’t promise it will always be available or
        free of mistakes, so keep your own copy of anything important.
      </p>

      <h2>If something goes wrong</h2>
      <p>
        As far as the law allows, the service is provided as it is, and we
        aren’t responsible for what people put in their stories, for screenshots
        or copies others make, or for losses we couldn’t reasonably have
        expected. Nothing here limits rights or responsibilities that the law
        says can’t be limited.
      </p>

      <h2>Changes and disputes</h2>
      <p>
        If we change these terms, we’ll update the date below. If the change
        matters, we’ll tell people with an account before it takes effect. If
        you disagree with it, you can delete your account.
      </p>
      <p>
        If we fall out, email us first and we’ll try to sort it out. Otherwise,
        the laws of the place where {legal.company} is based apply, along with
        any consumer rights you have where you live.
      </p>
    </>
  );
}
