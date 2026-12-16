# Konandai TV browser pilot

Independent HTTPS player with all 16 existing channel slots and the official public video IDs/catalogues. No media proxy, API secrets, device credentials or pairing material. Live channel metadata comes from official channel /live pages; recordings are clearly labelled as recordings, not original satellite broadcasts. Playback is subject to broadcaster availability and embedding restrictions. GitHub Pages serves the UI, not the video.

The updater only reads public metadata and retains the last valid catalogue if a source cannot be resolved. Scheduled workflows can be delayed, disabled after inactivity, or blocked by broadcaster services. The viewer reads the public raw catalogue so it does not rely on a new Pages build for each bot commit. If a live stream expires, the official-source link and refresh button remain available; the refresh button does not itself run the discovery job.

Native HLS is preferred on Safari; HLS.js is the fallback for compatible browsers. YouTube uses the official IFrame player. Users may need to press play for each channel on iPad. iPad hardware volume remains under iPadOS control. Add to Home Screen from Safari. Internet is required.

Android remote-to-iPad control is not part of this first playback pilot; the Acer receiver remains unchanged.
