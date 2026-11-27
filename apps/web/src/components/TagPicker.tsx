"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, Plus, X } from "lucide-react";
import { useMemo, useState } from "react";
import { api } from "../lib/api";
import { MAX_TAGS_PER_RATING, normalizeTag, SUGGESTED_TAGS } from "../lib/tags";

type TagPickerProps = {
  value: string[];
  onChange: (tags: string[]) => void;
};

export function TagPicker({ value, onChange }: TagPickerProps) {
  const [draft, setDraft] = useState("");

  const { data: popular } = useQuery({
    queryKey: ["tags", "popular"],
    queryFn: () => api.restaurants.tags(),
    staleTime: 10 * 60 * 1000,
  });

  // Community favourites first, then curated suggestions, then anything already selected.
  const options = useMemo(() => {
    const ordered = [...(popular?.data.map((t) => t.name) ?? []), ...SUGGESTED_TAGS, ...value];
    return [...new Set(ordered.map(normalizeTag))].slice(0, 24);
  }, [popular, value]);

  const atLimit = value.length >= MAX_TAGS_PER_RATING;

  function toggle(tag: string) {
    if (value.includes(tag)) onChange(value.filter((t) => t !== tag));
    else if (!atLimit) onChange([...value, tag]);
  }

  function addDraft() {
    const tag = normalizeTag(draft);
    if (tag && !value.includes(tag) && !atLimit) onChange([...value, tag]);
    setDraft("");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Tags">
        {options.map((tag) => {
          const selected = value.includes(tag);
          return (
            <button
              key={tag}
              type="button"
              onClick={() => toggle(tag)}
              aria-pressed={selected}
              disabled={!selected && atLimit}
              className={`focus-gentle inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-bold capitalize tracking-wide transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-40 ${
                selected
                  ? "border-accent bg-accent text-white shadow-md shadow-accent/20"
                  : "border-border bg-white text-muted hover:border-accent/50 hover:text-accent"
              }`}
            >
              {selected && <Check className="h-3 w-3" />}
              {tag}
            </button>
          );
        })}
      </div>

      <div className="flex gap-2">
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addDraft();
            }
          }}
          maxLength={40}
          disabled={atLimit}
          placeholder={atLimit ? `Up to ${MAX_TAGS_PER_RATING} tags` : "Add your own tag…"}
          aria-label="Custom tag"
          className="flex-1 rounded-full border border-border bg-white/60 px-5 py-3 text-sm text-foreground outline-none transition focus:border-accent/50 focus:ring-4 focus:ring-accent/5 placeholder:text-muted/70 disabled:opacity-50"
        />
        <button
          type="button"
          onClick={addDraft}
          disabled={!draft.trim() || atLimit}
          aria-label="Add tag"
          className="focus-gentle flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition hover:bg-accent disabled:opacity-30"
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      {value.some((t) => !options.includes(t)) && (
        <div className="flex flex-wrap gap-2">
          {value
            .filter((t) => !options.includes(t))
            .map((t) => (
              <span key={t} className="inline-flex items-center gap-1 rounded-full bg-accent px-3 py-1.5 text-xs font-bold capitalize text-white">
                {t}
                <button type="button" onClick={() => toggle(t)} aria-label={`Remove ${t}`}>
                  <X className="h-3 w-3" />
                </button>
              </span>
            ))}
        </div>
      )}
    </div>
  );
}

/** Read-only tag chips for review cards. */
export function TagList({ tags, className = "" }: { tags: string[]; className?: string }) {
  if (!tags.length) return null;
  return (
    <div className={`flex flex-wrap gap-1.5 ${className}`}>
      {tags.map((t) => (
        <span
          key={t}
          className="rounded-full border border-accent/15 bg-accent/5 px-2.5 py-1 text-[0.65rem] font-bold uppercase tracking-wider text-accent"
        >
          {t}
        </span>
      ))}
    </div>
  );
}
