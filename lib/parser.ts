import { load } from "cheerio";

export interface ParsedPage {
  title: string;
  metaDescription: string;
  h1Count: number;
  imagesMissingAlt: number;
  wordCount: number;
}

export function parsePage(html: string): ParsedPage {
  if (typeof html !== "string" || html.trim() === "") {
    return {
      title: "No title found",
      metaDescription: "No meta description found",
      h1Count: 0,
      imagesMissingAlt: 0,
      wordCount: 0,
    };
  }

  const $ = load(html);

  const title = $("title").first().text().trim() || "No title found";
  const metaDescription =
    $('meta[name="description"]').attr("content")?.trim() || "No meta description found";
  const h1Count = $("h1").length;

  let imagesMissingAlt = 0;
  $("img").each((_, el) => {
    const alt = $(el).attr("alt");
    if (alt === undefined || alt.trim() === "") imagesMissingAlt++;
  });

  $("script, style, noscript").remove();
  const bodyText = $("body").text().replace(/\s+/g, " ").trim();
  const wordCount = bodyText ? bodyText.split(" ").filter(Boolean).length : 0;

  return { title, metaDescription, h1Count, imagesMissingAlt, wordCount };
}
