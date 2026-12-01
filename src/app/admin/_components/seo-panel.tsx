"use client";

import { useState } from "react";
import {
  GROUP_LABELS, SEO_DESCRIPTION_MAX, SEO_TITLE_MAX, scoreTone,
  type CheckGroup, type SeoResult,
} from "@/lib/seo/analyze";

type Props = {
  result: SeoResult;
  min: number;
  block: boolean;
  isPost: boolean;
  siteUrl: string;
  title: string;
  excerpt: string;
  slug: string;
  setSlug: (v: string) => void;
  keywords: string[];
  setKeywords: (v: string[]) => void;
  seoTitle: string;
  setSeoTitle: (v: string) => void;
  seoDescription: string;
  setSeoDescription: (v: string) => void;
  canonicalUrl: string;
  setCanonicalUrl: (v: string) => void;
  noindex: boolean;
  setNoindex: (v: boolean) => void;
};

const TONE_COLOR = { good: "#10ac84", ok: "#ff9f43", bad: "#ee5353", none: "#a7aaad" };

function Counter({ value, max, minGood }: { value: string; max: number; minGood?: number }) {
  const n = value.length;
  const pct = Math.min(100, (n / max) * 100);
  const color = n > max ? "#ee5353" : minGood && n < minGood ? "#ff9f43" : "#10ac84";
  return (
    <>
      <span className={`rm-counter${n > max ? " over" : ""}`}>{n} / {max}</span>
      <span className="rm-meter" aria-hidden="true" style={{ display: "block", width: "100%" }}>
        <span style={{ width: `${pct}%`, background: color }} />
      </span>
    </>
  );
}

function highlight(text: string, kw: string) {
  if (!kw) return text;
  const i = text.toLowerCase().indexOf(kw.toLowerCase());
  if (i === -1) return text;
  return <>{text.slice(0, i)}<span className="kw">{text.slice(i, i + kw.length)}</span>{text.slice(i + kw.length)}</>;
}

