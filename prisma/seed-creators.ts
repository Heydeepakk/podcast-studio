/**
 * Adds well-known Indian YouTube & Instagram creators as DRAFT profiles.
 *
 *   npm run db:seed:creators
 *
 * - Real people: every profile is created with consent = false and published = false.
 *   They stay hidden from the site until you have their (or their manager's) agreement,
 *   then tick consent and publish in Admin → Talent.
 * - Only public profile links are stored. Follower / subscriber / video counts are NOT
 *   typed in here: use "Sync live stats" in the admin to pull current numbers.
 * - Create-only: re-running never overwrites a profile you have already edited.
 */
import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const pool = new Pool({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true } });
const db = new PrismaClient({ adapter: new PrismaPg(pool) });

type Creator = {
  slug: string;
  name: string;
  category: string;
  headline: string;
  bio: string;
  location?: string;
  languages: string;
  youtube?: string;
  instagram?: string;
  offerings: string;
  accent: string;
};

const yt = (handle: string) => `https://www.youtube.com/@${handle}`;
const ig = (handle: string) => `https://www.instagram.com/${handle}/`;

const VIDEO_OFFERINGS = "YouTube integration\nInstagram reels\nBrand promotion\nEvent appearance";
const IG_OFFERINGS = "Instagram reels\nInstagram collaboration\nBrand promotion\nProduct launch appearance";

