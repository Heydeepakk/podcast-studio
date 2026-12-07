"use client";

import { saveItem } from "@/app/actions/admin";
import { talentCategories } from "@/config/categories";
import { AdminForm, ColorField, Section, TextAreaField, TextField, ToggleField } from "./admin-form";
import { ImageField } from "./image-field";
import type { Talent } from "@/generated/prisma/client";

const num = (n: number | null | undefined) => (n ? String(n) : "");
const fmt = (n: number | bigint) => new Intl.NumberFormat("en-IN").format(n);

export function TalentForm({ talent, footer }: { talent?: Talent; footer?: React.ReactNode }) {
  const t = talent;
  return (
    <AdminForm action={saveItem.bind(null, "talent")} footer={footer}>
      {t && <input type="hidden" name="id" value={t.id} />}

      <Section title="Profile" description="What visitors see on the card and profile page.">
        <TextField name="name" label="Full name" defaultValue={t?.name} required />
        <TextField name="category" label="Category" defaultValue={t?.category} required list="talent-categories" hint="e.g. Actor, Influencer, Athlete" />
        <datalist id="talent-categories">
          {talentCategories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <TextField name="headline" label="Headline" defaultValue={t?.headline} required className="sm:col-span-2" hint="One line, shown on cards (max 160 characters)." />
        <TextAreaField name="bio" label="Bio" defaultValue={t?.bio} required rows={6} hint="Leave a blank line between paragraphs." />
        <ImageField name="imageUrl" label="Portrait photo" defaultValue={t?.imageUrl} aspect="aspect-[3/4] max-w-60" />
        <ImageField name="coverUrl" label="Cover image (optional)" defaultValue={t?.coverUrl} />
      </Section>

      <Section title="Details">
        <TextField name="location" label="Based in" defaultValue={t?.location ?? ""} />
        <TextField name="languages" label="Languages" defaultValue={t?.languages ?? ""} hint="Comma-separated" />
        <TextField name="reach" label="Total followers" defaultValue={t?.reach ? String(t.reach) : ""} inputMode="numeric" hint="Across all platforms. Leave empty to add up the platform numbers below." />
        <TextField name="startingPrice" label="Starting price (₹)" defaultValue={t?.startingPrice ? String(t.startingPrice) : ""} inputMode="numeric" hint="Leave empty to show “On request”." />
        <TextAreaField
          name="offerings"
          label="Available for"
          defaultValue={t?.offerings}
          rows={5}
          hint="One per line, e.g. Brand promotion, Event appearance, Instagram collaboration."
        />
        <ColorField name="accent" label="Accent colour" defaultValue={t?.accent} />
      </Section>

      <Section title="Social channels" description="Paste the profile links, then use “Sync live stats” to fill YouTube and Instagram numbers automatically. Facebook / X numbers are entered by hand.">
        <TextField name="instagram" label="Instagram URL" defaultValue={t?.instagram ?? ""} type="url" />
        <TextField name="instagramFollowers" label="Instagram followers" defaultValue={num(t?.instagramFollowers)} inputMode="numeric" />
        <TextField name="youtube" label="YouTube URL" defaultValue={t?.youtube ?? ""} type="url" />
        <TextField name="youtubeSubscribers" label="YouTube subscribers" defaultValue={num(t?.youtubeSubscribers)} inputMode="numeric" />
        <TextField name="facebook" label="Facebook URL" defaultValue={t?.facebook ?? ""} type="url" />
        <TextField name="facebookFollowers" label="Facebook followers" defaultValue={num(t?.facebookFollowers)} inputMode="numeric" />
        <TextField name="x" label="X / Twitter URL" defaultValue={t?.x ?? ""} type="url" />
        <TextField name="xFollowers" label="X followers" defaultValue={num(t?.xFollowers)} inputMode="numeric" />
        <TextField name="website" label="Website" defaultValue={t?.website ?? ""} type="url" />
        {t && (t.statsSyncedAt || t.statsError) && (
          <div className="rounded-xl border border-border p-4 text-sm sm:col-span-2">
            <p className="font-medium">Live stats</p>
            {t.statsSyncedAt && (
              <p className="mt-1 text-fg-muted">
                {[
                  t.youtubeVideos != null && `${fmt(t.youtubeVideos)} YouTube videos`,
                  t.youtubeViews != null && `${fmt(t.youtubeViews)} total views`,
                  t.instagramPosts != null && `${fmt(t.instagramPosts)} Instagram posts`,
                ]
                  .filter(Boolean)
                  .join(" · ")}
                {" — synced "}
                {t.statsSyncedAt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" })}
              </p>
            )}
            {t.statsError && <p className="mt-1 text-red-500">{t.statsError}</p>}
          </div>
        )}
      </Section>

      <Section title="Performance" description="What brands look at before booking.">
        <TextField name="engagementRate" label="Engagement rate (%)" defaultValue={t?.engagementRate != null ? String(t.engagementRate) : ""} inputMode="decimal" hint="e.g. 4.2" />
        <TextField name="avgViews" label="Average views per post" defaultValue={num(t?.avgViews)} inputMode="numeric" />
        <TextField name="videoUrl" label="Latest / live video" defaultValue={t?.videoUrl ?? ""} type="url" hint="YouTube or Vimeo link. YouTube /live/ links get a LIVE badge." />
        <TextField name="audience" label="Audience snapshot" defaultValue={t?.audience ?? ""} hint="e.g. 68% aged 18-34 · Top city: Mumbai" />
      </Section>

      <Section title="Consent & visibility" description="A profile can only go live once the talent (or their manager) has agreed to be listed.">
        <ToggleField name="consent" label="Talent has agreed to be listed" hint="Required to publish." defaultChecked={t?.consent} />
        <TextField name="consentNote" label="Consent note" defaultValue={t?.consentNote ?? ""} hint="e.g. Email from manager, 12 Mar 2026" />
        <ToggleField name="published" label="Published" hint="Visible on the website." defaultChecked={t?.published} />
        <ToggleField name="featured" label="Featured" hint="Shown on the home page carousel." defaultChecked={t?.featured} />
        <TextField name="order" label="Sort order" defaultValue={String(t?.order ?? 0)} inputMode="numeric" hint="Lower numbers appear first." />
        <TextField name="slug" label="URL slug" defaultValue={t?.slug} hint="Leave empty to generate from the name." />
      </Section>
    </AdminForm>
  );
}
