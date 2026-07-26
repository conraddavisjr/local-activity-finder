"use client";

import { useState } from "react";
import { motion } from "framer-motion";

/**
 * Bottom sheet shown after the ⭐ "love" tap. Lets Conrad tag *why* he loves an
 * event (high-signal for the future recommendation engine) and leave a comment.
 * Suggested chips come from his interest tags; he can also add custom ones.
 */
export function StarSheet({
  eventTitle,
  suggestedTags,
  onSubmit,
  onClose,
}: {
  eventTitle: string;
  suggestedTags: string[];
  onSubmit: (tags: string[], comment: string) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [custom, setCustom] = useState("");
  const [comment, setComment] = useState("");

  const toggle = (tag: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      next.has(tag) ? next.delete(tag) : next.add(tag);
      return next;
    });
  };

  const addCustom = () => {
    const tag = custom.trim().toLowerCase();
    if (tag) {
      setSelected((prev) => new Set(prev).add(tag));
      setCustom("");
    }
  };

  const allChips = Array.from(
    new Set([...suggestedTags, ...selected]),
  );

  const handleSave = () => {
    onSubmit(Array.from(selected), comment.trim());
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      {/* Backdrop */}
      <button
        aria-label="Close"
        className="absolute inset-0 bg-black/60"
        onClick={onClose}
      />

      {/* Sheet */}
      <motion.div
        className="relative w-full rounded-t-3xl bg-neutral-900 p-5 pb-8 shadow-2xl"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ type: "spring", damping: 30, stiffness: 300 }}
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-neutral-700" />

        <h2 className="text-lg font-semibold text-amber-300">
          ⭐ Loved it
        </h2>
        <p className="mt-0.5 line-clamp-1 text-sm text-neutral-400">
          {eventTitle}
        </p>

        <p className="mt-4 mb-2 text-sm font-medium text-neutral-300">
          What do you love about it?
        </p>
        <div className="flex flex-wrap gap-2">
          {allChips.map((tag) => {
            const on = selected.has(tag);
            return (
              <button
                key={tag}
                onClick={() => toggle(tag)}
                className={`rounded-full px-3 py-1.5 text-sm transition ${
                  on
                    ? "bg-amber-400 text-neutral-900"
                    : "bg-neutral-800 text-neutral-300"
                }`}
              >
                {tag}
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex gap-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addCustom()}
            placeholder="Add a tag…"
            className="min-w-0 flex-1 rounded-lg bg-neutral-800 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
          />
          <button
            onClick={addCustom}
            className="rounded-lg bg-neutral-800 px-3 py-2 text-sm text-neutral-300"
          >
            Add
          </button>
        </div>

        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Add a note (optional)…"
          rows={2}
          className="mt-3 w-full resize-none rounded-lg bg-neutral-800 px-3 py-2 text-sm text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:ring-2 focus:ring-amber-400"
        />

        <div className="mt-4 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 rounded-xl bg-neutral-800 py-3 text-sm font-medium text-neutral-300"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            className="flex-1 rounded-xl bg-amber-400 py-3 text-sm font-semibold text-neutral-900"
          >
            Save
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
