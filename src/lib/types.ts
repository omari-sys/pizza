export type PostStatus = "ready" | "sending" | "published" | "failed";

export type Post = {
  id: string;
  caption: string;
  imageUrl: string;
  status: PostStatus;
  permalink: string | null;
  error: string | null;
  createdAt: string;
  publishedAt: string | null;
};

export type Account =
  | { mode: "sample" }
  | { mode: "live"; username: string }
  | { mode: "error"; message: string };
