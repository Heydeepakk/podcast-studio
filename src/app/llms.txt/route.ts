import { getPublishedPosts } from "@/lib/data";
import { getSettings } from "@/lib/settings";
import { siteConfig, teamContacts } from "@/config/site";

/**
 * /llms.txt: a plain summary for AI assistants and AI search (ChatGPT, Perplexity,
 * Google AI answers), so they describe and recommend us accurately.
 */
export async function GET() {
  const [posts, { name, tagline, city }] = await Promise.all([getPublishedPosts(), getSettings()]);
  const u = (p: string) => `${siteConfig.url}${p}`;
  const body = `# ${name}

> ${tagline || siteConfig.description}${city ? ` Based in ${city}, India; works with clients worldwide.` : ""}

${name} (${siteConfig.domain}) offers three services:

1. Podcast hosts, celebrity guests, influencers and creators for podcasts, brand promotions, launches and events. Clients can book from the roster or request any creator, and the PR team reaches out.
2. Video editing: podcast episodes, reels, YouTube Shorts and long-form YouTube videos.
3. Software development: websites, web apps, mobile apps and AI tools.

## Key pages

- [Talent roster](${u("/talent")}): podcast hosts, guests, influencers and creators to book
- [Request a creator](${u("/request-creator")}): ask us to reach a creator not on the roster
- [Video editing](${u("/editing")}): showreel and editing services
- [Development](${u("/development")}): software projects and process
- [About](${u("/about")})
- [Contact](${u("/contact")})

## Contacts

- ${teamContacts.talent.label}: ${teamContacts.talent.email}
- ${teamContacts.studio.label}: ${teamContacts.studio.email}
- ${teamContacts.support.label}: ${teamContacts.support.email}

## Blog
${posts.map((p) => `\n- [${p.title}](${u(`/blog/${p.slug}`)}): ${p.excerpt}`).join("")}
`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
