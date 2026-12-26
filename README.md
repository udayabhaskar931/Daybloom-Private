# Daybloom Private

An offline diary for Windows and Android. Arrange photos, journals, video clips and voice notes on an infinite canvas, then return to a day through its timeline or calendar.

![Daybloom's sample canvas with a lake, a café, a video and linked notes](docs/screenshots/canvas.png)

## Why I built it

I wanted a way to keep the story behind a photo. A picture of a boat shows the lake. The linked note can tell you how two friends spent ten minutes rowing in circles.

My next question was where those memories would live. Daybloom saves an encrypted copy on the device. You can also link a file in your own Google Drive or export a dated backup. The app runs without a hosted diary account.

## Features

- Drag cards, pan in any direction, zoom and connect related memories.
- Add photos, video, audio, comments, tags, moods and favorites.
- Browse by day, search a space or switch between multiple spaces.
- Work offline and unlock the local diary with a password.
- Restore up to ten earlier local saves and import classic Daybloom ZIP exports.

<p align="center">
  <img src="docs/screenshots/timeline.png" width="30%" alt="Chronological timeline of sample memories">
  <img src="docs/screenshots/calendar.png" width="30%" alt="Calendar with dates linked to photos">
  <img src="docs/screenshots/locked.png" width="30%" alt="Daybloom password screen">
</p>

All screenshots use fictional diary entries.

## Run locally

Install Node.js 22 or later, npm and Go 1.24 or later. From the project root run

```sh
npm ci
npm run build
cd desktop
go test ./...
go run -buildvcs=false . -serve
```

Open [Daybloom on this computer](http://127.0.0.1:47382/) in a current version of Chrome or Edge. Stop the local server with Ctrl+C. This development profile is separate from the Windows app profile. Use a test password and sample entries.

The Go launcher serves static assets on the loopback interface. The browser handles diary storage and encryption. See the [setup and recovery guide](docs/setup.md) for Windows packaging, Android signing, testing and migration.

## How storage works

| Component | Implementation |
| --- | --- |
| Canvas, timeline and editor | React, TypeScript and CSS |
| Local persistence | IndexedDB with encrypted manifests and attachments |
| Encryption | Web Crypto, AES-256-GCM and PBKDF2-HMAC-SHA256 |
| Windows | Go launcher and a dedicated Edge or Chrome profile |
| Android | Java, WebView and the Android document picker |
| Optional shared file | A user-selected `.bloom` file through the OS file provider |

Daybloom checks the linked file while the diary is open. Google Drive for desktop or the Android file provider transfers it. Wait for the upload to finish before switching devices. If Daybloom detects separate edit histories, it pauses the write so you can save both copies and import one as new spaces.

**Recovery matters.** There is no password reset. Keep a separate encrypted backup and test it before you remove the original. Clearing app or browser data can remove your local copy. Classic ZIP exports and downloaded originals are unencrypted. Do not commit your diary, credentials or signing keys.

## Project status

Personal prototype. Automated tests cover offline reopening, incorrect passwords, altered attachments, backup import, local history and conflicting edits with simulated storage providers. Live Google Drive synchronization and physical device support still need testing. The app has not had a professional security audit.

## Development

I used ChatGPT and OpenAI Codex for coding assistance, including implementation, debugging and code refinement. Third-party licenses are listed in [NOTICES.txt](NOTICES.txt).
