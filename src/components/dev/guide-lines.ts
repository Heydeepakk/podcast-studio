import type { Gesture, Mood } from "@/components/three/robot-guide-scene";

export type GuideLine = {
  text: string;
  gesture?: Gesture;
  mood?: Mood;
  /** Optional next step shown under the line. */
  cta?: { label: string; href: string };
};

/** What Bit says in "Meet your developer". Shuffled, so visitors keep hearing something new. */
export const MEET_LINES: GuideLine[] = [
  { text: "Websites, mobile apps, AI tools… if you can dream it, we can ship it. 🚀", gesture: "ThumbsUp" },
  { text: "Tell us your idea today. You'll get a fixed quote within 24 hours.", gesture: "Yes", cta: { label: "Get my quote", href: "/contact" } },
  { text: "Every week you get a live demo link. You watch your product grow. 👀", gesture: "Wave" },
  { text: "No jargon, no middlemen. You talk to the people writing your code.", gesture: "Yes" },
  { text: "Want to see real work? We've got live projects to show you.", gesture: "ThumbsUp", cta: { label: "See our builds", href: "#builds" } },
  { text: "Slow websites lose customers. Ours are fast by default. ⚡", gesture: "No" },
  { text: "Mobile first, always. Your customers live on their phones. 📱", gesture: "Yes" },
  { text: "Online store? Booking system? Dashboard? Let's build it. 🛠️", gesture: "ThumbsUp" },
  { text: "AI chatbots and automations that save you hours every week. 🤖", gesture: "Dance" },
  { text: "Curious how we work? Plan, build, ship. Simple as that.", gesture: "Wave", cta: { label: "Our process", href: "#process" } },
  { text: "Clean, typed, tested code. Future you will say thanks. 🙌", gesture: "Yes" },
  { text: "Surprise invoices? Not here. Clear scope, clear price.", gesture: "No", mood: "Angry" },
  { text: "Launch day is my favourite day. Let's make yours happen! 🎉", gesture: "Jump" },
  { text: "Already have an app that needs fixing or speeding up? We can help.", gesture: "ThumbsUp" },
  { text: "SEO-ready from day one, so Google can find you. 🔍", gesture: "Yes" },
  { text: "We don't disappear after launch. Hosting, fixes, new features: covered.", gesture: "Wave" },
  { text: "Small idea or big product, every project gets our full attention.", gesture: "ThumbsUp" },
  { text: "Psst… the best time to start was yesterday. The next best is now. ⏰", gesture: "Jump", mood: "Surprised" },
  { text: "Got a rough sketch on paper? That's enough to begin. ✏️", gesture: "Yes" },
  { text: "Scroll down to fly through the code. I'll wait right here. 😄", gesture: "Dance" },
  { text: "Ready? Let's turn your idea into a real product.", gesture: "Wave", cta: { label: "Start a project", href: "/contact" } },
];

/** Gestures Bit does when tapped, with a little surprise on his face. */
export const POKE_REACTIONS: { gesture: Gesture; mood?: Mood }[] = [
  { gesture: "Jump", mood: "Surprised" },
  { gesture: "Dance" },
  { gesture: "ThumbsUp" },
  { gesture: "Wave", mood: "Surprised" },
];

/** Section-aware tips for the docked guide, keyed by a CSS selector for the section. */
export const SECTION_TIPS: { selector: string; lines: GuideLine[] }[] = [
  {
    selector: "[aria-labelledby=zoom-title]",
    lines: [
      { text: "Keep scrolling: you're flying through real code! 🚀", gesture: "Dance" },
      { text: "Idea → clean code → launch. That's the trip your project takes.", gesture: "Yes" },
    ],
  },
  {
    selector: "#builds",
    lines: [
      { text: "These are real products we shipped. Tap one for the full story.", gesture: "ThumbsUp" },
      { text: "Like one of these? We can build something like it for you.", gesture: "Wave", cta: { label: "Talk to us", href: "/contact" } },
    ],
  },
  {
    selector: "[aria-labelledby=dev-services-title]",
    lines: [
      { text: "Not sure what you need? Share the idea, we'll suggest the right stack.", gesture: "Yes", cta: { label: "Ask us", href: "/contact" } },
      { text: "Website, app or AI: pick one, or mix them. We do all three.", gesture: "ThumbsUp" },
    ],
  },
  {
    selector: "#process",
    lines: [
      { text: "Fixed quote in 24h, then a live demo every week. No guessing.", gesture: "Yes" },
      { text: "You're in the loop at every step. That's a promise. 🤝", gesture: "Wave" },
    ],
  },
  {
    selector: "[aria-labelledby=dev-why-title]",
    lines: [
      { text: "Fast, secure, mobile-first. The boring stuff, done right. ✅", gesture: "ThumbsUp" },
      { text: "Slow, messy code costs you customers. We don't ship that.", gesture: "No" },
    ],
  },
  {
    selector: "[aria-labelledby=dev-cta-title]",
    lines: [
      { text: "This is it! One message and we start building. 🎉", gesture: "Jump", cta: { label: "Start a project", href: "/contact" } },
      { text: "Go on, say hi. I don't bite… I'm made of plastic. 😄", gesture: "Dance", cta: { label: "Say hi", href: "/contact" } },
    ],
  },
];

/** A greeting that fits the visitor's local time of day. */
export function greeting(): GuideLine {
  const h = new Date().getHours();
  const part = h < 5 ? "Burning the midnight oil? Same here. 🌙" : h < 12 ? "Good morning! ☀️" : h < 17 ? "Good afternoon! 👋" : "Good evening! 🌆";
  return { text: `${part} I'm Bit, your build buddy. Got an idea? Let's code it together.`, gesture: "Wave" };
}

/** Endless shuffled stream: never repeats a line until all have been said. */
export function shuffleBag<T>(items: T[]) {
  let bag: T[] = [];
  let last: T | undefined;
  return () => {
    if (!bag.length) {
      bag = [...items];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag[bag.length - 1] === last && bag.length > 1) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1], bag[0]];
    }
    last = bag.pop();
    return last as T;
  };
}
