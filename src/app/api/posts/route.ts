import { owner, previewBlocked } from "../../../lib/guard";
import { json } from "../../../lib/http";
import { instagramAccount } from "../../../lib/instagram";
import { createPost, listPosts } from "../../../lib/posts";
import { captionOrNull, imageUrlOrNull } from "../../../lib/validate";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const viewer = await owner(request);
  if (viewer instanceof Response) return viewer;
  try {
    const [posts, account] = await Promise.all([listPosts(), instagramAccount()]);
    return json({ posts, account });
  } catch {
    return json({ error: "desk_unavailable" }, 500);
  }
}

export async function POST(request: Request) {
  const viewer = await owner(request);
  if (viewer instanceof Response) return viewer;
  const blocked = previewBlocked(viewer);
  if (blocked) return blocked;
  const body = await readBody(request);
  if (body instanceof Response) return body;
  const caption = captionOrNull(body.caption);
  const imageUrl = imageUrlOrNull(body.imageUrl);
  if (!caption) return json({ error: "invalid_caption" }, 400);
  if (!imageUrl) return json({ error: "invalid_image" }, 400);
  try {
    const post = await createPost(caption, imageUrl);
    if (post === "full") return json({ error: "full" }, 409);
    return json({ post }, 201);
  } catch {
    return json({ error: "desk_unavailable" }, 500);
  }
}

async function readBody(request: Request): Promise<{ caption?: unknown; imageUrl?: unknown } | Response> {
  try {
    const body = (await request.json()) as { caption?: unknown; imageUrl?: unknown };
    if (!body || typeof body !== "object") return json({ error: "invalid" }, 400);
    return body;
  } catch {
    return json({ error: "invalid" }, 400);
  }
}
