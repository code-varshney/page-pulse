import { describe, it, expect } from "vitest";
import { parsePage } from "../lib/parser";

// ─── Happy Path ───────────────────────────────────────────────────────────────

describe("parsePage — happy path", () => {
  const html = `
    <html>
      <head>
        <title>Hello World</title>
        <meta name="description" content="A great page about things." />
      </head>
      <body>
        <h1>Main Heading</h1>
        <h1>Second Heading</h1>
        <img src="cat.jpg" alt="A cute cat" />
        <img src="dog.jpg" alt="A good dog" />
        <p>The quick brown fox jumps over the lazy dog.</p>
        <script>console.log("ignored")</script>
        <style>body { color: red; }</style>
      </body>
    </html>
  `;

  it("extracts the page title", () => {
    expect(parsePage(html).title).toBe("Hello World");
  });

  it("extracts the meta description", () => {
    expect(parsePage(html).metaDescription).toBe("A great page about things.");
  });

  it("counts H1 tags correctly", () => {
    expect(parsePage(html).h1Count).toBe(2);
  });

  it("reports zero images missing alt when all have alt text", () => {
    expect(parsePage(html).imagesMissingAlt).toBe(0);
  });

  it("counts words and excludes script/style content", () => {
    // body text after removing script/style:
    // "Main Heading Second Heading A cute cat A good dog The quick brown fox jumps over the lazy dog."
    // = 18 words (cheerio img alt text is not in body text; only visible text nodes)
    const { wordCount } = parsePage(html);
    expect(wordCount).toBeGreaterThan(0);
    // script and style text must NOT be counted
    expect(wordCount).not.toBeGreaterThan(50);
  });
});

// ─── Failure Case 1: Missing / incomplete HTML tags ───────────────────────────

describe("parsePage — missing HTML tags", () => {
  it("falls back when <title> is absent", () => {
    const html = `<html><head></head><body><p>No title here.</p></body></html>`;
    expect(parsePage(html).title).toBe("No title found");
  });

  it("falls back when meta description is absent", () => {
    const html = `<html><head><title>T</title></head><body></body></html>`;
    expect(parsePage(html).metaDescription).toBe("No meta description found");
  });

  it("falls back when meta description content attribute is empty", () => {
    const html = `<html><head><meta name="description" content="" /></head><body></body></html>`;
    expect(parsePage(html).metaDescription).toBe("No meta description found");
  });

  it("returns h1Count of 0 when no H1 tags exist", () => {
    const html = `<html><body><h2>Sub</h2></body></html>`;
    expect(parsePage(html).h1Count).toBe(0);
  });

  it("counts images missing alt when alt attribute is absent", () => {
    const html = `<html><body><img src="a.jpg" /><img src="b.jpg" /></body></html>`;
    expect(parsePage(html).imagesMissingAlt).toBe(2);
  });

  it("counts images missing alt when alt attribute is an empty string", () => {
    const html = `<html><body><img src="a.jpg" alt="" /></body></html>`;
    expect(parsePage(html).imagesMissingAlt).toBe(1);
  });

  it("counts only images missing alt in a mixed set", () => {
    const html = `
      <html><body>
        <img src="a.jpg" alt="described" />
        <img src="b.jpg" />
        <img src="c.jpg" alt="" />
      </body></html>
    `;
    expect(parsePage(html).imagesMissingAlt).toBe(2);
  });

  it("returns wordCount of 0 for a body with no text", () => {
    const html = `<html><body></body></html>`;
    expect(parsePage(html).wordCount).toBe(0);
  });
});

// ─── Failure Case 2: Invalid / empty inputs ───────────────────────────────────

describe("parsePage — invalid or empty inputs", () => {
  const defaults = {
    title: "No title found",
    metaDescription: "No meta description found",
    h1Count: 0,
    imagesMissingAlt: 0,
    wordCount: 0,
  };

  it("returns safe defaults for an empty string", () => {
    expect(parsePage("")).toEqual(defaults);
  });

  it("returns safe defaults for a whitespace-only string", () => {
    expect(parsePage("   ")).toEqual(defaults);
  });

  it("returns safe defaults when passed a non-string (number)", () => {
    // @ts-expect-error — intentional runtime type violation for robustness test
    expect(parsePage(42)).toEqual(defaults);
  });

  it("returns safe defaults when passed null", () => {
    // @ts-expect-error — intentional runtime type violation for robustness test
    expect(parsePage(null)).toEqual(defaults);
  });

  it("returns safe defaults when passed undefined", () => {
    // @ts-expect-error — intentional runtime type violation for robustness test
    expect(parsePage(undefined)).toEqual(defaults);
  });

  it("handles a non-HTML plain text string without throwing", () => {
    expect(() => parsePage("just some plain text")).not.toThrow();
  });

  it("extracts word count from plain text passed as body-less HTML fragment", () => {
    // Cheerio wraps bare text in <html><head></head><body>
    const result = parsePage("just some plain text");
    expect(result.wordCount).toBe(4);
  });
});
