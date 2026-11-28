import { getServiceClient } from "./admin";
import { createClient, type ClientConfig, type SanityClient } from "next-sanity";
import createImageUrlBuilder from "@sanity/image-url";
import type { Image } from "sanity";

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "";
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";
const apiVersion = process.env.NEXT_PUBLIC_SANITY_API_VERSION || "2024-03-01";

function getSanityClient(): SanityClient | null {
  if (!projectId) return null;
  const config: ClientConfig = { projectId, dataset, apiVersion, useCdn: false, perspective: "published" };
  return createClient(config);
}

const imgBuilder = projectId ? createImageUrlBuilder({ projectId, dataset }) : null;

function imageUrl(source: Image | undefined | null): string {
  if (!source || !imgBuilder) return "";
  return imgBuilder.image(source).auto("format").fit("max").url() ?? "";
}

export async function syncToSupabase(): Promise<{ synced: boolean; error?: string }> {
  const supabase = getServiceClient();
  const sanity = getSanityClient();
  if (!supabase || !sanity) return { synced: false, error: "Missing Supabase or Sanity credentials." };

  try {
    const [magazines, articles] = await Promise.all([
      sanity.fetch<Record<string, unknown>[]>(
        `*[_type == "magazineEdition"] | order(publishedYear desc) {
          "slug": slug.current,
          editionLabel, featuredPersonName, title,
          "subtitle": coalesce(subtitle, ""),
          "cover": cover,
          "pdfUrl": pdfFile.asset->url,
          publishedYear,
          "description": coalesce(description, ""),
          "roleTags": coalesce(roleTags, [])
        }`
      ),
      sanity.fetch<Record<string, unknown>[]>(
        `*[_type == "article"] | order(publishDate desc) {
          "slug": slug.current,
          title,
          "excerpt": coalesce(excerpt, ""),
          category,
          "author": coalesce(author, ""),
          publishDate,
          "readTime": coalesce(readTime, ""),
          "image": image,
          "isTopStory": coalesce(isTopStory, false),
          "industries": coalesce(industries[]->slug.current, [])
        }`
      ),
    ]);

    if (magazines.length > 0) {
      const rows = magazines.map((m) => ({
        slug: m.slug as string,
        edition_label: m.editionLabel as string,
        featured_person: m.featuredPersonName as string,
        title: m.title as string,
        subtitle: (m.subtitle as string) || "",
        cover_url: imageUrl(m.cover as Image),
        pdf_url: (m.pdfUrl as string) || "",
        published_year: m.publishedYear as number,
        description: (m.description as string) || "",
        role_tags: (m.roleTags as string[]) || [],
        synced_at: new Date().toISOString(),
      }));
      await supabase.from("magazines").upsert(rows, { onConflict: "slug" });
    }

    if (articles.length > 0) {
      const rows = articles.map((a) => ({
        slug: a.slug as string,
        title: a.title as string,
        excerpt: (a.excerpt as string) || "",
        category: (a.category as string) || "",
        author: (a.author as string) || "",
        publish_date: (a.publishDate as string) || null,
        read_time: (a.readTime as string) || "",
        image_url: imageUrl(a.image as Image),
        is_top_story: (a.isTopStory as boolean) || false,
        industries: (a.industries as string[]) || [],
        synced_at: new Date().toISOString(),
      }));
      await supabase.from("articles").upsert(rows, { onConflict: "slug" });
    }

    return { synced: true };
  } catch (e) {
    return { synced: false, error: e instanceof Error ? e.message : "Sync failed." };
  }
}
