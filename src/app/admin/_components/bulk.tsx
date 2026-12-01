"use client";

import { useState } from "react";

/** "Select all" checkbox for list tables. */
export function CheckAll() {
  return (
    <input
      type="checkbox"
      aria-label="Select all"
      onChange={(e) => {
        const form = e.currentTarget.form;
        form?.querySelectorAll<HTMLInputElement>('input[name="ids"]').forEach((c) => (c.checked = e.currentTarget.checked));
        form?.querySelectorAll<HTMLInputElement>("input[data-checkall]").forEach((c) => (c.checked = e.currentTarget.checked));
      }}
      data-checkall
    />
  );
}

type Opt = { value: string; label: string };

/** Bulk actions dropdown; "Edit" reveals WordPress's Bulk Edit fields (category, tags). */
export function BulkActions({ actions, categories, tags }: { actions: Opt[]; categories?: Opt[]; tags?: Opt[] }) {
  const [action, setAction] = useState("");
  return (
    <div className="actions" style={{ flexWrap: "wrap" }}>
      <label className="screen-reader-text" htmlFor="bulk-action-selector" hidden>Select bulk action</label>
      <select id="bulk-action-selector" name="action" value={action} onChange={(e) => setAction(e.target.value)}>
        <option value="">Bulk actions</option>
        {actions.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
      </select>
      {action === "edit" && categories && (
        <>
          <select name="bulk_category" defaultValue="" aria-label="Set category">
            <option value="">— Category: no change —</option>
            <option value="__none">Uncategorized</option>
            {categories.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
          <input type="text" name="bulk_tags" placeholder="Add tags, comma separated" aria-label="Add tags" />
          {tags && tags.length > 0 && (
            <select name="bulk_remove_tag" defaultValue="" aria-label="Remove tag">
              <option value="">— Remove tag: none —</option>
              {tags.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          )}
        </>
      )}
      <button className="button" type="submit">Apply</button>
    </div>
  );
}
