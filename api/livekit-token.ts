import { createHmac, createPublicKey, randomUUID, verify as verifySignature } from "node:crypto";
import { Buffer } from "node:buffer";

const PROJECT_ID = "sonorous-boulevard-2q7xb";
const JWKS_URL = "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";
let cachedKeys: any[] = [];
let keysExpireAt = 0;

function base64url(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function decodePart(value: string) {
  return JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
}

async function firebaseClaims(idToken: string) {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Invalid Firebase ID token.");
  const header = decodePart(parts[0]);
  const claims = decodePart(parts[1]);
  if (header.alg !== "RS256" || !header.kid) throw new Error("Unsupported token signature.");

  if (Date.now() > keysExpireAt || cachedKeys.length === 0) {
    const response = await fetch(JWKS_URL, { cache: "no-store" });
    if (!response.ok) throw new Error("Could not verify sign-in.");
    const jwks = await response.json() as { keys?: any[] };
    cachedKeys = jwks.keys ?? [];
    keysExpireAt = Date.now() + 45 * 60 * 1000;
  }
  const jwk = cachedKeys.find((key) => key.kid === header.kid);
  if (!jwk) throw new Error("Sign-in key is no longer valid.");
  const publicKey = createPublicKey({ key: jwk, format: "jwk" });
  const signedData = Buffer.from(parts[0] + "." + parts[1]);
  const signature = Buffer.from(parts[2], "base64url");
  if (!verifySignature("RSA-SHA256", signedData, publicKey, signature)) {
    throw new Error("Invalid sign-in signature.");
  }

  const now = Math.floor(Date.now() / 1000);
  if (
    claims.aud !== PROJECT_ID ||
    claims.iss !== `https://securetoken.google.com/${PROJECT_ID}` ||
    typeof claims.sub !== "string" ||
    claims.sub.length === 0 ||
    claims.sub.length > 128 ||
    !Number.isFinite(claims.exp) ||
    claims.exp <= now ||
    !Number.isFinite(claims.iat) ||
    claims.iat > now + 60
  ) {
    throw new Error("Sign-in has expired. Please sign in again.");
  }
  return claims;
}

function liveKitJwt(apiKey: string, apiSecret: string, uid: string, roomName: string, canPublish: boolean) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(JSON.stringify({
    iss: apiKey,
    sub: uid,
    nbf: now,
    exp: now + 60 * 60,
    video: {
      roomJoin: true,
      room: roomName,
      canPublish,
      canSubscribe: true,
      canPublishData: false,
      ...(canPublish ? { canPublishSources: ["camera", "microphone"] } : {}),
    },
  }));
  const signature = createHmac("sha256", apiSecret)
    .update(header + "." + payload)
    .digest("base64url");
  return header + "." + payload + "." + signature;
}

export default async function handler(req: any, res: any) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  try {
    const env = (globalThis as any).process?.env ?? {};
    const serverUrl = env.LIVEKIT_URL as string | undefined;
    const apiKey = env.LIVEKIT_API_KEY as string | undefined;
    const apiSecret = env.LIVEKIT_API_SECRET as string | undefined;
    if (!serverUrl || !apiKey || !apiSecret) {
      return res.status(503).json({ error: "LIVE service is not configured yet." });
    }

    const authorization = req.headers?.authorization ?? req.headers?.Authorization;
    const bearer = Array.isArray(authorization) ? authorization[0] : authorization;
    const idToken = typeof bearer === "string" && bearer.startsWith("Bearer ")
      ? bearer.slice(7)
      : "";
    if (!idToken) return res.status(401).json({ error: "Please sign in to use ZUNO LIVE." });

    const claims = await firebaseClaims(idToken);
    const body = typeof req.body === "string" ? JSON.parse(req.body) : (req.body ?? {});
    const action = body.action === "host" ? "host" : "viewer";
    const requestedRoom = typeof body.roomName === "string" ? body.roomName : "";
    const roomName = requestedRoom || `zuno_${randomUUID().replace(/-/g, "")}`;
    if (!/^zuno_[A-Za-z0-9_-]{8,80}$/.test(roomName)) {
      return res.status(400).json({ error: "Invalid LIVE room." });
    }

    // Public broadcasting is restricted to accounts independently verified as adults.
    // This custom claim can only be assigned by a trusted Firebase Admin environment.
    if (action === "host" && claims.liveHostAdultVerified !== true) {
      return res.status(403).json({
        error: "LIVE hosting is available only to adult-verified creators. You can still watch approved LIVE sessions.",
      });
    }

    const token = liveKitJwt(apiKey, apiSecret, claims.sub, roomName, action === "host");
    return res.status(200).json({ serverUrl, token, roomName, role: action });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not create LIVE connection.";
    return res.status(401).json({ error: message });
  }
}
