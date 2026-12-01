"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import type { ProductData } from "@/lib/content/product";
import { renderContent, type RenderContext } from "@/lib/content/render";
import { analyzeSeo, scoreTone } from "@/lib/seo/analyze";
import { autosavePost, savePost, trashPost, type SaveState } from "../_actions/posts";
import { MediaPicker, type MediaItem } from "./media-picker";
import { SeoPanel } from "./seo-panel";

export type EditorPost = {
  id: number | null;
  type: "post" | "page";
  status: string;
  title: string;
  slug: string;
  content: string;
  excerpt: string;
  categorySlug: string;
  tags: string[];
  coverImage: string;
  coverImageAlt: string;
  focusKeywords: string;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  noindex: boolean;
  showToc: boolean;
  publishedAt: string;
  updatedAt: string;
};

type Props = {
  post: EditorPost;
  categories: { slug: string; name: string }[];
  popularTags: string[];
  media: MediaItem[];
  products: ProductData[];
  otherKeywords: string[];
  siteUrl: string;
  min: number;
  block: boolean;
  canPublish: boolean;
  canUpload: boolean;
  blobEnabled: boolean;
  revisionCount: number;
  autosave: { title: string; content: string; excerpt: string; focusKeywords: string; seoTitle: string; seoDescription: string; createdAt: string } | null;
};

const STATUS_LABEL: Record<string, string> = { publish: "Published", draft: "Draft", pending: "Pending Review", trash: "Trash" };
const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);
const toSlug = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 120);

