"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { presets } from "../lib/presets";
import type { Account, Post } from "../lib/types";

type Payload = {
  error?: string;
  message?: string;
  post?: Post;
};

export function Desk({
  posts,
  account,
  viewerName,
  simulated,
  readOnly,
  today,
}: {
  posts: Post[];
  account: Account;
  viewerName: string;
  simulated: boolean;
  readOnly: boolean;
  today: string;
}) {
  const router = useRouter();
  const [localPosts, setLocalPosts] = useState(posts);
  const [selected, setSelected] = useState(posts[0]?.id ?? "new");
  const [caption, setCaption] = useState(posts[0]?.caption ?? "");
  const [imageUrl, setImageUrl] = useState(posts[0]?.imageUrl ?? presets[0].url);
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");
  const [broken, setBroken] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setLocalPosts(posts);
  }, [posts]);

  useEffect(() => {
    if (selected === "new") return;
    const post = posts.find((item) => item.id === selected);
    if (!post) return;
    setCaption(post.caption);
    setImageUrl(post.imageUrl);
  }, [posts, selected]);

  const current = localPosts.find((item) => item.id === selected) ?? null;
  const waiting = localPosts.filter((item) => item.status === "ready" || item.status === "failed").length;
  const handle = account.mode === "live" ? `@${account.username}` : "@bookome";
  const locked = current?.status === "published" || current?.status === "sending";
  const dirty =
    selected === "new" ||
    (current !== null && (caption !== current.caption || imageUrl !== current.imageUrl));

  function chooseNew() {
    setSelected("new");
    setCaption("");
    setImageUrl(presets[0].url);
    setNotice("");
  }

  function replace(post: Post) {
    setLocalPosts((items) => {
      const index = items.findIndex((item) => item.id === post.id);
      if (index === -1) return [...items, post];
      return items.map((item) => (item.id === post.id ? post : item));
    });
    setSelected(post.id);
    setCaption(post.caption);
    setImageUrl(post.imageUrl);
  }

  async function save(): Promise<Post | null> {
    const payload = { caption, imageUrl };
    const creating = selected === "new";
    const response = await fetch(creating ? "/api/posts" : `/api/posts/${selected}`, {
      method: creating ? "POST" : "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = (await response.json().catch(() => ({ error: "desk_unavailable" }))) as Payload;
    if (!response.ok || !data.post) {
      setNotice(explain(data.error, data.message));
      return null;
    }
    replace(data.post);
    router.refresh();
    return data.post;
  }

  async function publishId(id: string) {
    const response = await fetch(`/api/posts/${id}`, { method: "POST" });
    const data = (await response.json().catch(() => ({ error: "desk_unavailable" }))) as Payload;
    if (data.post) replace(data.post);
    if (!response.ok) {
      setNotice(explain(data.error, data.message));
      return;
    }
    setNotice(data.post?.permalink ? "It's on Instagram." : "Instagram accepted it.");
    router.refresh();
  }

  async function send() {
    if (readOnly || busy) return;
    setBusy("post");
    setNotice("");
    try {
      let id = selected;
      if (selected === "new" || dirty) {
        const saved = await save();
        if (!saved) return;
        id = saved.id;
      }
      await publishId(id);
    } catch {
      setNotice("The desk couldn't reach itself.");
    } finally {
      setBusy("");
    }
  }

  async function keep() {
    if (readOnly || busy) return;
    setBusy("save");
    setNotice("");
    try {
      const saved = await save();
      if (saved) setNotice("Saved on the desk.");
    } catch {
      setNotice("The desk couldn't reach itself.");
    } finally {
      setBusy("");
    }
  }

  async function remove() {
    if (!current || readOnly || busy || locked) return;
    setBusy("delete");
    setNotice("");
    try {
      const response = await fetch(`/api/posts/${current.id}`, { method: "DELETE" });
      const data = (await response.json().catch(() => ({ error: "desk_unavailable" }))) as Payload;
      if (!response.ok) {
        setNotice(explain(data.error, data.message));
        return;
      }
      const rest = localPosts.filter((item) => item.id !== current.id);
      setLocalPosts(rest);
      const next = rest[0];
      if (next) setSelected(next.id);
      else chooseNew();
      setNotice("Taken off the desk.");
      router.refresh();
    } catch {
      setNotice("The desk couldn't reach itself.");
    } finally {
      setBusy("");
    }
  }

  async function sendNext() {
    const next = localPosts.find((item) => item.status === "ready" || item.status === "failed");
    if (!next) {
      setNotice("Nothing is waiting.");
      return;
    }
    if (selected !== next.id) {
      setSelected(next.id);
      setCaption(next.caption);
      setImageUrl(next.imageUrl);
    }
    if (selected === next.id) await send();
    else {
      setBusy("post");
      setNotice("");
      try {
        await publishId(next.id);
      } catch {
        setNotice("The desk couldn't reach itself.");
      } finally {
        setBusy("");
      }
    }
  }

  const preview = caption.trim() === "" ? "The caption shows up here." : caption;
  const previewAlt = caption.trim().split("\n")[0] || "Book Ome post";

  return (
    <main className="page">
      <header className="mast">
        <div>
          <p className="kicker">Social desk · {today}</p>
          <h1>
            Book <em>Ome</em>
          </h1>
        </div>
        <div className="mast-side">
          <p className="handle">
            {handle}
            <small>{waiting} waiting · {viewerName}</small>
          </p>
          <button type="button" className="post" onClick={() => void sendNext()} disabled={readOnly || busy !== "" || waiting === 0}>
            {busy === "post" ? "Sending…" : "Post next"}
          </button>
        </div>
      </header>
      <div className="rules" />
      <p className={account.mode === "error" ? "banner bad" : "banner"}>{banner(account, readOnly)}</p>
      {simulated ? (
        <p className="banner quiet">This local view uses a simulated viewer, not a signed-in person.</p>
      ) : null}
      <div className="layout">
        <section>
          <div className="tiles">
            {localPosts.map((post, index) => (
              <button
                key={post.id}
                type="button"
                className={selected === post.id ? "tile on" : "tile"}
                onClick={() => {
                  setSelected(post.id);
                  setNotice("");
                }}
                aria-label={`Post ${index + 1}, ${label(post.status)}`}
              >
                <Cover
                  src={post.imageUrl}
                  alt=""
                  fallback={post.caption.split("\n")[0] ?? "Book Ome"}
                  broken={broken}
                  onBreak={() => setBroken((items) => ({ ...items, [post.imageUrl]: true }))}
                />
                <span className="num">{String(index + 1).padStart(2, "0")}</span>
                <span className={`mark ${post.status}`} />
              </button>
            ))}
            <button type="button" className={selected === "new" ? "tile add on" : "tile add"} onClick={chooseNew}>
              New post
            </button>
          </div>
          <p className="legend">Gold is waiting. Green is on Instagram. Red didn't send.</p>
        </section>
        <aside className="detail">
          <div className="phone">
            <div className="phone-top">
              <span className="avatar">Bo</span>
              <span>{handle}</span>
            </div>
            <Cover
              src={imageUrl}
              alt={previewAlt}
              fallback={previewAlt}
              broken={broken}
              onBreak={() => setBroken((items) => ({ ...items, [imageUrl]: true }))}
            />
            <p className="blurb">{preview}</p>
          </div>
          <p className="field-label">{current ? label(current.status) : "New"}</p>
          <label>
            <span>Caption</span>
            <textarea
              value={caption}
              maxLength={2200}
              readOnly={readOnly || locked}
              onChange={(event) => setCaption(event.target.value)}
            />
          </label>
          <p className="count">{caption.trim().length} / 2200</p>
          {readOnly || locked ? null : (
            <>
              <span className="field-label">Image</span>
              <div className="swatches">
                {presets.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    className={imageUrl === preset.url ? "on" : ""}
                    title={preset.label}
                    onClick={() => setImageUrl(preset.url)}
                  >
                    <img src={preset.url} alt="" />
                  </button>
                ))}
              </div>
              <label>
                <span>Image link</span>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(event) => setImageUrl(event.target.value)}
                  placeholder="https://"
                />
              </label>
              <p className="hint">Instagram has to fetch this link itself, so it needs to be a public https image.</p>
            </>
          )}
          {current?.error ? <p className="notice">{current.error}</p> : null}
          {current?.permalink ? (
            <p className="notice">
              <a className="out" href={current.permalink} target="_blank" rel="noreferrer">
                View on Instagram
              </a>
            </p>
          ) : null}
          <div className="actions">
            <button type="button" className="post" onClick={() => void send()} disabled={readOnly || busy !== "" || locked || caption.trim() === ""}>
              {busy === "post" ? "Sending…" : "Post to Instagram"}
            </button>
            <button type="button" className="ghost" onClick={() => void keep()} disabled={readOnly || busy !== "" || locked || !dirty}>
              {busy === "save" ? "Saving…" : "Save"}
            </button>
            {current && !locked ? (
              <button type="button" className="texty" onClick={() => void remove()} disabled={readOnly || busy !== ""}>
                Remove
              </button>
            ) : null}
          </div>
          {notice ? <p className="notice">{notice}</p> : null}
        </aside>
      </div>
    </main>
  );
}

