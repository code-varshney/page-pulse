"use client";

import { useState, FormEvent } from "react";

interface AuditResult {
  url: string;
  httpStatus: number;
  responseTimeMs: number;
  title: string;
  metaDescription: string;
  h1Count: number;
  imagesMissingAlt: number;
  wordCount: number;
}

interface MetricCardProps {
  label: string;
  value: string | number;
  sub?: string;
  highlight?: boolean;
}

function MetricCard({ label, value, sub, highlight }: MetricCardProps) {
  return (
    <div
      className={`rounded-xl p-5 flex flex-col gap-1 border ${
        highlight
          ? "bg-red-50 border-red-300"
          : "bg-gray-100 border-gray-200"
      }`}
    >
      <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">
        {label}
      </span>
      <span className={`text-2xl font-bold ${highlight ? "text-red-600" : "text-gray-900"}`}>
        {value}
      </span>
      {sub && <span className="text-xs text-gray-400 truncate">{sub}</span>}
    </div>
  );
}

function StatusBadge({ status }: { status: number }) {
  const color =
    status >= 500
      ? "bg-red-100 text-red-700 border-red-300"
      : status >= 400
      ? "bg-yellow-100 text-yellow-700 border-yellow-300"
      : status >= 300
      ? "bg-blue-100 text-blue-700 border-blue-300"
      : "bg-green-100 text-green-700 border-green-300";
  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold border ${color}`}>
      {status}
    </span>
  );
}

export default function Home() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<AuditResult | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setResult(null);
    setLoading(true);

    try {
      const res = await fetch("/api/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "An unexpected error occurred.");
      } else {
        setResult(data as AuditResult);
      }
    } catch {
      setError("Network error: could not reach the audit API.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col min-h-screen">
      <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-16 flex flex-col gap-10">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 mb-2">
            <span className="text-3xl">📡</span>
            <h1 className="text-4xl font-extrabold tracking-tight bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-transparent">
              Page Pulse
            </h1>
          </div>
          <p className="text-gray-500 text-sm">
            Instant SEO &amp; performance audit for any public URL
          </p>
        </div>

        {/* Search Form */}
        <form onSubmit={handleSubmit} className="flex gap-2">
          <input
            type="text"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://example.com"
            required
            className="flex-1 rounded-xl bg-gray-100 border border-gray-300 px-4 py-3 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-violet-500 transition"
          />
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed px-6 py-3 text-sm font-semibold transition-colors"
          >
            {loading ? "Auditing…" : "Audit"}
          </button>
        </form>

        {/* Loading */}
        {loading && (
          <div className="flex items-center justify-center gap-3 text-gray-500 text-sm py-8">
            <svg className="animate-spin h-5 w-5 text-violet-400" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
            </svg>
            Fetching and analyzing page…
          </div>
        )}

        {/* Error Banner */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">
            <span className="mt-0.5 text-red-600">⚠</span>
            <span>{error}</span>
          </div>
        )}

        {/* Results */}
        {result && (
          <div className="flex flex-col gap-6">
            {/* URL + Status row */}
            <div className="flex items-center justify-between gap-4 rounded-xl bg-gray-100 border border-gray-200 px-5 py-4">
              <div className="flex flex-col gap-0.5 min-w-0">
                <span className="text-xs text-gray-500 uppercase tracking-widest font-semibold">
                  Audited URL
                </span>
                <a
                  href={result.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-violet-600 hover:underline truncate"
                >
                  {result.url}
                </a>
              </div>
              <StatusBadge status={result.httpStatus} />
            </div>

            {/* Metric grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <MetricCard
                label="Response Time"
                value={`${result.responseTimeMs} ms`}
              />
              <MetricCard label="H1 Tags" value={result.h1Count} />
              <MetricCard
                label="Images Missing Alt"
                value={result.imagesMissingAlt}
                highlight={result.imagesMissingAlt > 0}
              />
              <MetricCard label="Word Count" value={result.wordCount.toLocaleString()} />
            </div>

            {/* Text fields */}
            <div className="flex flex-col gap-3">
              <div className="rounded-xl bg-gray-100 border border-gray-200 px-5 py-4 space-y-1">
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Page Title
                </span>
                <p className="text-sm text-gray-900">{result.title}</p>
              </div>
              <div className="rounded-xl bg-gray-100 border border-gray-200 px-5 py-4 space-y-1">
                <span className="text-xs font-semibold uppercase tracking-widest text-gray-500">
                  Meta Description
                </span>
                <p className="text-sm text-gray-600">{result.metaDescription}</p>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Required Footer */}
      <footer className="w-full border-t border-gray-200 py-5 text-center text-xs text-gray-400">
        <a
          href="https://digitalheroesco.com"
          target="_blank"
          rel="noopener noreferrer"
          className="hover:text-violet-400 transition-colors"
        >
          Built for Digital Heroes Training Task
        </a>
      </footer>
    </div>
  );
}