export function PostEditor(props: Props) {
  const { post: initial } = props;
  const isPost = initial.type === "post";
  const noun = isPost ? "Post" : "Page";
  const [state, formAction, pending] = useActionState<SaveState, FormData>(savePost, undefined);

  const [title, setTitle] = useState(initial.title);
  const [slug, setSlug] = useState(initial.slug);
  const [slugTouched, setSlugTouched] = useState(Boolean(initial.slug));
  const [editSlug, setEditSlug] = useState(false);
  const [content, setContent] = useState(initial.content);
  const [excerpt, setExcerpt] = useState(initial.excerpt);
  const [categorySlug, setCategorySlug] = useState(initial.categorySlug);
  const [tags, setTags] = useState(initial.tags);
  const [tagInput, setTagInput] = useState("");
  const [cover, setCover] = useState(initial.coverImage);
  const [coverAlt, setCoverAlt] = useState(initial.coverImageAlt);
  const [keywords, setKeywords] = useState(initial.focusKeywords.split(",").map((k) => k.trim()).filter(Boolean));
  const [seoTitle, setSeoTitle] = useState(initial.seoTitle);
  const [seoDescription, setSeoDescription] = useState(initial.seoDescription);
  const [canonicalUrl, setCanonicalUrl] = useState(initial.canonicalUrl);
  const [noindex, setNoindex] = useState(initial.noindex);
  const [showToc, setShowToc] = useState(initial.showToc);
  const [publishedAt, setPublishedAt] = useState(initial.publishedAt);
  const [editDate, setEditDate] = useState(false);
  const [tab, setTab] = useState<"text" | "preview">("text");
  const [picker, setPicker] = useState<null | "insert" | "featured" | "gallery">(null);
  const [blockMenu, setBlockMenu] = useState(false);
  const [productDialog, setProductDialog] = useState(false);
  const [media, setMedia] = useState(props.media);
  const [dirty, setDirty] = useState(false);
  const [autosaveNote, setAutosaveNote] = useState("");
  const [showAutosave, setShowAutosave] = useState(Boolean(props.autosave));
  const textarea = useRef<HTMLTextAreaElement>(null);
  const lastAutosaved = useRef(initial.content + initial.title);

  const effectiveSlug = slugTouched ? slug : toSlug(title);

  // Mark dirty on any change after first render.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    setDirty(true);
  }, [title, slug, content, excerpt, categorySlug, tags, cover, coverAlt, keywords, seoTitle, seoDescription, canonicalUrl, noindex, showToc, publishedAt]);

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty && !pending) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, pending]);

  // Autosave every 60 seconds while there are unsaved changes.
  const latest = useRef({ title, content, excerpt, keywords, seoTitle, seoDescription });
  latest.current = { title, content, excerpt, keywords, seoTitle, seoDescription };
  useEffect(() => {
    const t = setInterval(async () => {
      const cur = latest.current;
      if (cur.content + cur.title === lastAutosaved.current) return;
      lastAutosaved.current = cur.content + cur.title;
      const fields = { title: cur.title, content: cur.content, excerpt: cur.excerpt, focusKeywords: cur.keywords.join(", "), seoTitle: cur.seoTitle, seoDescription: cur.seoDescription };
      try {
        if (initial.id) {
          await autosavePost(initial.id, fields);
        } else {
          localStorage.setItem(`hep-autosave-new-${initial.type}`, JSON.stringify({ ...fields, at: Date.now() }));
        }
        setAutosaveNote(`Draft autosaved at ${new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`);
      } catch {
        setAutosaveNote("Autosave failed. Save manually to keep your changes.");
      }
    }, 60_000);
    return () => clearInterval(t);
  }, [initial.id, initial.type]);

  // New post: offer to restore the browser backup.
  const [localBackup, setLocalBackup] = useState<null | { title: string; content: string; excerpt: string; focusKeywords: string; seoTitle: string; seoDescription: string; at: number }>(null);
  useEffect(() => {
    if (initial.id) return;
    try {
      const raw = localStorage.getItem(`hep-autosave-new-${initial.type}`);
      if (raw) setLocalBackup(JSON.parse(raw));
    } catch { /* storage unavailable */ }
  }, [initial.id, initial.type]);

  function restore(a: { title: string; content: string; excerpt: string; focusKeywords: string; seoTitle: string; seoDescription: string }) {
    setTitle(a.title); setContent(a.content); setExcerpt(a.excerpt);
    setKeywords(a.focusKeywords.split(",").map((k) => k.trim()).filter(Boolean));
    setSeoTitle(a.seoTitle ?? ""); setSeoDescription(a.seoDescription ?? "");
  }

  const ctx: RenderContext = useMemo(() => ({
    products: Object.fromEntries(props.products.map((p) => [p.id, p])),
    media: Object.fromEntries(media.map((m) => [m.id, { url: m.url, alt: m.alt }])),
  }), [props.products, media]);
  const rendered = useMemo(() => renderContent(content, ctx), [content, ctx]);
  const result = useMemo(
    () => analyzeSeo({
      title, seoTitle, seoDescription, excerpt, slug: effectiveSlug, content, html: rendered.html,
      focusKeywords: keywords, featuredImageAlt: coverAlt, otherKeywords: isPost ? props.otherKeywords : [],
      siteHost: props.siteUrl,
    }),
    [title, seoTitle, seoDescription, excerpt, effectiveSlug, content, rendered.html, keywords, coverAlt, isPost, props.otherKeywords, props.siteUrl],
  );
  const tone = scoreTone(result.score, props.min);
  const gated = isPost && props.block && result.score < props.min;

  /* ---------- text helpers ---------- */
  function insert(before: string, after = "", placeholder = "") {
    const el = textarea.current;
    if (!el) { setContent((c) => c + before + placeholder + after); return; }
    const { selectionStart: s, selectionEnd: e } = el;
    const sel = content.slice(s, e) || placeholder;
    const next = content.slice(0, s) + before + sel + after + content.slice(e);
    setContent(next);
    requestAnimationFrame(() => {
      el.focus();
      el.selectionStart = s + before.length;
      el.selectionEnd = s + before.length + sel.length;
    });
  }
  const block = (text: string) => insert(`\n\n${text}\n\n`);
  function linePrefix(prefix: string) {
    const el = textarea.current;
    const s = el?.selectionStart ?? content.length;
    const e = el?.selectionEnd ?? content.length;
    const start = content.lastIndexOf("\n", s - 1) + 1;
    const chunk = content.slice(start, e) || "List item";
    const out = chunk.split("\n").map((l, i) => (prefix === "1. " ? `${i + 1}. ` : prefix) + l).join("\n");
    setContent(content.slice(0, start) + out + content.slice(e));
  }
  function addLink() {
    const url = window.prompt("Enter the URL (start with / for a page on this site)", "https://");
    if (!url) return;
    const sponsored = /^https?:/.test(url) && window.confirm("Is this an affiliate or paid link? (OK adds rel=sponsored)");
    insert("[", `](${url}${sponsored ? ' "sponsored"' : ""})`, "link text");
  }

  function addTags(raw: string) {
    const next = [...tags];
    for (const t of raw.split(",").map((x) => x.trim()).filter(Boolean)) if (!next.some((x) => x.toLowerCase() === t.toLowerCase())) next.push(t);
    setTags(next);
    setTagInput("");
  }

  const permalinkBase = `${props.siteUrl.replace(/\/$/, "")}/`;
  const statusLabel = STATUS_LABEL[initial.status] ?? "Draft";
  const isLive = initial.status === "publish";
  const primaryLabel = isLive ? "Update" : props.canPublish ? "Publish" : "Submit for Review";

  return (
    <>
      {state?.error && <div className="notice notice-error" role="alert"><p>{state.error}</p></div>}
      {showAutosave && props.autosave && (
        <div className="notice notice-warning">
          <p>
            There is an autosave of this {noun.toLowerCase()} that is more recent than the version below ({new Date(props.autosave.createdAt).toLocaleString()}).{" "}
            <button type="button" className="button-link" onClick={() => { restore(props.autosave!); setShowAutosave(false); }}>Restore the autosave</button>{" "}
            <button type="button" className="button-link" onClick={() => setShowAutosave(false)}>Dismiss</button>
          </p>
        </div>
      )}
      {localBackup && (
        <div className="notice notice-info">
          <p>
            The backup of this {noun.toLowerCase()} in your browser is different from the version below.{" "}
            <button type="button" className="button-link" onClick={() => { restore(localBackup); setLocalBackup(null); }}>Restore the backup</button>{" "}
            <button type="button" className="button-link" onClick={() => { localStorage.removeItem(`hep-autosave-new-${initial.type}`); setLocalBackup(null); }}>Discard</button>
          </p>
        </div>
      )}

      <form
        action={(fd) => { setDirty(false); if (!initial.id) { try { localStorage.removeItem(`hep-autosave-new-${initial.type}`); } catch {} } formAction(fd); }}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") e.preventDefault(); }}
      >
        <input type="hidden" name="id" value={initial.id ?? ""} />
        <input type="hidden" name="type" value={initial.type} />
        <input type="hidden" name="slug" value={effectiveSlug} />
        <input type="hidden" name="content" value={content} />
        <input type="hidden" name="excerpt" value={excerpt} />
        <input type="hidden" name="tags" value={tags.join(",")} />
        <input type="hidden" name="coverImage" value={cover} />
        <input type="hidden" name="coverImageAlt" value={coverAlt} />
        <input type="hidden" name="focusKeywords" value={keywords.join(", ")} />
        <input type="hidden" name="seoTitle" value={seoTitle} />
        <input type="hidden" name="seoDescription" value={seoDescription} />
        <input type="hidden" name="canonicalUrl" value={canonicalUrl} />
        <input type="hidden" name="publishedAt" value={publishedAt} />
        {noindex && <input type="hidden" name="noindex" value="on" />}

        <div className="post-body">
          <div>
            <div id="titlediv">
              <input id="title" name="title" type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Add title" aria-label="Add title" autoComplete="off" />
            </div>
            <div className="edit-slug-box">
              <strong>Permalink:</strong>
              {editSlug ? (
                <>
                  <span>{permalinkBase}</span>
                  <input type="text" value={effectiveSlug} onChange={(e) => { setSlugTouched(true); setSlug(toSlug(e.target.value) || e.target.value.toLowerCase()); }} aria-label="URL slug" />
                  <button type="button" className="button button-small" onClick={() => setEditSlug(false)}>OK</button>
                </>
              ) : (
                <>
                  <a href={isLive ? `/${initial.slug}` : undefined} target="_blank">{permalinkBase}<b>{effectiveSlug || "…"}</b>/</a>
                  <button type="button" className="button button-small" onClick={() => { setSlugTouched(true); setSlug(effectiveSlug); setEditSlug(true); }}>Edit</button>
                </>
              )}
            </div>

            <div className="wp-editor-tools">
              <div style={{ display: "flex", gap: 6, position: "relative" }}>
                <button type="button" className="button" onClick={() => setPicker("insert")}>🖼 Add Media</button>
                <button type="button" className="button" onClick={() => setBlockMenu((b) => !b)} aria-expanded={blockMenu}>＋ Add Block ▾</button>
                {blockMenu && (
                  <div className="postbox" style={{ position: "absolute", top: 34, left: 110, zIndex: 20, minWidth: 220, margin: 0 }} onMouseLeave={() => setBlockMenu(false)}>
                    <div className="inside" style={{ margin: 0, padding: 6, display: "grid" }}>
                      {[
                        ["Affiliate product", () => setProductDialog(true)],
                        ["Gallery", () => setPicker("gallery")],
                        ["Columns (2)", () => block("[columns]\n[column]\nLeft column text\n[/column]\n[column]\nRight column text\n[/column]\n[/columns]")],
                        ["Columns (3)", () => block("[columns]\n[column]\nFirst\n[/column]\n[column]\nSecond\n[/column]\n[column]\nThird\n[/column]\n[/columns]")],
                        ["Button", () => block('[button url="https://" style="primary" align="center"]Button text[/button]')],
                        ["Table of contents (here)", () => block("[toc]")],
                        ["YouTube / Vimeo embed", () => block('[embed url="https://www.youtube.com/watch?v="]')],
                        ["Table", () => block("| Column 1 | Column 2 |\n| --- | --- |\n| Cell | Cell |")],
                      ].map(([label, fn]) => (
                        <button key={label as string} type="button" className="button-link" style={{ textAlign: "left", padding: "6px 8px", textDecoration: "none" }} onClick={() => { (fn as () => void)(); setBlockMenu(false); }}>
                          {label as string}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
              <div className="wp-editor-tabs">
                <button type="button" className={`wp-switch-editor${tab === "preview" ? " active" : ""}`} onClick={() => setTab("preview")}>Visual</button>
                <button type="button" className={`wp-switch-editor${tab === "text" ? " active" : ""}`} onClick={() => setTab("text")}>Text</button>
              </div>
            </div>
            <div className="wp-editor-container">
              {tab === "text" ? (
                <>
                  <div className="quicktags-toolbar" role="toolbar" aria-label="Formatting">
                    <button type="button" onClick={() => insert("**", "**", "bold text")}><b>b</b></button>
                    <button type="button" onClick={() => insert("*", "*", "italic text")}><i>i</i></button>
                    <button type="button" onClick={() => insert("\n\n## ", "\n\n", "Heading")}>H2</button>
                    <button type="button" onClick={() => insert("\n\n### ", "\n\n", "Subheading")}>H3</button>
                    <button type="button" onClick={addLink}>link</button>
                    <button type="button" onClick={() => linePrefix("> ")}>b-quote</button>
                    <button type="button" onClick={() => insert("~~", "~~", "deleted")}>del</button>
                    <button type="button" onClick={() => linePrefix("- ")}>ul</button>
                    <button type="button" onClick={() => linePrefix("1. ")}>ol</button>
                    <button type="button" onClick={() => setPicker("insert")}>img</button>
                    <button type="button" onClick={() => insert("`", "`", "code")}>code</button>
                    <button type="button" onClick={() => block("---")}>hr</button>
                  </div>
                  <textarea ref={textarea} className="wp-editor-area" value={content} onChange={(e) => setContent(e.target.value)} aria-label="Content (Markdown)" spellCheck />
                </>
              ) : (
                <div className="wp-editor-preview prose-herbal">
                  {showToc && isPost && !/\[toc\]/i.test(content) && rendered.headings.filter((h) => h.level <= 3).length > 1 && (
                    <p style={{ color: "#646970", fontSize: 12 }}>(Table of contents appears here on the site)</p>
                  )}
                  <div dangerouslySetInnerHTML={{ __html: rendered.html }} />
                </div>
              )}
            </div>
            <div className="post-status-info">
              <span>Word count: {words(content)}</span>
              <span>{autosaveNote || (initial.id ? `Last edited ${new Date(initial.updatedAt).toLocaleString()}` : "")}</span>
            </div>

            <div style={{ marginTop: 20 }}>
              <SeoPanel
                result={result} min={props.min} block={props.block} isPost={isPost} siteUrl={props.siteUrl}
                title={title} excerpt={excerpt} slug={effectiveSlug} setSlug={(v) => { setSlugTouched(true); setSlug(v); }}
                keywords={keywords} setKeywords={setKeywords}
                seoTitle={seoTitle} setSeoTitle={setSeoTitle}
                seoDescription={seoDescription} setSeoDescription={setSeoDescription}
                canonicalUrl={canonicalUrl} setCanonicalUrl={setCanonicalUrl}
                noindex={noindex} setNoindex={setNoindex}
              />
            </div>

            <div className="postbox">
              <div className="postbox-header"><h2 className="hndle">Excerpt</h2></div>
              <div className="inside">
                <textarea rows={3} style={{ width: "100%" }} value={excerpt} onChange={(e) => setExcerpt(e.target.value)} aria-label="Excerpt" />
                <p className="description">Excerpts are optional hand-crafted summaries of your content. They&apos;re shown on blog cards and used as the meta description when you don&apos;t write one.</p>
              </div>
            </div>
          </div>

          {/* ---------- Sidebar ---------- */}
          <div>
            <div className="postbox">
              <div className="postbox-header"><h2 className="hndle">Publish</h2></div>
              <div id="minor-publishing-actions">
                {!isLive ? (
                  <button type="submit" name="intent" value="draft" className="button" disabled={pending}>Save Draft</button>
                ) : <span />}
                {isLive ? (
                  <a className="button" href={`/${initial.slug}`} target="_blank">View {noun}</a>
                ) : (
                  <button type="button" className="button" onClick={() => setTab("preview")}>Preview</button>
                )}
              </div>
              <div className="misc-pub-section">Status: <b>{statusLabel}</b></div>
              <div className="misc-pub-section">Visibility: <b>{noindex ? "Public (noindex)" : "Public"}</b></div>
              {initial.id && (
                <div className="misc-pub-section">
                  Revisions: <b>{props.revisionCount}</b> <Link href={`/admin/${isPost ? "posts" : "pages"}/${initial.id}/revisions`}>Browse</Link>
                </div>
              )}
              <div className="misc-pub-section" style={{ flexWrap: "wrap" }}>
                {isLive ? "Published on:" : "Publish"} <b>{publishedAt ? new Date(publishedAt).toLocaleString() : "immediately"}</b>
                <button type="button" className="button-link" onClick={() => setEditDate((d) => !d)}>Edit</button>
                {editDate && (
                  <input type="datetime-local" value={publishedAt ? publishedAt.slice(0, 16) : ""} onChange={(e) => setPublishedAt(e.target.value)} aria-label="Publish date" style={{ width: "100%" }} />
                )}
              </div>
              <div className="misc-pub-section">
                SEO: <span className={`rank-math-score ${tone}`}>{result.score} / 100</span>
              </div>
              {isPost && (
                <div className="misc-pub-section">
                  <label style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <input type="checkbox" name="showToc" checked={showToc} onChange={(e) => setShowToc(e.target.checked)} /> Show table of contents
                  </label>
                </div>
              )}
              {!isPost && showToc && <input type="hidden" name="showToc" value="on" />}
              {gated && (
                <div className="misc-pub-section" style={{ color: "#b32d2e", display: "block" }}>
                  Publishing is locked until the SEO score reaches {props.min}. You can still save a draft.
                </div>
              )}
              <div id="major-publishing-actions">
                {initial.id ? (
                  <button type="submit" formAction={trashPost.bind(null, initial.id)} className="submitdelete" formNoValidate>Move to Trash</button>
                ) : <span />}
                <button type="submit" name="intent" value="publish" className="button-primary button-large" disabled={pending || gated} title={gated ? `SEO score must be ${props.min}+` : undefined}>
                  {pending ? "Saving…" : primaryLabel}
                </button>
              </div>
            </div>

            {isPost && (
              <div className="postbox">
                <div className="postbox-header"><h2 className="hndle">Categories</h2></div>
                <div className="inside">
                  <ul className="categorychecklist">
                    <li><label><input type="radio" name="categorySlug" value="" checked={!categorySlug} onChange={() => setCategorySlug("")} /> Uncategorized</label></li>
                    {props.categories.map((c) => (
                      <li key={c.slug}><label><input type="radio" name="categorySlug" value={c.slug} checked={categorySlug === c.slug} onChange={() => setCategorySlug(c.slug)} /> {c.name}</label></li>
                    ))}
                  </ul>
                  <p><Link href="/admin/categories" target="_blank">+ Add New Category</Link></p>
                </div>
              </div>
            )}

            {isPost && (
              <div className="postbox">
                <div className="postbox-header"><h2 className="hndle">Tags</h2></div>
                <div className="inside">
                  <div style={{ display: "flex", gap: 4 }}>
                    <input type="text" value={tagInput} onChange={(e) => setTagInput(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addTags(tagInput); } }} aria-label="Add new tag" style={{ flex: 1, minWidth: 0 }} list="popular-tags" />
                    <button type="button" className="button" onClick={() => addTags(tagInput)}>Add</button>
                  </div>
                  <datalist id="popular-tags">{props.popularTags.map((t) => <option key={t} value={t} />)}</datalist>
                  <p className="description">Separate tags with commas</p>
                  <div className="tagchecklist">
                    {tags.map((t) => (
                      <span key={t}><button type="button" aria-label={`Remove term: ${t}`} onClick={() => setTags(tags.filter((x) => x !== t))}>×</button>{t}</span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="postbox">
              <div className="postbox-header"><h2 className="hndle">Featured image</h2></div>
              <div className="inside">
                {cover ? (
                  <>
                    <button type="button" className="button-link" onClick={() => setPicker("featured")} style={{ display: "block", width: "100%" }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={cover} alt={coverAlt} style={{ width: "100%", height: "auto" }} />
                    </button>
                    <label style={{ display: "block", marginTop: 8 }}>Alt text
                      <input type="text" value={coverAlt} onChange={(e) => setCoverAlt(e.target.value)} style={{ width: "100%" }} />
                    </label>
                    <p><button type="button" className="button-link-delete" onClick={() => { setCover(""); setCoverAlt(""); }}>Remove featured image</button></p>
                  </>
                ) : (
                  <button type="button" className="button-link" onClick={() => setPicker("featured")}>Set featured image</button>
                )}
              </div>
            </div>
          </div>
        </div>
      </form>

      {picker && (
        <MediaPicker
          title={picker === "featured" ? "Featured image" : picker === "gallery" ? "Create gallery" : "Add media"}
          button={picker === "featured" ? "Set featured image" : picker === "gallery" ? "Insert gallery" : "Insert into post"}
          media={media}
          multiple={picker === "gallery"}
          blobEnabled={props.blobEnabled}
          canUpload={props.canUpload}
          onClose={() => setPicker(null)}
          onUploaded={(m) => setMedia((xs) => [m, ...xs])}
          onSelect={(items) => {
            if (picker === "featured") { setCover(items[0].url); setCoverAlt(items[0].alt); }
            else if (picker === "gallery") block(`[gallery ids="${items.map((i) => i.id).join(",")}" columns="${Math.min(4, items.length)}"]`);
            else for (const m of items) insert(`\n\n![${m.alt || m.title}](${m.url})\n\n`);
            setPicker(null);
          }}
        />
      )}
      {productDialog && <ProductDialog products={props.products} onClose={() => setProductDialog(false)} onInsert={(code) => { block(code); setProductDialog(false); }} />}
    </>
  );
}

function ProductDialog({ products, onClose, onInsert }: { products: ProductData[]; onClose: () => void; onInsert: (code: string) => void }) {
  const [id, setId] = useState<number | null>(products[0]?.id ?? null);
  const [layout, setLayout] = useState("");
  return (
    <>
      <div className="media-modal-backdrop" onClick={onClose} />
      <div className="media-modal" style={{ inset: "10% 20%" }} role="dialog" aria-modal="true" aria-label="Insert affiliate product">
        <div className="media-modal-header">
          <h1>Insert affiliate product</h1>
          <button type="button" className="media-modal-close" onClick={onClose} aria-label="Close dialog">×</button>
        </div>
        <div style={{ padding: 16, overflow: "auto", flex: 1 }}>
          {products.length === 0 ? (
            <p>No products yet. <Link href="/admin/products/new" target="_blank">Add your first affiliate product</Link>, then reopen this dialog.</p>
          ) : (
            <table className="wp-list-table">
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td style={{ width: 30 }}><input type="radio" name="pick-product" checked={id === p.id} onChange={() => setId(p.id)} aria-label={p.name} /></td>
                    <td style={{ width: 60 }}>{p.imageUrl && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={p.imageUrl} alt="" style={{ width: 48, height: 48, objectFit: "contain" }} />
                    )}</td>
                    <td><b>{p.name}</b><br /><span style={{ color: "#646970" }}>{p.price}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          <p style={{ marginTop: 16 }}>
            <label>Layout for this spot:{" "}
              <select value={layout} onChange={(e) => setLayout(e.target.value)}>
                <option value="">Product&apos;s saved design</option>
                <option value="horizontal">Horizontal</option>
                <option value="card">Card</option>
                <option value="compact">Compact</option>
              </select>
            </label>
          </p>
        </div>
        <div className="media-frame-toolbar">
          <button type="button" className="button-primary button-large" disabled={id == null} onClick={() => onInsert(`[product id="${id}"${layout ? ` layout="${layout}"` : ""}]`)}>Insert product</button>
        </div>
      </div>
    </>
  );
}
