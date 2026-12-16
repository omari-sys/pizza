import { requireIdentity } from "../../cursor/identity.js";
import { json } from "./http";

export type Owner = {
  verified: true;
  name: string;
  kind: string;
  stage: string;
  simulated?: boolean;
};

export async function owner(request: Request): Promise<Owner | Response> {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  if (!identity || identity.verified !== true) return json({ error: "unauthorized" }, 401);
  return {
    verified: true,
    name: typeof identity.name === "string" ? identity.name : "",
    kind: typeof identity.kind === "string" ? identity.kind : "person",
    stage: identity.stage === "preview" ? "preview" : "production",
    simulated: identity.simulated === true,
  };
}

export function previewBlocked(viewer: Owner): Response | null {
  if (viewer.stage !== "preview") return null;
  return json({ error: "preview" }, 403);
}
