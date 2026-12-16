import type { Account } from "./types";
import { permalinkOrNull } from "./validate";

const GRAPH = "https://graph.facebook.com/v21.0";

type Creds = { token: string; userId: string };

function creds(): Creds | null {
  const token = process.env.INSTAGRAM_ACCESS_TOKEN?.trim() ?? "";
  const userId = process.env.INSTAGRAM_USER_ID?.trim() ?? "";
  if (token.length < 20 || !/^\d{5,32}$/.test(userId)) return null;
  return { token, userId };
}

export function instagramConfigured(): boolean {
  return creds() !== null;
}

export async function instagramAccount(): Promise<Account> {
  const auth = creds();
  if (!auth) return { mode: "sample" };
  try {
    const data = await graphGet(auth, `${auth.userId}?fields=username`);
    const username = typeof data.username === "string" ? data.username : "";
    if (username === "") return { mode: "error", message: "Instagram didn't return the account name." };
    return { mode: "live", username };
  } catch (error) {
    return { mode: "error", message: error instanceof Error ? error.message : "Instagram didn't answer." };
  }
}

export async function publishPhoto(
  imageUrl: string,
  caption: string,
): Promise<{ mediaId: string; permalink: string | null }> {
  const auth = creds();
  if (!auth) throw new InstagramError("Instagram isn't connected.");
  const created = await graphPost(auth, `${auth.userId}/media`, { image_url: imageUrl, caption });
  const creationId = typeof created.id === "string" ? created.id : "";
  if (!/^\d+$/.test(creationId)) throw new InstagramError("Instagram didn't start the post.");
  await waitUntilReady(auth, creationId);
  const published = await graphPost(auth, `${auth.userId}/media_publish`, { creation_id: creationId });
  const mediaId = typeof published.id === "string" ? published.id : "";
  if (!/^\d+$/.test(mediaId)) throw new InstagramError("Instagram didn't return the post.");
  let permalink: string | null = null;
  try {
    const media = await graphGet(auth, `${mediaId}?fields=permalink`);
    permalink = permalinkOrNull(media.permalink);
  } catch {
    permalink = null;
  }
  return { mediaId, permalink };
}

async function waitUntilReady(auth: Creds, creationId: string): Promise<void> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const status = await graphGet(auth, `${creationId}?fields=status_code`);
    const code = typeof status.status_code === "string" ? status.status_code : "FINISHED";
    if (code === "FINISHED" || code === "PUBLISHED") return;
    if (code === "ERROR" || code === "EXPIRED") throw new InstagramError("Instagram couldn't prepare the image.");
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  throw new InstagramError("Instagram is still preparing the image. Try again in a moment.");
}

async function graphGet(auth: Creds, path: string): Promise<Record<string, unknown>> {
  return graph(auth, path, null);
}

async function graphPost(auth: Creds, path: string, body: Record<string, string>): Promise<Record<string, unknown>> {
  return graph(auth, path, body);
}

async function graph(auth: Creds, path: string, body: Record<string, string> | null): Promise<Record<string, unknown>> {
  const url = new URL(`${GRAPH}/${path}`);
  url.searchParams.set("access_token", auth.token);
  let response: Response;
  try {
    response = await fetch(url, {
      method: body ? "POST" : "GET",
      headers: body ? { "content-type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
  } catch {
    throw new InstagramError("Instagram didn't answer.");
  }
  const data = (await response.json().catch(() => ({}))) as {
    error?: { message?: string; code?: number };
  } & Record<string, unknown>;
  if (!response.ok) {
    const code = data.error?.code;
    if (code === 190) throw new InstagramError("Instagram refused the access token.");
    if (code === 10 || code === 200) throw new InstagramError("The token is missing permission to publish.");
    throw new InstagramError(safeGraphMessage(data.error?.message));
  }
  return data;
}

function safeGraphMessage(message: string | undefined): string {
  const text = (message ?? "Instagram refused this post.").replace(/[A-Za-z0-9_-]{24,}/g, "…");
  return text.slice(0, 180);
}

export class InstagramError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InstagramError";
  }
}
