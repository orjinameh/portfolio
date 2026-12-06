"use client";
import { useState } from "react";
import type { MediaItem } from "@/lib/types";

/** Evidence image with a graceful fallback if a hosted file disappears. */
export function MediaFigure({ item }: { item: MediaItem }) {
  const [failed, setFailed] = useState(false);
  return (
    <figure className="media">
      {failed ? (
        <div className="media__missing">
          <p>This image could not be loaded.</p>
          <a href={item.src} target="_blank" rel="noopener noreferrer">
            Open it directly
          </a>
        </div>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={item.src} alt={item.alt} loading="lazy" onError={() => setFailed(true)} />
      )}
      {item.caption && <figcaption>{item.caption}</figcaption>}
    </figure>
  );
}