function Cover({
  src,
  alt,
  fallback,
  broken,
  onBreak,
}: {
  src: string;
  alt: string;
  fallback: string;
  broken: Record<string, boolean>;
  onBreak: () => void;
}) {
  if (!src.startsWith("https://") || broken[src]) {
    return (
      <div className="cover fallback">
        <span>{fallback || "Book Ome"}</span>
      </div>
    );
  }
  return <img src={src} alt={alt} onError={onBreak} />;
}

function label(status: Post["status"]): string {
  if (status === "published") return "On Instagram";
  if (status === "failed") return "Didn't send";
  if (status === "sending") return "Sending";
  return "On the desk";
}

function banner(account: Account, readOnly: boolean): string {
  if (readOnly) return "This preview can look through the desk. Posting stays on the live app.";
  if (account.mode === "live") return `Connected to @${account.username}. Post sends this tile to that Instagram account.`;
  if (account.mode === "error") return account.message;
  return "Sample desk. These posts are written and waiting. Nothing is sent until Instagram is connected.";
}

function explain(code?: string, detail?: string): string {
  if (code === "instagram_not_connected") return "Instagram isn't connected yet. This one stays on the desk.";
  if (code === "preview") return "Previews can look, not post. Use the live desk to send it.";
  if (code === "invalid_image") return "That image link needs to be a public https address.";
  if (code === "invalid_caption") return "Write a caption, up to 2,200 characters.";
  if (code === "already_published") return "Already on Instagram.";
  if (code === "sending") return "Already sending.";
  if (code === "locked") return "This one is already posted or on its way.";
  if (code === "full") return "The desk is holding 60 posts. Remove one that hasn't gone out.";
  if (code === "not_found") return "That post isn't on the desk.";
  if (code === "instagram_rejected") return detail || "Instagram didn't take this post.";
  return "The desk couldn't do that.";
}
