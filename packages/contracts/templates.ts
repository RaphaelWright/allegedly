import { aesthetics } from "./story.js";
import type { SpillBoard } from "./spill.js";

type Template = {
  label: string;
  title: string;
  purpose: string;
  /** These headings also become editable moment labels on a new board. */
  beats: [string, string][];
};

export const templateGuide: Record<SpillBoard["template"], Template> = {
  Classified: {
    label: "CASE FILE 001",
    title: "The missing MoMo deposit",
    purpose: "Build a case from a claim, a receipt and the detail that settles it.",
    beats: [
      ["The claim", "Our tailor said nobody had sent the deposit for the bridesmaids’ dresses."],
      ["Exhibit A", "Abena’s MoMo receipt showed the transfer. The last digit of the number looked wrong."],
      ["Finding", "It belonged to the bride. She’d been collecting for her own surprise."],
    ],
  },
  "Hot Off The Press": {
    label: "WEEKEND EDITION",
    title: "Two chairs at Osu",
    purpose: "Break one piece of news, name your source and publish the update.",
    beats: [
      ["Front page", "Nii brought a date to our usual Friday spot in Osu. His ex pulled up a chair."],
      ["On the record", "The waiter said all three had asked for separate menus and one slice of cake."],
      ["Late edition", "The date was a baker. The ex was ordering her wedding cake. Nii was paying off a bet."],
    ],
  },
  "Dear Diary": {
    label: "SATURDAY · 6:10 AM",
    title: "Waakye for two",
    purpose: "Tell a small personal story through a detail, a confession and an afterthought.",
    beats: [
      ["This morning", "I ordered two packs of waakye out of habit. First Saturday since my sister moved out."],
      ["What I kept quiet", "I nearly told the seller to take one back. Instead I got extra gari the way my sister likes it."],
      ["P.S.", "She was at my gate with two spoons. Her new place has no cooker yet."],
    ],
  },
  "The Documentary": {
    label: "FIELD RECORDING",
    title: "Last light in Jamestown",
    purpose: "Reconstruct one event in scenes, with an eyewitness and a final shot.",
    beats: [
      ["Opening shot", "At dusk the projector died halfway through our courtyard screening in Jamestown."],
      ["Eyewitness", "My little cousin swore the screen went black exactly when the thief opened the door."],
      ["Final frame", "By torchlight, six neighbours acted out six endings. Nobody wanted the power back."],
    ],
  },
  "Your Honour": {
    label: "FAMILY COURT",
    title: "The last kelewele",
    purpose: "Put a friendly dispute on trial. Give both sides a hearing before the ruling.",
    beats: [
      ["The charge", "Someone ate the last of my kelewele and put the empty bag back in the fridge."],
      ["The defence", "My brother said he only took the groundnuts. His shirt told a different story."],
      ["The ruling", "Mum sentenced us both to buy another bag. She kept the evidence."],
    ],
  },
  "Corporate Baddie": {
    label: "EXPENSE REVIEW",
    title: "Budget vs. brunch",
    purpose: "Give a chaotic plan an office-style review. Compare the target, actuals and next steps.",
    beats: [
      ["The target", "Six friends. Brunch in East Legon. A firm ceiling of GH₵100 each."],
      ["The actuals", "By the time the birthday sparklers arrived, the spreadsheet needed another column."],
      ["Action item", "The friend who said ‘just one more round’ has been appointed treasurer."],
    ],
  },
  "The Lore": {
    label: "FROM THE SCRAPBOOK",
    title: "The yellow bowl",
    purpose: "Trace a friendship or family tradition through one keepsake and the hands it passed through.",
    beats: [
      ["First sighting", "In every Cape Coast holiday photo, Grandma is holding the same yellow bowl."],
      ["Years later", "I found it in my cousin’s first flat, full of keys. She thought it had always been hers."],
      ["Where it is now", "We filled it with oranges for Grandma’s birthday. She turned it over. Her sister’s name was underneath."],
    ],
  },
  "Emergency Broadcast": {
    label: "LIVE DESK",
    title: "The wrong cake",
    purpose: "Tell a fast-moving mishap in short bulletins. End with the all-clear.",
    beats: [
      ["First alert", "2:08 pm. The cake for Dad’s retirement lunch says ‘Congratulations, Baby Jayden.’"],
      ["Live update", "2:17 pm. A naming ceremony two streets away has just unboxed a tiny fondant briefcase."],
      ["All clear", "2:31 pm. The cakes crossed paths at the junction. Dad asked to keep the briefcase."],
    ],
  },
  "Trotro Diaries": {
    label: "ROUTE CARD",
    title: "Next stop, Madina",
    purpose: "Tell a journey stop by stop. Let the passengers, a detour and the arrival carry the story.",
    beats: [
      ["At the station", "I boarded at Circle with a birthday cake on my lap. The mate gave it strict instructions to stay upright."],
      ["Along the way", "At 37, a passenger saw the icing and started singing. Three rows joined in for a stranger they’d never met."],
      ["Last stop", "I reached Madina with a tilted cake and a recording for my mum. She played the recording twice."],
    ],
  },
  "Wedding Programme": {
    label: "ORDER OF EVENTS",
    title: "Auntie has the mic",
    purpose: "Set the running order for a family occasion, then tell the part nobody rehearsed.",
    beats: [
      ["On the programme", "At my cousin’s engagement in Kumasi, Auntie Mansa had two minutes to welcome the families."],
      ["Off the programme", "She unfolded a second sheet. Then she called the groom’s old headmaster to the front."],
      ["Vote of thanks", "He read one line from a school essay. At twelve, the groom had already written down the bride’s name."],
    ],
  },
};

export const templates = aesthetics.map((name) => ({ name, ...templateGuide[name] }));


/** A reusable outline contains headings only. Examples are hints for the writer. */
export function templateBoard(template: SpillBoard["template"]): SpillBoard {
  return {
    template,
    moments: templateGuide[template].beats.map(([when], index) => ({
      id: "outline-" + (index + 1),
      type: "text",
      when,
      text: "",
    })),
  };
}
