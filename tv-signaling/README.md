# Konandai TV signalling

An isolated Cloudflare Worker and SQLite-backed Durable Object provide short-lived WebRTC rendezvous. The TV displays an expiring four-digit PIN; the remote enters it, and the TV approves the matching verification code before negotiation. Signalling sockets close after the encrypted peer-to-peer data channel opens. No TV video, remote commands, channel state, or history is relayed or stored. Reconnection uses a random 256-bit pairing secret saved on each device. The Worker accepts only the official PWA and local Android engine origins, and rate-limits connection attempts.

Both devices need Internet access for the initial rendezvous and reconnection. Direct WebRTC uses public STUN for ICE negotiation, with no TURN relay. The same Wi-Fi network is recommended; direct ICE can fail on restrictive or isolated networks. There is no requirement to enable local HTTP, multicast, microphone, or camera access. The PWA must be open and visible; browser background suspension can disconnect a peer.

Deployment: from this directory, run wrangler deploy --config wrangler.jsonc using the existing authorized account. No paid service is required by this configuration; free Workers/Durable Objects quotas apply. The namespace is dedicated to Konandai. Do not enable request/payload logging.

Sources: rtc-core.js is the shared engine; rtc-tv.js is the PWA adapter; rtc-remote.js is the Android adapter. The published appliance.js includes the core and TV adapter; the Android rtc-remote.js asset includes the core and remote adapter. Keep these synchronized when changing the protocol. Native Android UI remains separate from the local WebView engine.

Live regression: set PLAYWRIGHT_MODULE to the Playwright module path, then run node test-live.cjs ../tv/releases/8 . . The test uses two real Chromium sessions and the deployed Worker, not a mocked transport. Physical iPad Safari and Android WebView acceptance remain necessary.

The PWA supports multiple independently paired remotes. Each Add remote approval creates a separate key, direct connection, acknowledgement sequence and reconnect state. Existing single-pair storage is migrated on the first change to the saved list. Forget removes only the chosen remote. No remote APK or worker protocol change is required.

Multiple-remote live regression: set PLAYWRIGHT_MODULE to the Playwright module path, then run node tv-signaling/test-multi-remote.cjs from the repository root. The test starts with release 10, upgrades to the canonical TV source, and exercises two real WebRTC remote engines and saved pairing recovery.
