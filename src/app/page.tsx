import { headers } from "next/headers";
import { getIdentity } from "../../cursor/identity.js";
import { instagramAccount } from "../lib/instagram";
import { listPosts } from "../lib/posts";
import { Desk } from "./desk";

export const dynamic = "force-dynamic";

export default async function Page() {
  const identity = await getIdentity(await headers());
  const today = new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "Asia/Jerusalem",
  }).format(new Date());

  if (!identity.verified) {
    return (
      <main className="closed">
        <p className="kicker">Book Ome</p>
        <h1>The desk is closed.</h1>
        <p>Sign in to write the grid and post it.</p>
      </main>
    );
  }

  const [posts, account] = await Promise.all([listPosts(), instagramAccount()]);
  const viewerName = identity.name.trim() === "" ? "Owner" : identity.name;

  return (
    <Desk
      posts={posts}
      account={account}
      viewerName={viewerName}
      simulated={identity.simulated === true}
      readOnly={identity.stage === "preview"}
      today={today}
    />
  );
}
