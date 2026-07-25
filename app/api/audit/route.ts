import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";

export async function POST(req: NextRequest) {
  let body: { url?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  const rawUrl = (body.url ?? "").trim();
  if (!rawUrl) {
    return NextResponse.json({ error: "URL is required." }, { status: 400 });
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(rawUrl);
    if (!["http:", "https:"].includes(parsedUrl.protocol)) throw new Error();
  } catch {
    return NextResponse.json(
      { error: "Invalid URL. Must start with http:// or https://" },
      { status: 400 }
    );
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  const startTime = Date.now();

  let response: Response;
  try {
    response = await fetch(parsedUrl.toString(), {
      signal: controller.signal,
      headers: { "User-Agent": "PagePulseBot/1.0 (+https://digitalheroesco.com)" },
      redirect: "follow",
    });
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    const isTimeout =
      err instanceof Error && (err.name === "AbortError" || err.message.includes("abort"));
    if (isTimeout) {
      return NextResponse.json(
        { error: "Gateway Timeout: The target website took too long to respond." },
        { status: 504 }
      );
    }
    const msg = err instanceof Error ? err.message : "Unknown network error";
    return NextResponse.json({ error: `Failed to fetch URL: ${msg}` }, { status: 502 });
  } finally {
    clearTimeout(timeoutId);
  }

  const responseTimeMs = Date.now() - startTime;
  const httpStatus = response.status;

  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("text/html")) {
    return NextResponse.json(
      { error: `Expected HTML response, got: ${contentType || "unknown content-type"}` },
      { status: 400 }
    );
  }

  let html: string;
  try {
    html = await response.text();
  } catch {
    return NextResponse.json({ error: "Failed to read response body." }, { status: 502 });
  }

  const $ = cheerio.load(html);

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

  return NextResponse.json({
    url: parsedUrl.toString(),
    httpStatus,
    responseTimeMs,
    title,
    metaDescription,
    h1Count,
    imagesMissingAlt,
    wordCount,
  });
}
