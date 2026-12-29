import Image from "next/image";
import { Arrow, Kiss, Spark, Wordmark } from "./Brand";
import { Launch } from "./Interactions";
import { Icon } from "./Icon";
export function Navigation() {
  return (
    <header className="nav">
      <a href="#cover" aria-label="Allegedly cover">
        <Kiss />
        <span>ISSUE 001</span>
      </a>
      <nav aria-label="Main navigation">
        <a href="#how">How it works</a>
        <a href="#templates">Templates</a>
      </nav>
      <div>
        <Launch kind="launch" signIn className="login">
          Log in
        </Launch>
        <Launch kind="launch" className="pill">
          Get started
          <Icon name="out" />
        </Launch>
        <Launch kind="menu" className="hamb" label="Open contents">
          <i />
          <i />
        </Launch>
      </div>
    </header>
  );
}
export function Cover() {
  return (
    <section className="cover" id="cover">
      <div className="wrap cover-inner">
        <Wordmark />
        <div className="cover-art">
          <Image
            className="portrait"
            src="/assets/photography/cover-confidantes.webp"
            width={1200}
            height={1000}
            sizes="(max-width: 700px) 100vw, 61vw"
            alt="Two dark-skinned Black friends share a secret. One looks over her pink glasses, smartphone in hand."
            preload
          />
          <div className="burst">
            <span>
              SHE HAS
              <br />
              RECEIPTS!
            </span>
          </div>
          <Spark className="s1" />
          <span className="cover-heart" aria-hidden="true" />
          <div className="note">
            between us,
            <br />
            obviously.
          </div>
          <Arrow />
          <div className="barcode" aria-hidden="true">
            <i />0 00126 00407 1
          </div>
        </div>
        <div className="cover-copy">
          <div className="edition">
            <i /> THE GROUP CHAT EDITION
          </div>
          <h1>
            GIRL, I HAVE
            <br />
            <span>
              TEA.
              <svg viewBox="0 0 250 25" aria-hidden="true">
                <path d="M4 12Q107 -1 246 6M17 22Q130 7 226 13" />
              </svg>
            </span>
          </h1>
          <p>
            Turn your gist into a private story your friends can tap through.
          </p>
          <div className="actions">
            <Launch kind="launch" className="button">
              Spill the tea
              <Icon name="out" />
            </Launch>
            <Launch kind="demo" className="watch">
              <b aria-hidden="true">
                <Icon name="play" alone />
              </b>{" "}
              Watch a demo
            </Launch>
          </div>
        </div>
        <span className="cover-star" aria-hidden="true" />
      </div>
    </section>
  );
}
export function Ticker() {
  const words = [
    "Plot twists",
    "Voice notes",
    "Receipts",
    "Live reactions",
    "Private links",
    "Secret reveals",
    "Polls",
    "Breaking news",
    "The girls have spoken",
  ];
  return (
    <div className="ticker">
      <div>
        {[0, 1].map((i) => (
          <div key={i} aria-hidden={i === 1}>
            {words.map((w) => (
              <span key={w}>★　{w}</span>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
