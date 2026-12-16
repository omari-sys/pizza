import { randomUUID } from "node:crypto";
import { sql } from "./db";
import { InstagramError, instagramConfigured, publishPhoto } from "./instagram";
import type { Post, PostStatus } from "./types";

const COLUMNS = "id, caption, image_url, status, permalink, error, created_at, published_at";

type Row = {
  id: string;
  caption: string;
  image_url: string;
  status: string;
  permalink: string | null;
  error: string | null;
  created_at: string | Date;
  published_at: string | Date | null;
};

const STATUSES = new Set<PostStatus>(["ready", "sending", "published", "failed"]);

function mapRow(row: Row): Post {
  const status = STATUSES.has(row.status as PostStatus) ? (row.status as PostStatus) : "ready";
  return {
    id: row.id,
    caption: row.caption,
    imageUrl: row.image_url,
    status,
    permalink: row.permalink,
    error: row.error,
    createdAt: new Date(row.created_at).toISOString(),
    publishedAt: row.published_at ? new Date(row.published_at).toISOString() : null,
  };
}

export async function listPosts(): Promise<Post[]> {
  const rows = await sql<Row>(`select ${COLUMNS} from posts order by created_at asc`);
  return rows.map(mapRow);
}

export async function getPost(id: string): Promise<Post | null> {
  const rows = await sql<Row>(`select ${COLUMNS} from posts where id = $1`, [id]);
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function createPost(caption: string, imageUrl: string): Promise<Post | "full"> {
  const counts = await sql<{ n: number | string }>("select count(*)::int as n from posts");
  if (Number(counts[0]?.n ?? 0) >= 60) return "full";
  const rows = await sql<Row>(
    `insert into posts (id, caption, image_url) values ($1, $2, $3) returning ${COLUMNS}`,
    [`p_${randomUUID()}`, caption, imageUrl],
  );
  return mapRow(rows[0]);
}

export async function updatePost(id: string, caption: string, imageUrl: string): Promise<Post | null> {
  const rows = await sql<Row>(
    `update posts
     set caption = $2,
         image_url = $3,
         error = null,
         status = case when status = 'failed' then 'ready' else status end,
         updated_at = now()
     where id = $1 and status <> 'published' and status <> 'sending'
     returning ${COLUMNS}`,
    [id, caption, imageUrl],
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function deletePost(id: string): Promise<boolean> {
  const rows = await sql<{ id: string }>(
    "delete from posts where id = $1 and status <> 'published' and status <> 'sending' returning id",
    [id],
  );
  return rows.length > 0;
}

export type PublishResult =
  | { ok: true; post: Post }
  | { ok: false; status: number; error: string; message?: string; post?: Post };

export async function publishPost(id: string): Promise<PublishResult> {
  if (!instagramConfigured()) {
    const post = await getPost(id);
    if (!post) return { ok: false, status: 404, error: "not_found" };
    if (post.status === "published") return { ok: false, status: 409, error: "already_published", post };
    return { ok: false, status: 409, error: "instagram_not_connected", post };
  }

  const claimed = await sql<Row>(
    `update posts
     set status = 'sending', error = null, updated_at = now()
     where id = $1 and (
       status in ('ready', 'failed')
       or (status = 'sending' and updated_at < now() - interval '2 minutes')
     )
     returning ${COLUMNS}`,
    [id],
  );
  const post = claimed[0] ? mapRow(claimed[0]) : null;
  if (!post) {
    const existing = await getPost(id);
    if (!existing) return { ok: false, status: 404, error: "not_found" };
    if (existing.status === "published") return { ok: false, status: 409, error: "already_published", post: existing };
    return { ok: false, status: 409, error: "sending", post: existing };
  }

  try {
    const sent = await publishPhoto(post.imageUrl, post.caption);
    const saved = await sql<Row>(
      `update posts
       set status = 'published', ig_media_id = $2, permalink = $3, error = null, published_at = now(), updated_at = now()
       where id = $1
       returning ${COLUMNS}`,
      [id, sent.mediaId, sent.permalink],
    );
    return { ok: true, post: mapRow(saved[0] ?? { ...rowFrom(post), status: "published", permalink: sent.permalink }) };
  } catch (error) {
    const message = error instanceof InstagramError ? error.message : "Instagram didn't take this post.";
    const failed = await sql<Row>(
      `update posts set status = 'failed', error = $2, updated_at = now() where id = $1 returning ${COLUMNS}`,
      [id, message],
    );
    return {
      ok: false,
      status: 502,
      error: "instagram_rejected",
      message,
      post: failed[0] ? mapRow(failed[0]) : undefined,
    };
  }
}

function rowFrom(post: Post): Row {
  return {
    id: post.id,
    caption: post.caption,
    image_url: post.imageUrl,
    status: post.status,
    permalink: post.permalink,
    error: post.error,
    created_at: post.createdAt,
    published_at: post.publishedAt,
  };
}
