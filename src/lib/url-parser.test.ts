import { describe, it, expect } from "vitest";
import { parseContentUrl } from "./url-parser";

describe("parseContentUrl", () => {
  describe("Twitter URLs", () => {
    it("parses twitter.com status URL", () => {
      const result = parseContentUrl(
        "https://twitter.com/ThePrimeagen/status/1234567890"
      );
      expect(result).toEqual({ type: "twitter", id: "1234567890" });
    });

    it("parses x.com status URL", () => {
      const result = parseContentUrl(
        "https://x.com/ThePrimeagen/status/1234567890"
      );
      expect(result).toEqual({ type: "twitter", id: "1234567890" });
    });

    it("parses www.twitter.com status URL", () => {
      const result = parseContentUrl(
        "https://www.twitter.com/user/status/9876543210"
      );
      expect(result).toEqual({ type: "twitter", id: "9876543210" });
    });

    it("parses www.x.com status URL", () => {
      const result = parseContentUrl(
        "https://www.x.com/user/status/1111111111"
      );
      expect(result).toEqual({ type: "twitter", id: "1111111111" });
    });

    it("parses Twitter URL with query parameters", () => {
      const result = parseContentUrl(
        "https://twitter.com/user/status/1234567890?s=20&t=abc123"
      );
      expect(result).toEqual({ type: "twitter", id: "1234567890" });
    });

    it("returns null for Twitter URL without status", () => {
      const result = parseContentUrl("https://twitter.com/ThePrimeagen");
      expect(result).toBeNull();
    });
  });

  describe("YouTube URLs", () => {
    it("parses standard youtube.com watch URL", () => {
      const result = parseContentUrl("https://youtube.com/watch?v=dQw4w9WgXcQ");
      expect(result).toEqual({ type: "youtube", id: "dQw4w9WgXcQ" });
    });

    it("parses www.youtube.com watch URL", () => {
      const result = parseContentUrl(
        "https://www.youtube.com/watch?v=abc123xyz"
      );
      expect(result).toEqual({ type: "youtube", id: "abc123xyz" });
    });

    it("parses YouTube URL with additional parameters", () => {
      const result = parseContentUrl(
        "https://www.youtube.com/watch?v=test123&t=120s&list=PLabc"
      );
      expect(result).toEqual({ type: "youtube", id: "test123" });
    });

    it("parses youtube shorts URL", () => {
      const result = parseContentUrl(
        "https://www.youtube.com/shorts/abc123def"
      );
      expect(result).toEqual({ type: "youtube", id: "abc123def" });
    });

    it("parses youtube.com shorts URL", () => {
      const result = parseContentUrl("https://youtube.com/shorts/xyz789");
      expect(result).toEqual({ type: "youtube", id: "xyz789" });
    });

    it("returns null for YouTube URL without video ID", () => {
      const result = parseContentUrl("https://youtube.com/watch");
      expect(result).toBeNull();
    });

    it("returns null for YouTube channel URL", () => {
      const result = parseContentUrl("https://youtube.com/@ThePrimeagen");
      expect(result).toBeNull();
    });
  });

  describe("youtu.be short URLs", () => {
    it("parses youtu.be short URL", () => {
      const result = parseContentUrl("https://youtu.be/dQw4w9WgXcQ");
      expect(result).toEqual({ type: "youtube", id: "dQw4w9WgXcQ" });
    });

    it("parses youtu.be URL with timestamp", () => {
      const result = parseContentUrl("https://youtu.be/abc123?t=30");
      expect(result).toEqual({ type: "youtube", id: "abc123" });
    });
  });

  describe("Invalid URLs", () => {
    it("returns null for invalid URL format", () => {
      expect(parseContentUrl("not-a-url")).toBeNull();
    });

    it("returns null for empty string", () => {
      expect(parseContentUrl("")).toBeNull();
    });

    it("returns null for unsupported domain", () => {
      expect(parseContentUrl("https://facebook.com/video/123")).toBeNull();
    });

    it("returns null for Instagram URL", () => {
      expect(parseContentUrl("https://instagram.com/p/abc123")).toBeNull();
    });

    it("returns null for TikTok URL", () => {
      expect(parseContentUrl("https://tiktok.com/@user/video/123")).toBeNull();
    });
  });

  describe("Edge cases", () => {
    it("handles URL with special characters in video ID", () => {
      const result = parseContentUrl("https://youtu.be/_test-123_ABC");
      expect(result).toEqual({ type: "youtube", id: "_test-123_ABC" });
    });

    it("handles Twitter status with very long ID", () => {
      const result = parseContentUrl(
        "https://twitter.com/user/status/12345678901234567890"
      );
      expect(result).toEqual({ type: "twitter", id: "12345678901234567890" });
    });

    it("handles HTTP URLs (non-HTTPS)", () => {
      const result = parseContentUrl("http://youtube.com/watch?v=test123");
      expect(result).toEqual({ type: "youtube", id: "test123" });
    });
  });
});
