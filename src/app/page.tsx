import Image from "next/image";
import { Cover, Navigation, Ticker } from "@/components/Cover";
import { Wordmark, Kiss } from "@/components/Brand";
import { Icon } from "@/components/Icon";
import { Experience, Launch } from "@/components/Interactions";
import StoryDeck from "@/features/Deck";
import CaseDemo from "@/features/CaseDemo";
import Desk from "@/features/Desk";
import { faq } from "@/features/content";
import Observer from "@/components/Observer";
import { legal } from "./(legal)/legal";
function Problem() {
  return (
    <section className="section split problem">
      <div>
        <h2>
          The group chat
          <br />
          is <span className="pencil-circle">confused.</span>
        </h2>
        <p>
          Thirty screenshots. Seven voice notes. Three different timelines. And
          someone still asking, “Wait, who’s that?”
        </p>
      </div>
      <div className="chat">
        <small>47 UNREAD MESSAGES</small>
        {[
          ["Mina", "Wait, start again."],
          ["Jo", "Who’s Michael?"],
          ["Bea", "Girl, I just woke up."],
          ["Mina", "Send the screenshot."],
        ].map(([who, msg]) => (
          <div key={msg}>
            <b>{who}</b>
            {msg}
          </div>
        ))}
        <em>There has to be a better way.</em>
      </div>
    </section>
  );
}
function How() {
  return (
    <section className="wash" id="how" tabIndex={-1}>
      <div className="section">
        <h2>So basically…</h2>
        <p>Here’s how to turn a situation into a production.</p>
        <div className="steps">
          {[
            [
              "Spill",
              "Tell us what happened. Add your screenshots, photos, voice notes and all the necessary context.",
              "RECEIPTS",
            ],
            [
              "Make it dramatic",
              "Pick a theme. Add captions, polls, reactions and a perfectly timed plot twist.",
              "The plot thickens!",
            ],
            [
              "Summon the girls",
              "Share one private link and let the reactions begin.",
              "You’ve been summoned.",
            ],
          ].map(([t, p, art], i) => (
            <article key={t}>
              <div className={"stationery object-" + i}>
                <i>{art}</i>
              </div>
              <small>STEP 0{i + 1}</small>
              <h3>{t}</h3>
              <p>{p}</p>
            </article>
          ))}
        </div>
        <a className="text-link" href="#demo">
          Okay, I’m listening
          <Icon name="out" />
        </a>
      </div>
    </section>
  );
}
function Office() {
  return (
    <section id="office" tabIndex={-1} className="office">
      <div className="section split">
        <div>
          <small>DEVELOPING STORY</small>
          <h2>
            Got office
            <br />
            gist?
          </h2>
          <p>
            If it’s still developing, develop it on Allegedly. Start with what
            you know, add each update as it lands, and publish again. Your
            friends keep the same link.
          </p>
          <Launch kind="launch" className="button">
            Start the file
            <Icon name="out" />
          </Launch>
          <p className="fine">
            Change the names, and leave confidential work out of it.
          </p>
        </div>
        <div className="memo">
          <small>INTERNAL MEMO</small>
          <h3>Re: the fourth-floor situation</h3>
          <ol>
            {[
              ["MON 09:10", "Two people. One “dentist appointment”."],
              ["WED 13:45", "Matching lunch boxes. Matching."],
              ["FRI 16:55", "HR has booked the big meeting room."],
            ].map(([when, what]) => (
              <li key={when}>
                <small>{when}</small>
                {what}
              </li>
            ))}
          </ol>
          <em>Unfortunately, there’s more.</em>
        </div>
      </div>
    </section>
  );
}
function Detective() {
  return (
    <section id="detective" tabIndex={-1} className="detective">
      <div className="section split">
        <div>
          <small>DETECTIVE MODE</small>
          <h2>
            Something isn’t
            <br />
            adding up.
          </h2>
          <p>
            Open a case, pin what you know and tie the clues together. Work it
            out alone or bring the girls in.
          </p>
          <ul>
            <li>
              <b>Pin the evidence.</b> Notes, screenshots, voice notes and the
              people involved.
            </li>
            <li>
              <b>Know what’s real.</b> Mark what you saw, what you heard and
              what’s just a hunch.
            </li>
            <li>
              <b>Bring the squad.</b> Up to 12 of you on one board, with a group
              chat.
            </li>
            <li>
              <b>Close the case.</b> Turn the board into a gist everyone can tap
              through.
            </li>
          </ul>
          <Launch kind="launch" className="button">
            Open a case
            <Icon name="out" />
          </Launch>
          <p className="fine">
            Good detectives play fair. A board holds only what you and your
            friends pin. We don’t track anyone or look them up.
          </p>
        </div>
        <CaseDemo />
      </div>
    </section>
  );
}
function Privacy() {
  return (
    <section id="privacy" tabIndex={-1} className="privacy">
      <div className="section split">
        <Image
          className="privacy-photo"
          src="/assets/photography/sealed-invitation.webp"
          width={960}
          height={640}
          sizes="(max-width: 700px) 76vw, 460px"
          alt="A sealed pink envelope passing from one hand to another"
        />
        <div>
          <h2>
            Between us.
            <br />
            Obviously.
          </h2>
          <p>
            Choose who gets the link, who gets to watch and when the story
            disappears.
          </p>
          <small>WHAT YOU CONTROL</small>
          <ul>
            {[
              "Private links",
              "Who gets let in",
              "Links that expire",
              "A PIN, if you want one",
              "Covering names in screenshots",
              "Taking it all back",
            ].map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
          <p className="fine">
            Share responsibly. Ask before including someone else’s personal
            details. <a href="/privacy">Read the privacy notice</a>
          </p>
        </div>
      </div>
    </section>
  );
}
export default function Home() {
  return (
    <Experience>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Navigation />
      <main id="main">
        <Cover />
        <Ticker />
        <Problem />
        <How />
        <section id="demo" className="demo-section">
          <div className="section split">
            <div>
              <h2>
                You had to
                <br />
                be there.
              </h2>
              <p>A birthday cake, a missing front tooth, and the truth about our dads’ Friday nights.</p>
              <Launch kind="demo" className="button">
                Watch a demo
                <Icon name="play" />
              </Launch>
            </div>
            <Launch kind="demo" className="demo-cover">
              <small>POKER NIGHT　/　01</small>
              <strong>
                Nobody
                <br />
                was playing
                <br />
                <i>poker.</i>
              </strong>
              <span>
                Open the story
                <Icon name="play" />
              </span>
            </Launch>
          </div>
        </section>
        <section id="templates" tabIndex={-1} className="section">
          <h2>
            How dramatic
            <br />
            are we being?
          </h2>
          <p>Every situation deserves the right presentation.</p>
          <StoryDeck />
        </section>
        <Office />
        <section className="desk-section">
          <div className="section">
            <h2>Bring the receipts.</h2>
            <Desk />
          </div>
        </section>
        <Detective />
        <Privacy />
        <section className="section faq split" id="faq" tabIndex={-1}>
          <div>
            <h2>
              You have
              <br />
              questions.
            </h2>
            <em>We have answers. Allegedly.</em>
          </div>
          <div>
            {faq.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="closing">
          <div className="wrap">
            <Kiss />
            <h2>
              So…
              <br />
              what happened?
            </h2>
            <p>The girls are waiting.</p>
            <Launch kind="launch" className="button">
              Spill the tea
              <Icon name="out" />
            </Launch>
          </div>
        </section>
      </main>
      <footer className="wrap">
        <div>
          <small>ISSUE 001</small>
          <nav aria-label="Footer">
            <a href="#how">How it works</a>
            <a href="#templates">Templates</a>
            <a href="#detective">Detective Mode</a>
            <Launch kind="demo">Watch a demo</Launch>
            <a href="/privacy">Privacy</a>
            <a href="/terms">Terms</a>
            <a href={"mailto:" + legal.contact}>Contact</a>
          </nav>
        </div>
        <Wordmark />
        <small>For legal reasons, it’s all alleged.</small>
      </footer>
      <Observer />
    </Experience>
  );
}
