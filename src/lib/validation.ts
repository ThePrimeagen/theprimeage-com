import { z } from "zod";

// Content submission validation
export const createContentSchema = z.object({
  url: z
    .string()
    .url("Invalid URL format")
    .min(1, "URL is required")
    .max(2000, "URL too long"),
  title: z
    .string()
    .min(1, "Title is required")
    .max(300, "Title too long (max 300 characters)")
    .trim(),
});

export type CreateContentInput = z.infer<typeof createContentSchema>;

// Comment creation validation
export const createCommentSchema = z.object({
  content_id: z.string().uuid("Invalid content ID"),
  text: z
    .string()
    .min(1, "Comment text is required")
    .max(2000, "Comment too long (max 2000 characters)")
    .trim(),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;

// Vote validation
export const voteSchema = z.object({
  target_type: z.enum(["content", "comment"], {
    message: "Target type must be 'content' or 'comment'",
  }),
  target_id: z.string().min(1, "Target ID is required"),
  direction: z.enum(["up", "down", "none"], {
    message: "Direction must be 'up', 'down', or 'none'",
  }),
});

export type VoteInput = z.infer<typeof voteSchema>;

// Content status update validation
export const updateStatusSchema = z.object({
  status: z.enum(["none", "accepted", "rejected"], {
    message: "Status must be 'none', 'accepted', or 'rejected'",
  }),
});

export type UpdateStatusInput = z.infer<typeof updateStatusSchema>;

// Helper function to sanitize HTML/XSS
export function sanitizeText(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

// Helper to validate and parse with nice error messages
export function validateInput<T>(
  schema: z.ZodSchema<T>,
  data: unknown
): { success: true; data: T } | { success: false; error: string } {
  try {
    const result = schema.parse(data);
    return { success: true, data: result };
  } catch (error) {
    if (error instanceof z.ZodError) {
      const firstError = error.issues[0];
      return {
        success: false,
        error: firstError?.message || "Validation failed",
      };
    }
    return { success: false, error: "Invalid input" };
  }
}
