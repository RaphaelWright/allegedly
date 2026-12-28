"use client";

import Image from "next/image";
import { useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Icon } from "@/components/Icon";

type Chapter = {
  title: string;
  text: string;
  receipt?: { file: string; alt: string };
  toast?: boolean;
};

const cast = [
  { name: "Ama", role: "Narrator and birthday girl" },
  { name: "Esi", role: "Ama’s best friend" },
  { name: "Kwame", role: "Ama’s dad" },
  { name: "Kojo", role: "Esi’s dad" },
];

const chapters: Chapter[] = [
  {
    title: "Nobody was playing poker.",
    text: "My best friend found my dad’s front tooth in her dad’s bedroom the morning of my twenty-fifth birthday. By lunch, the tooth was the least interesting thing on the table.",
  },
  {
    title: "About the tooth.",
    text: "Dad lost it playing five-a-side in 2006. He takes the replacement out to sleep. Growing up, I knew he was properly mad when he put it back in to finish an argument.",
  },
  {
    title: "Friday was sacred.",
    text: "Our dads had played cards on Fridays since Esi and I were little. After both their divorces, Dad started packing an overnight bag. At the time I thought, good for him. A hobby that requires clean pants.",
  },
  {
    title: "The alibi.",
    text: "The night before my birthday I’d asked Dad to collect the cake first thing. This was his excuse for making me go myself.",
    receipt: {
      file: "poker-night",
      alt: "Friday, 10:46 pm. Dad: Staying at Uncle Kojo’s. Long game. Ama: You lost the car again. Dad: That was ONE TIME. And it was a model car.",
    },
  },
  {
    title: "Then Esi texted.",
    text: "I was in the bakery trying to get them to scrape the extra H off “Happy Birthday Amah.” I read her last message twice.",
    receipt: {
      file: "saturday-morning",
      alt: "Saturday, 8:07 am. Esi: Your dad left something here. Ama: His wallet again. Esi: His actual front tooth, Ama. In a glass. On my dad’s side of the bed.",
    },
  },
  {
    title: "I took the cake to Kojo’s.",
    text: "Esi opened the door holding the glass at arm’s length. In the kitchen, my dad was making eggs in Kojo’s blue dressing gown. Kojo leaned past him for the salt and kissed him on the shoulder. Neither of them had heard us come in.",
  },
  {
    title: "Eight months.",
    text: "Dad saw the glass. Then he saw me. He turned the gas off. “Kojo and I have been sleeping together,” he said. “Since August.” Esi set his tooth down beside the marmalade. Kojo pulled a chair out for him. It was such a small, married sort of thing to do that I finally understood.",
  },
  {
    title: "The boring Tuesday.",
    text: "Kojo told us it started on a Tuesday. Dad had come over to fix a cupboard hinge. They ate leftover stew on the floor because the hinge took four hours. When Dad got up to leave, Kojo kissed him. The cupboard still hangs crooked.",
  },
  {
    title: "Esi put the kettle on.",
    text: "I was counting backwards through eight months of Fridays. Esi was thinking about Christmas. “You ate lunch alone,” she told her dad. “He was ten minutes away at ours. I’d have set another place.” That was the bit that made Kojo sit down.",
  },
  {
    title: "One more confession.",
    text: "Dad said they’d wanted to see where it went before telling us. Then he admitted something worse. That fancy shaving cream I’d bought him for Christmas, the one he said smelled too flowery. He’d bought Kojo a second tin so he could use it at both houses.",
  },
  {
    title: "Cake for breakfast.",
    text: "Esi found four forks. Dad put his tooth back in. Kojo cut the H off my name and ate it before anyone could sing. All four of us had seconds, standing round the counter in our socks.",
  },
  {
    title: "To the happy card sharks.",
    text: "At my birthday dinner that night, Esi raised her glass. “Eight months,” she said, “and between them they still couldn’t come up with a second hobby.” I got five seconds of the toast before I dropped my phone laughing.",
    toast: true,
  },
  {
    title: "Next Friday.",
    text: "Dad texted, “Dinner at Kojo’s. Taking my toothbrush. Home Saturday.” A minute later came a photo of two toothbrushes already in the holder. Then a correction. “Apparently I live here on weekends.” I sent him the number of a decent carpenter.",
  },
];

export default function Story() {
  const [step, setStep] = useState(0);
  const reduced = useReducedMotion();
  const chapter = chapters[step];
  const last = step === chapters.length - 1;
  const go = (direction: number) =>
    setStep((current) => Math.min(chapters.length - 1, Math.max(0, current + direction)));

  return (
    <article
      className={"story slide-" + step}
      onKeyDown={(event) => {
        if ((event.target as HTMLElement).closest("audio")) return;
        if (event.key === "ArrowRight") go(1);
        if (event.key === "ArrowLeft") go(-1);
      }}
    >
      <div className="progress" aria-hidden="true">
        {chapters.map(({ title }, i) => (
          <i key={title} className={i <= step ? "filled" : ""} />
        ))}
      </div>
      <small>POKER NIGHT　/　{String(step + 1).padStart(2, "0")} OF {chapters.length}</small>
      <motion.div
        key={chapter.title}
        className="story-body"
        initial={{ opacity: reduced ? 1 : 0, y: reduced ? 0 : 8 }}
        animate={{ opacity: 1, y: 0 }}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest("audio") || last) return;
          const bounds = event.currentTarget.getBoundingClientRect();
          go(event.clientX < bounds.left + bounds.width * 0.28 ? -1 : 1);
        }}
      >
        <h2 aria-live="polite">{chapter.title}</h2>
        <p>{chapter.text}</p>
        {step === 0 && (
          <>
            <small className="demo-credit">A fictional gist by Ama</small>
            <section className="demo-cast" aria-labelledby="demo-cast-title">
              <h3 id="demo-cast-title">The cast</h3>
              <dl>
                {cast.map(({ name, role }) => (
                  <div key={name}>
                    <dt>{name}</dt>
                    <dd>{role}</dd>
                  </div>
                ))}
              </dl>
            </section>
          </>
        )}
        {chapter.receipt && (
          <Image
            className="demo-receipt"
            src={`/assets/demo/${chapter.receipt.file}.webp`}
            width={820}
            height={650}
            sizes="(max-width: 460px) 80vw, 345px"
            alt={chapter.receipt.alt}
          />
        )}
        {chapter.toast && (
          <>
            <Image
              className="demo-toast"
              src="/assets/demo/birthday-toast.webp"
              width={800}
              height={533}
              sizes="(max-width: 460px) 80vw, 345px"
              alt="Ama and Esi clink glasses over birthday cake."
            />
            <div className="demo-recording">
              <small>AMA’S RECORDING · BIRTHDAY DINNER</small>
              <audio controls preload="none" aria-label="Play the birthday toast" src="/assets/demo/birthday-toast.m4a" />
              <p>Glasses clink and both friends laugh.</p>
            </div>
          </>
        )}
      </motion.div>
      <div className="story-nav">
        <button disabled={!step} onClick={() => go(-1)}>
          <Icon name="left" lead />
          Back
        </button>
        {last ? (
          <button onClick={() => setStep(0)}>Restart<Icon name="restart" /></button>
        ) : (
          <button onClick={() => go(1)}>Next<Icon name="right" /></button>
        )}
      </div>
    </article>
  );
}
