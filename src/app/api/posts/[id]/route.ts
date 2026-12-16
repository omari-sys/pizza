import { owner, previewBlocked } from "../../../../lib/guard";
import { json } from "../../../../lib/http";
import { deletePost, getPost, publishPost, updatePost } from "../../../../lib/posts";
import { captionOrNull, imageUrlOrNull } from "../../../../lib/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const ID = /^[A-Za-z0-9_-]{1,80}$/;

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await owner(request);
  if (viewer instanceof Response) return viewer;
  const blocked = previewBlocked(viewer);
  if (blocked) return blocked;
  const id = await postId(context);
  if (!id) return json({ error: "not_found" }, 404);
  let body: { caption?: unknown; imageUrl?: unknown };
  try {
    body = (await request.json()) as { caption?: unknown; imageUrl?: unknown };
  } catch {
    return json({ error: "invalid" }, 400);
  }
  const caption = captionOrNull(body.caption);
  const imageUrl = imageUrlOrNull(body.imageUrl);
  if (!caption) return json({ error: "invalid_caption" }, 400);
  if (!imageUrl) return json({ error: "invalid_image" }, 400);
  try {
    const post = await updatePost(id, caption, imageUrl);
    if (!post) {
      const existing = await getPost(id);
      if (!existing) return json({ error: "not_found" }, 404);
      return json({ error: "locked", post: existing }, 409);
    }
    return json({ post });
  } catch {
    return json({ error: "desk_unavailable" }, 500);
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await owner(request);
  if (viewer instanceof Response) return viewer;
  const blocked = previewBlocked(viewer);
  if (blocked) return blocked;
  const id = await postId(context);
  if (!id) return json({ error: "not_found" }, 404);
  try {
    const removed = await deletePost(id);
    if (!removed) {
      const existing = await getPost(id);
      if (!existing) return json({ error: "not_found" }, 404);
      return json({ error: "locked", post: existing }, 409);
    }
    return json({ ok: true });
  } catch {
    return json({ error: "desk_unavailable" }, 500);
  }
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await owner(request);
  if (viewer instanceof Response) return viewer;
  const blocked = previewBlocked(viewer);
  if (blocked) return blocked;
  const id = await postId(context);
  if (!id) return json({ error: "not_found" }, 404);
  try {
    const result = await publishPost(id);
    if (!result.ok) {
      return json({ error: result.error, message: result.message, post: result.post }, result.status);
    }
    return json({ post: result.post });
  } catch {
    return json({ error: "desk_unavailable" }, 500);
  }
}

async function postId(context: { params: Promise<{ id: string }> }): Promise<string | null> {
  const { id } = await context.params;
  return ID.test(id) ? id : null;
}