const creators: Creator[] = [
  // ── YouTube-first creators ─────────────────────────────────────────────
  {
    slug: "carryminati",
    name: "CarryMinati",
    category: "Creator",
    headline: "Ajey Nagar, India's best-known roast and comedy YouTuber",
    bio: "Ajey Nagar, known as CarryMinati, makes Hindi roast videos, comedy sketches and gaming streams. His channel is one of the most subscribed individual creator channels in India, with a young audience that follows him across YouTube and Instagram.",
    location: "Faridabad",
    languages: "Hindi, English",
    youtube: yt("CarryMinati"),
    instagram: ig("carryminati"),
    offerings: VIDEO_OFFERINGS,
    accent: "#ef4444",
  },
  {
    slug: "bhuvan-bam",
    name: "Bhuvan Bam",
    category: "Creator",
    headline: "Creator of BB Ki Vines, actor and musician",
    bio: "Bhuvan Bam started BB Ki Vines, playing a cast of characters in short Hindi comedy sketches, and went on to act in web series and release original music. One of India's first YouTubers to reach a mass audience.",
    location: "Delhi",
    languages: "Hindi, English",
    youtube: yt("BBKiVines"),
    instagram: ig("bhuvan.bam22"),
    offerings: VIDEO_OFFERINGS,
    accent: "#f59e0b",
  },
  {
    slug: "ashish-chanchlani",
    name: "Ashish Chanchlani",
    category: "Creator",
    headline: "Comedy sketch creator behind Ashish Chanchlani Vines",
    bio: "Ashish Chanchlani writes and acts in relatable Hindi comedy sketches about family, friends and college life, often with high production value and guest stars.",
    location: "Mumbai",
    languages: "Hindi, English",
    youtube: yt("ashishchanchlanivines"),
    instagram: ig("ashishchanchlani"),
    offerings: VIDEO_OFFERINGS,
    accent: "#8b5cf6",
  },
  {
    slug: "technical-guruji",
    name: "Technical Guruji",
    category: "Creator",
    headline: "Gaurav Chaudhary, Hindi tech reviews and unboxings",
    bio: "Gaurav Chaudhary explains smartphones, gadgets and tech news in Hindi. His reviews and unboxings make him a go-to channel for consumer-tech launches in India.",
    languages: "Hindi, English",
    youtube: yt("TechnicalGuruji"),
    instagram: ig("technicalguruji"),
    offerings: "Product review\nUnboxing / launch video\nYouTube integration\nInstagram reels",
    accent: "#0ea5e9",
  },
  {
    slug: "triggered-insaan",
    name: "Triggered Insaan",
    category: "Creator",
    headline: "Nischay Malhan, reaction videos, vlogs and gaming",
    bio: "Nischay Malhan makes Hindi reaction videos, challenges, vlogs and gaming content with a large, highly engaged Gen Z audience.",
    location: "Delhi",
    languages: "Hindi, English",
    youtube: yt("TriggeredInsaan"),
    instagram: ig("triggeredinsaan"),
    offerings: VIDEO_OFFERINGS,
    accent: "#22c55e",
  },
  {
    slug: "dhruv-rathee",
    name: "Dhruv Rathee",
    category: "Creator",
    headline: "Explainer videos on current affairs, science and society",
    bio: "Dhruv Rathee makes researched explainer videos in Hindi and English on news, history, science and social issues.",
    languages: "Hindi, English",
    youtube: yt("dhruvrathee"),
    instagram: ig("dhruvrathee"),
    offerings: "YouTube integration\nExplainer / educational video\nInstagram reels",
    accent: "#3b82f6",
  },
  {
    slug: "prajakta-koli",
    name: "Prajakta Koli",
    category: "Creator",
    headline: "MostlySane: comedy sketches, actor and host",
    bio: "Prajakta Koli built MostlySane with observational comedy sketches and has since acted in films and web series and hosted shows.",
    location: "Mumbai",
    languages: "Hindi, English, Marathi",
    youtube: yt("MostlySane"),
    instagram: ig("mostlysane"),
    offerings: VIDEO_OFFERINGS,
    accent: "#ec4899",
  },
  {
    slug: "harsh-beniwal",
    name: "Harsh Beniwal",
    category: "Creator",
    headline: "Comedy sketches and short films",
    bio: "Harsh Beniwal writes and stars in Hindi comedy sketches and short films about school, friendship and everyday life.",
    location: "Delhi",
    languages: "Hindi",
    youtube: yt("HarshBeniwal"),
    instagram: ig("harshbeniwal"),
    offerings: VIDEO_OFFERINGS,
    accent: "#f97316",
  },
  {
    slug: "round2hell",
    name: "Round2Hell",
    category: "Creator",
    headline: "Comedy trio known for desi sketches",
    bio: "Round2Hell (Zayn Saifi, Nazim Ahmed and Wasim Ahmed) make Hindi comedy sketches and parodies from Uttar Pradesh.",
    location: "Muzaffarnagar",
    languages: "Hindi",
    youtube: yt("Round2hell"),
    instagram: ig("round2hell"),
    offerings: VIDEO_OFFERINGS,
    accent: "#a855f7",
  },
  {
    slug: "flying-beast",
    name: "Gaurav Taneja",
    category: "Creator",
    headline: "Flying Beast: family vlogs, fitness and aviation",
    bio: "Gaurav Taneja, a commercial pilot, runs the Flying Beast vlog channel covering family life, fitness and travel.",
    languages: "Hindi, English",
    youtube: yt("FlyingBeast320"),
    instagram: ig("taneja.gaurav"),
    offerings: "Vlog integration\nFitness / nutrition promotion\nInstagram reels\nEvent appearance",
    accent: "#14b8a6",
  },
  {
    slug: "mumbiker-nikhil",
    name: "Mumbiker Nikhil",
    category: "Creator",
    headline: "Daily vlogs, bikes and travel",
    bio: "Nikhil Sharma is one of India's best-known daily vloggers, covering motorcycles, travel and life in Mumbai.",
    location: "Mumbai",
    languages: "Hindi, English",
    youtube: yt("MumbikerNikhil"),
    instagram: ig("mumbikernikhil"),
    offerings: "Vlog integration\nAuto / travel promotion\nInstagram reels\nEvent appearance",
    accent: "#eab308",
  },

  // ── Instagram-first creators ───────────────────────────────────────────
  {
    slug: "kusha-kapila",
    name: "Kusha Kapila",
    category: "Influencer",
    headline: "Comedy characters, fashion and actor",
    bio: "Kusha Kapila is known for her Instagram comedy characters and fashion content, and has acted in films and series.",
    location: "Mumbai",
    languages: "Hindi, English",
    instagram: ig("kushakapila"),
    offerings: IG_OFFERINGS,
    accent: "#f472b6",
  },
  {
    slug: "komal-pandey",
    name: "Komal Pandey",
    category: "Influencer",
    headline: "Fashion and styling creator",
    bio: "Komal Pandey creates fashion, styling and lifestyle content, known for bold looks and styling tips.",
    location: "Delhi",
    languages: "Hindi, English",
    instagram: ig("komalpandeyofficial"),
    offerings: "Fashion / styling collaboration\n" + IG_OFFERINGS,
    accent: "#e11d48",
  },
  {
    slug: "masoom-minawala",
    name: "Masoom Minawala",
    category: "Influencer",
    headline: "Luxury fashion and lifestyle",
    bio: "Masoom Minawala is a fashion entrepreneur and creator covering luxury fashion, global fashion weeks and lifestyle.",
    location: "Mumbai",
    languages: "English, Hindi",
    instagram: ig("masoomminawala"),
    offerings: "Luxury brand collaboration\n" + IG_OFFERINGS,
    accent: "#d4a373",
  },
  {
    slug: "sejal-kumar",
    name: "Sejal Kumar",
    category: "Influencer",
    headline: "Fashion, lifestyle and music",
    bio: "Sejal Kumar creates fashion, lifestyle and wellness content and releases original music.",
    location: "Delhi",
    languages: "English, Hindi",
    instagram: ig("sejalkumar1195"),
    offerings: IG_OFFERINGS,
    accent: "#06b6d4",
  },
];

async function main() {
  let created = 0;
  for (const [i, c] of creators.entries()) {
    const exists = await db.talent.findUnique({ where: { slug: c.slug }, select: { id: true } });
    if (exists) continue;
    await db.talent.create({
      data: {
        ...c,
        consent: false,
        published: false,
        consentNote: "Added from public info. Get the creator's / manager's OK before publishing. Verify the links.",
        order: 100 + i,
      },
    });
    created++;
  }
  console.log(`✓ ${created} creators added as drafts (${creators.length - created} already existed)`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => db.$disconnect());
