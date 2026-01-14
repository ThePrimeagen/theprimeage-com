import type { ContentType } from "./types";

export interface ParsedContent {
  type: ContentType;
  id: string;
}

export function parseContentUrl(url: string): ParsedContent | null {
  try {
    const parsed = new URL(url);

    // Twitter/X URLs
    if (
      parsed.hostname === "twitter.com" ||
      parsed.hostname === "x.com" ||
      parsed.hostname === "www.twitter.com" ||
      parsed.hostname === "www.x.com"
    ) {
      const match = parsed.pathname.match(/\/(?:.*\/)?status\/(\d+)/);
      if (match && match[1]) {
        return { type: "twitter", id: match[1] };
      }
    }

    // YouTube URLs
    if (
      parsed.hostname === "youtube.com" ||
      parsed.hostname === "www.youtube.com"
    ) {
      const videoId = parsed.searchParams.get("v");
      if (videoId) {
        return { type: "youtube", id: videoId };
      }
      // Shorts
      const shortsMatch = parsed.pathname.match(/\/shorts\/([a-zA-Z0-9_-]+)/);
      if (shortsMatch && shortsMatch[1]) {
        return { type: "youtube", id: shortsMatch[1] };
      }
    }

    // youtu.be short URLs
    if (parsed.hostname === "youtu.be") {
      const videoId = parsed.pathname.slice(1);
      if (videoId) {
        return { type: "youtube", id: videoId };
      }
    }

    return null;
  } catch {
    return null;
  }
}
