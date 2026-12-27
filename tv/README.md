# Konandai Web TV

One shared 19-channel browser player, public GitHub Pages site, standalone Acer host and phone-hosted local browser viewer. Video is loaded from official sources, not relayed. Pairing adapters and native launchers remain host-owned and are not downloadable Web TV updates.

## Web TV releases

The canonical source is this directory. To publish a tested change, run node tv/publish-webtv.cjs with a new increasing integer release number. Commit the generated index.html, latest.json and releases/<number>/ together with the source changes, then push main. Never change a published snapshot. The release directory has byte-preserving Git attributes so checksum verification works across Windows and Linux.

The manifest describes exactly 11 allowlisted assets, each with its size and SHA-256 digest. Verify every published asset against the raw GitHub manifest after pushing. Release 1 was superseded by release 2 after fixing Git line-ending normalization; do not activate release 1.

Local hosts check the single feed every 30 minutes while running. They stage and verify a complete new bundle, activate only after a connected screen reports standby with no outstanding commands or pairing requests, and accept it after healthy state acknowledgements. A failed trial rolls back to the last known-good bundle. Interrupted trials also roll back after a host restart. The Android Remote needs version 0.6.3 or later to update its hosted Web TV independently of the APK. The browser's local pairing session and the host's pairing records are not overwritten by bundle updates.

The public HTTPS viewer checks for new immutable snapshots and moves to them in standby. It can verify snapshot hashes before navigation. Public browser tabs do not have a native rollback supervisor, so the existing site and previous immutable snapshots remain available if an updated public page has a problem. Public release 8 and Remote 0.8.0 use direct WebRTC remote control after short-lived online signalling; see ../tv-signaling/README.md. Older local receivers remain available for compatibility.

The channel-catalogue discovery workflow is separate from application releases. It refreshes official channel metadata and preserves the last usable catalogue; it does not publish new player versions. Playback remains subject to broadcaster availability, browser autoplay policies and embedding restrictions.
Channel 17 (世界と暮らし) uses a continuous mixed rotation anchored at 06:00 Athens winter time on 18 December 2026. Category times are soft preferences. Programmes run to completion. The launch inventory records initial playback checks. Daily discovery uses publisher metadata and embed eligibility, skips duplicates and retains the existing mix on failure. The archive stops growing at 1,400 items or the catalogue safety margin. Remote 0.10.0 enables direct channel 17 selection and supports older 16-channel TVs. Legacy remotes receive a 16-slot compatibility view while tuned to 17.

## Release 15

In Settings, star the current channel to move it to the top of the guide. The volume ceiling applies to TV controls on this browser. YouTube caption preferences take effect on the next player load and depend on available tracks. The guide shows the planned next recording, subject to availability.

Channel 17 uses Athens time at each scheduled programme start. Within each cycle, nearby programmes are grouped in roughly 12-hour blocks and prioritised by subject. The first and last entries stay fixed. Playback advances on completion, so pauses and skipped videos may shift actual times. Drama order is unchanged.

Language counts in the catalogue audit use default track metadata, explicit subtitle languages and verified no-speech markers. Titles and topics alone never establish an audio language. The five additions were sampled in muted Edge with Japanese default track metadata. Unclassified archive material remains available.

Playback errors are retained locally for up to 200 events and pruned after seven days on write. Two recent availability errors (100, 101 or 150) deprioritise a recording for 24 hours where alternatives exist.

Channels 18 and 19 use the sports array in channels.json so older clients can read the original 17 channels. These are curated recordings, not live feeds. Only add videos tested in the embedded player.

## TV guide and clocks (release 20)

Open 番組表 on the remote or press G. Selecting a station in the list previews its schedule without interrupting playback. CH +/− moves through stations, 情報 advances a page, 前のCH goes back a page, and ▶ watches the selected station. 番組表 closes the guide. Channel numbers still tune directly. Keyboard arrows select stations (up/down) and pages (left/right), [ and ] change the Athens date, Home returns to now, Enter watches and Escape closes.

The seven date tabs use Athens calendar days. Both the programme rows and the information banner show local dates and 24-hour times for Europe/Athens and Asia/Tokyo. Recorded times are projections from the playlist, including known availability skips and the current playback position. Retuning, interruptions, changed catalogues and live recovery can change the times. English-language distributor titles with known Japanese equivalents are localized for display only.

NHK World Premium listings come from https://nhkworldpremium.com/ja/schedules. The timetable can be refreshed via tv/nhk-guide.cjs independently of the 11-file TV bundle. The app only shows dated entries within that published window. It never uses a domestic NHK schedule for the overseas feed. Unscheduled streams show the current title if known and upcoming options on other stations. No browser dependency is installed on the TV.

Run node tv/test-nhk-guide.cjs and node tv/test-guide.cjs. For Edge set CHROME_CHANNEL=msedge. PLAYWRIGHT_MODULE can point to an existing Playwright installation. TV_TEST_ROOT optionally tests an immutable release directory. To refresh the feed manually, run node tv/nhk-guide.cjs from the repository root.
