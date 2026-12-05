# ZUNO LIVE (LiveKit) deployment notes

## What is now in the Android source

- LiveKit Android SDK and Compose video components.
- Real-time host publishing and viewer subscription (WebRTC).
- Public LIVE room discovery in the ZUNO named Firestore database.
- Camera/microphone controls and front/back camera switching.
- Live comments stored under each live session, with ZUNO text moderation before sending.
- Virtual gifts use the existing ZUNO coin/gift logic and appear in the LIVE chat.
- Report and block controls for viewers.
- Short-lived room tokens are requested from `/api/livekit-token`; the LiveKit API secret is not included in the APK.

## Server environment (Vercel project)

A trusted adult project administrator must configure these server-only environment variables:

- `LIVEKIT_URL` — the LiveKit WebSocket project URL (wss://...).
- `LIVEKIT_API_KEY` — the LiveKit API key.
- `LIVEKIT_API_SECRET` — the LiveKit API secret. Never put this in Android, GitHub source, or public Vite variables.

The token endpoint also verifies Firebase ID tokens for project `sonorous-boulevard-2q7xb`.

## Host safety gate

The server issues a publish token only when the Firebase ID token contains the trusted custom claim `liveHostAdultVerified: true`. This is intentionally not controlled by the Android app, local owner mode, or a client-side preference. A trusted adult administrator must apply the platform's age and safety review before any account is eligible to broadcast. Do not set this claim for a minor account. Viewers receive subscribe-only tokens.

## Firestore rules

Merge the blocks in `live-sessions-firestore.rules` into the rules for the named database:

`ai-studio-zuno-91f484ff-15c7-4e46-996a-2f7ed8b6929d`

Do not replace existing rules wholesale. Review the final merged rules before publishing them.

## Important remaining checks

- The Vercel environment variables and trusted adult-verification claim are external configuration; they are not available in this repository and have not been set by this change.
- The APK build must pass after the LiveKit integration, and the app still needs a real-device test with two signed-in test accounts.
- Chat moderation currently runs in the Android client. Firestore rules enforce authentication and length limits, but a production platform should add server-side moderation and abuse-rate limits before public launch.
- Viewer count is derived from the connected LiveKit room, not a trusted billing or analytics counter.
- LIVE hosting is unavailable until the trusted adult-verification check is configured; viewers can still join active rooms.
