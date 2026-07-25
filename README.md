# 📡 Page Pulse

A fast, server-side SEO and performance audit tool for any public URL. Built with Next.js 15 (App Router), TypeScript, Tailwind CSS, and Cheerio.

> **Built for [Digital Heroes Training Task](https://digitalheroesco.com)**

---

## Local Setup

```bash
git clone https://github.com/code-varshney/page-pulse.git
cd page-pulse
npm install
npm run dev        # starts dev server at http://localhost:3000
npm run test       # runs unit tests (Vitest)
npm run test:coverage  # runs tests with coverage report
```

Requirements: Node.js 18+

---

## API Contract

### `POST /api/audit`

Fetches and parses a public URL, returning SEO and performance metrics.

**Request**

```http
POST /api/audit
Content-Type: application/json
```

```json
{
  "url": "https://example.com"
}
```

| Field | Type   | Required | Description                        |
|-------|--------|----------|------------------------------------|
| url   | string | Yes      | A fully-qualified `http/https` URL |

---

**200 OK — Success**

```json
{
  "url": "https://example.com",
  "httpStatus": 200,
  "responseTimeMs": 312,
  "title": "Example Domain",
  "metaDescription": "This domain is for use in illustrative examples.",
  "h1Count": 1,
  "imagesMissingAlt": 0,
  "wordCount": 28
}
```

| Field              | Type   | Description                                          |
|--------------------|--------|------------------------------------------------------|
| url                | string | The resolved URL after redirects                     |
| httpStatus         | number | HTTP status code returned by the target page         |
| responseTimeMs     | number | Round-trip fetch time in milliseconds                |
| title              | string | Content of `<title>` tag, or `"No title found"`      |
| metaDescription    | string | Content of `<meta name="description">`, or fallback  |
| h1Count            | number | Number of `<h1>` elements on the page                |
| imagesMissingAlt   | number | Count of `<img>` tags with missing or empty `alt`    |
| wordCount          | number | Word count of visible body text (scripts/styles excluded) |

---

**Error Payloads**

| Status | Condition                                      | `error` message example                                      |
|--------|------------------------------------------------|--------------------------------------------------------------|
| 400    | Missing or empty `url` field                   | `"URL is required."`                                         |
| 400    | Malformed URL or non-http(s) protocol          | `"Invalid URL. Must start with http:// or https://"`         |
| 400    | Response is not HTML                           | `"Expected HTML response, got: application/json"`            |
| 400    | Request body is not valid JSON                 | `"Invalid JSON body."`                                       |
| 502    | Network error reaching the target URL          | `"Failed to fetch URL: getaddrinfo ENOTFOUND example.xyz"`   |
| 504    | Target URL did not respond within 8 seconds    | `"Gateway Timeout: The target website took too long to respond."` |

```json
{
  "error": "URL is required."
}
```

---

## Design Decisions

### 1. Decoupled Parser Architecture (`lib/parser.ts`)

The Cheerio HTML parsing logic is extracted into a pure function `parsePage(html: string): ParsedPage` that takes a raw HTML string and returns a plain data object. It has zero knowledge of HTTP, Next.js, or request/response objects.

**Why this matters:** Pure functions are trivially testable — no mocking of `fetch`, no spinning up a server, no network calls. The test suite passes an HTML string directly and asserts on the output. This separation also means the parser can be reused in other contexts (e.g., a CLI tool, a batch processor, or a different API route) without modification. It follows the Single Responsibility Principle: the route handles I/O, the parser handles data extraction.

### 2. Cheerio over Puppeteer (or Playwright)

Cheerio is a server-side jQuery-like HTML parser that operates on static HTML strings. Puppeteer and Playwright launch a real Chromium browser to render pages, including executing JavaScript.

**Why Cheerio was chosen:**
- **Speed:** Cheerio parses HTML in milliseconds. A Puppeteer cold start takes 2–5 seconds per request.
- **Resource cost:** Puppeteer requires ~150–300 MB of RAM per browser instance. This is incompatible with serverless environments like Vercel's Edge/Serverless Functions which have strict memory limits.
- **Simplicity:** The audit scope (title, meta, H1s, alt text, word count) is entirely available in the raw HTML. No JavaScript execution is needed for these metrics.

**The trade-off:** Client-Side Rendered (CSR) / Single-Page Application (SPA) sites that inject content via JavaScript will return empty or incomplete data. This is a known limitation documented in the self-critique section.

### 3. AbortController for Fetch Timeout

The native `fetch` API does not have a built-in timeout parameter. Without a timeout, a slow or unresponsive target URL would hang the serverless function indefinitely, consuming resources and eventually hitting Vercel's 10-second function limit with an opaque error.

**The solution:** An `AbortController` is created before the fetch call. A `setTimeout` of 8 seconds calls `controller.abort()`, which causes the fetch to throw an `AbortError`. This is caught explicitly and returned as a clean `504 Gateway Timeout` response with a human-readable message. The `clearTimeout` is called in a `finally` block to prevent timer leaks on successful fast responses.

---

## AI Disclosure

Amazon Q Developer (AI) was used to accelerate the following parts of this project:

- **Initial scaffolding:** Generating the base Next.js component structure and Tailwind class layout for the UI.
- **Cheerio selector patterns:** Suggesting the `$('meta[name="description"]').attr('content')` selector pattern.
- **Test case structure:** Generating the initial describe/it block outlines for the three test categories.

**Manual engineering additions:**
- Designing the `ParsedPage` interface and the decision to make `parsePage` a pure function with a safe fallback return for invalid inputs.
- Writing the `AbortController` timeout logic and the `finally` block for timer cleanup.
- Diagnosing and fixing the Vitest 4 + Cheerio 1.x ESM interop issue by downgrading to Vitest 2.x and identifying the root cause as Vite's ESM transform pipeline conflicting with Cheerio's dual CJS/ESM package exports.
- All three design decisions and their reasoning.
- The API contract error table and all edge case handling in the route (non-HTML content-type check, protocol validation, JSON parse error handling).

---

## Project Structure

```
page-pulse/
├── app/
│   ├── api/audit/route.ts   # POST /api/audit — fetch, validate, delegate to parser
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx             # UI — form, results, metric cards
├── lib/
│   └── parser.ts            # Pure HTML parsing function (Cheerio)
├── __tests__/
│   └── parser.test.ts       # 20 unit tests (Vitest)
├── vitest.config.ts
└── README.md
```