/** The "Rank Math SEO" meta box under the editor. */
export function SeoPanel(p: Props) {
  const [tab, setTab] = useState<"general" | "advanced">("general");
  const [kwInput, setKwInput] = useState("");
  const [editing, setEditing] = useState(false);
  const tone = scoreTone(p.result.score, p.min);
  const effTitle = p.seoTitle || p.title;
  const effDesc = p.seoDescription || p.excerpt;
  const host = p.siteUrl.replace(/^https?:\/\//, "");
  const groups = (Object.keys(GROUP_LABELS) as CheckGroup[]).map((g) => ({ g, checks: p.result.checks.filter((c) => c.group === g) })).filter((x) => x.checks.length);

  function addKeyword(raw: string) {
    const parts = raw.split(",").map((k) => k.trim()).filter(Boolean);
    if (!parts.length) return;
    const next = [...p.keywords];
    for (const k of parts) if (!next.some((x) => x.toLowerCase() === k.toLowerCase()) && next.length < 5) next.push(k);
    p.setKeywords(next);
    setKwInput("");
  }

  return (
    <div className="postbox rm-box">
      <div className="postbox-header">
        <h2 className="hndle">Rank Math SEO</h2>
        <span className={`rank-math-score ${tone}`} style={{ marginRight: 12 }}>{p.result.score} / 100</span>
      </div>
      <div className="rm-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "general"} className={tab === "general" ? "active" : ""} onClick={() => setTab("general")}>General</button>
        <button type="button" role="tab" aria-selected={tab === "advanced"} className={tab === "advanced" ? "active" : ""} onClick={() => setTab("advanced")}>Advanced</button>
      </div>
      <div className="inside">
        {tab === "general" ? (
          <>
            {p.isPost && p.result.score < p.min && (
              <div className={`notice ${p.block ? "notice-error" : "notice-warning"}`} style={{ margin: "0 0 12px" }}>
                <p>
                  This post scores <b>{p.result.score}/100</b>. Posts need <b>{p.min}+</b> {p.block ? "before they can be published" : "to be considered SEO-approved"}. Fix the red items below.
                </p>
              </div>
            )}
            <div className="rm-serp" aria-label="Google preview">
              <div className="url"><span className="fav">H</span><span>{host} › {p.slug || "post-slug"}</span></div>
              <div className="title">{highlight(effTitle.length > SEO_TITLE_MAX ? `${effTitle.slice(0, SEO_TITLE_MAX)}…` : effTitle || "Add a title", p.keywords[0] ?? "")}</div>
              <div className="desc">{highlight(effDesc.length > SEO_DESCRIPTION_MAX ? `${effDesc.slice(0, SEO_DESCRIPTION_MAX)}…` : effDesc || "Add a meta description to show here.", p.keywords[0] ?? "")}</div>
            </div>
            <p><button type="button" className="button" onClick={() => setEditing((e) => !e)}>{editing ? "Close snippet editor" : "Edit Snippet"}</button></p>
            {editing && (
              <div style={{ maxWidth: 640 }}>
                <div className="rm-field">
                  <label htmlFor="rm-title">Title <Counter value={effTitle} max={SEO_TITLE_MAX} minGood={30} /></label>
                  <input id="rm-title" type="text" value={p.seoTitle} placeholder={p.title} onChange={(e) => p.setSeoTitle(e.target.value)} />
                  <p className="description">Leave empty to use the post title.</p>
                </div>
                <div className="rm-field">
                  <label htmlFor="rm-slug">Permalink</label>
                  <input id="rm-slug" type="text" value={p.slug} onChange={(e) => p.setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]+/g, "-"))} />
                </div>
                <div className="rm-field">
                  <label htmlFor="rm-desc">Description <Counter value={effDesc} max={SEO_DESCRIPTION_MAX} minGood={120} /></label>
                  <textarea id="rm-desc" rows={3} value={p.seoDescription} placeholder={p.excerpt || "Write a meta description with the focus keyword."} onChange={(e) => p.setSeoDescription(e.target.value)} />
                </div>
              </div>
            )}

            <div className="rm-field">
              <label htmlFor="rm-kw">Focus Keyword <span className="rm-counter">{p.keywords.length} / 5 · first is primary</span></label>
              <div className="rm-keywords">
                {p.keywords.map((k, i) => (
                  <span key={k} className={`rm-kw${i === 0 ? " primary" : ""}`}>
                    {i === 0 && <span className="score" style={{ background: TONE_COLOR[tone] }}>{p.result.score}</span>}
                    {k}
                    {i > 0 && <button type="button" title="Make primary" onClick={() => p.setKeywords([k, ...p.keywords.filter((x) => x !== k)])}>★</button>}
                    <button type="button" aria-label={`Remove ${k}`} onClick={() => p.setKeywords(p.keywords.filter((x) => x !== k))}>×</button>
                  </span>
                ))}
                <input
                  id="rm-kw"
                  type="text"
                  value={kwInput}
                  placeholder={p.keywords.length ? "Add a secondary keyword" : "Example: chamomile tea"}
                  onChange={(e) => (e.target.value.endsWith(",") ? addKeyword(e.target.value) : setKwInput(e.target.value))}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addKeyword(kwInput); } }}
                  onBlur={() => addKeyword(kwInput)}
                />
              </div>
              <p className="description">Press Enter after each keyword. Your Rank Math workflow uses a primary and a secondary keyword.</p>
            </div>

            <div className="rm-stats">
              <div><b>{p.result.stats.words}</b>words</div>
              <div><b>{p.result.stats.density}%</b>keyword density</div>
              <div><b>{p.result.stats.internalLinks}</b>internal links</div>
              <div><b>{p.result.stats.externalLinks}</b>external links</div>
              <div><b>{p.result.stats.images}</b>images</div>
            </div>

            {groups.map(({ g, checks }) => {
              const errors = checks.filter((c) => c.status !== "pass").length;
              return (
                <details key={g} className="rm-group" open={g === "basic" || errors > 0}>
                  <summary>
                    {GROUP_LABELS[g]}
                    <span className={`errors ${errors ? "has" : "none"}`}>{errors ? `${errors} Error${errors > 1 ? "s" : ""}` : "All Good"}</span>
                  </summary>
                  <ul>
                    {checks.map((c) => (
                      <li key={c.id}>
                        <span className={`ic ${c.status}`} aria-label={c.status}>{c.status === "pass" ? "✓" : c.status === "warn" ? "!" : "✕"}</span>
                        <span>{c.message}</span>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })}
          </>
        ) : (
          <>
            <div className="rm-field">
              <label>Robots Meta</label>
              <label style={{ fontWeight: 400, display: "flex", gap: 6, justifyContent: "flex-start" }}>
                <input type="checkbox" checked={!p.noindex} onChange={(e) => p.setNoindex(!e.target.checked)} /> Index (let search engines show this page)
              </label>
            </div>
            <div className="rm-field">
              <label htmlFor="rm-canonical">Canonical URL</label>
              <input id="rm-canonical" type="url" value={p.canonicalUrl} placeholder={`${p.siteUrl}/${p.slug}`} onChange={(e) => p.setCanonicalUrl(e.target.value)} />
              <p className="description">Leave empty to use this post&apos;s own URL.</p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
