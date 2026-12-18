# Konandai Web TV

One shared 17-channel browser player, public GitHub Pages site, standalone Acer host and phone-hosted local browser viewer. Video is loaded from official sources, not relayed. Pairing adapters and native launchers remain host-owned and are not downloadable Web TV updates.

## Web TV releases

The canonical source is this directory. To publish a tested change, run node tv/publish-webtv.cjs with a new increasing integer release number. Commit the generated index.html, latest.json and releases/<number>/ together with the source changes, then push main. Never change a published snapshot. The release directory has byte-preserving Git attributes so checksum verification works across Windows and Linux.

The manifest describes exactly 11 allowlisted assets, each with its size and SHA-256 digest. Verify every published asset against the raw GitHub manifest after pushing. Release 1 was superseded by release 2 after fixing Git line-ending normalization; do not activate release 1.

Local hosts check the single feed every 30 minutes while running. They stage and verify a complete new bundle, activate only after a connected screen reports standby with no outstanding commands or pairing requests, and accept it after healthy state acknowledgements. A failed trial rolls back to the last known-good bundle. Interrupted trials also roll back after a host restart. The Android Remote needs version 0.6.3 or later to update its hosted Web TV independently of the APK. The browser's local pairing session and the host's pairing records are not overwritten by bundle updates.

The public HTTPS viewer checks for new immutable snapshots and moves to them in standby. It can verify snapshot hashes before navigation. Public browser tabs do not have a native rollback supervisor, so the existing site and previous immutable snapshots remain available if an updated public page has a problem. Public release 8 and Remote 0.8.0 use direct WebRTC remote control after short-lived online signalling; see ../tv-signaling/README.md. Older local receivers remain available for compatibility.

The channel-catalogue discovery workflow is separate from application releases. It refreshes official channel metadata and preserves the last usable catalogue; it does not publish new player versions. Playback remains subject to broadcaster availability, browser autoplay policies and embedding restrictions.
Channel 17 (世界と暮らし) uses a continuous mixed rotation anchored at 06:00 Athens winter time on 18 December 2026. Category times are soft preferences. Programmes run to completion. The launch inventory records initial playback checks. Daily discovery uses publisher metadata and embed eligibility, skips duplicates and retains the existing mix on failure. The archive stops growing at 1,400 items or the catalogue safety margin. Remote 0.10.0 enables direct channel 17 selection and supports older 16-channel TVs. Legacy remotes receive a 16-slot compatibility view while tuned to 17.
