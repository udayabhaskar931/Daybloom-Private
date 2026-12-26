# Daybloom Private 1.0

Daybloom is a personal offline diary for Windows x64 and Android. It uses a local encrypted database and one user-selected .bloom file as the shared diary. The original hosted app is separate. No ChatGPT login, Google developer credentials, server subscription or web host is required. Existing data stays where it was until you deliberately export and import it.

## Run it

Windows requires a current Microsoft Edge or Chrome. Extract the ZIP to a normal local folder, run Daybloom.exe and create a strong password. The Windows build instructions produce an unsigned executable. The launcher serves embedded assets on 127.0.0.1 port 47382 and opens a dedicated browser profile under %LOCALAPPDATA%\DaybloomPrivate. Keep the same browser installed. The static server has no API for diary data. Close the window to finish. If you relaunch too soon, give the server a few seconds to stop. If the browser crashes, allow up to four minutes, then reopen the EXE.

Android requires Android 8 or newer with a current Android System WebView supporting Web Crypto, crypto.randomUUID and HTML dialog. Open the APK in your file manager to install. It is a standalone, self-signed build outside the Play Store. Check the file and source before installing. Google Drive must be available in the system document picker for shared-file access. The app requests microphone permission for voice notes. It requests no INTERNET permission. The Android document provider handles transfers and may keep its own cache. The local copy lives in private WebView storage. Android screenshots are blocked to reduce accidental exposure.

## Use your own Google Drive

1. On the laptop, sign in to Google Drive for desktop with your Gmail. Create a private folder under My Drive. Create your diary on only one device.
2. In the app, choose Settings > Storage & recovery > Drive > Create Drive file. Select that private folder and a new filename ending in .bloom. Allow editing. File access may need to be granted again later. Wait for Drive to finish uploading.
3. On your phone, choose Open from Google Drive on the first screen. Enter the same password and select that exact file in Google Drive. Verify a test entry and a small photo in both directions before migrating personal memories. If a provider only supports reading, use Save encrypted copy and move the dated copy through Drive manually.
4. The open app checks the file at unlock, on return to the app and a few seconds after a save. Close dialogs so the automatic check can run. The app never runs a background backup job when closed. If offline, continue working on one device, then use Sync now when connected. Confirm the file timestamp and upload in Drive before editing on a different device. A successful file write cannot prove the cloud upload finished.
5. For relinking after permission errors, use Disconnect and then Relink same diary. A different diary needs Import. Never use Create Drive file on top of an existing diary. If Drive provides a cached copy or two devices write at once, it can create conflicts or replace an update before the app can detect it. The app refuses detected divergent file histories. Save encrypted copies of both, import one into the other as additional spaces, review, disconnect and create a fresh Drive file. On your second device keep its independent backup, recover from a downloaded copy of the combined file, and relink.

## Move from classic Daybloom

Use Settings > Download diary in classic Daybloom. The ZIP contains active memories, skips Trash, and is unencrypted. Import through Settings > Storage & recovery > Import > Old Daybloom ZIP. Imported spaces retain media, links and comments. Check the results and create independent encrypted backups before you consider removing any originals. Import does not remove the original ZIP, the original site or any hosted entries. New saves here are independent.

## Privacy and recovery

Use a long unique passphrase and keep it in a trusted password manager. There is no password reset. Diary data uses Web Crypto AES-256-GCM with random 96-bit nonces, a random 16-byte salt and PBKDF2-HMAC-SHA256 with 600,000 iterations. The authenticated manifest includes all text, media metadata, file references and layout data. Attachments are encrypted in 2 MiB blocks with a file ID and offset bound to each block. The file format records an 8-byte DBLOOM1 line, salt, 4-byte big-endian sealed manifest length, sealed manifest, then the sealed files in ID order. Each sealed block holds IV, ciphertext and tag. App code and file format have not had an independent security audit.

The file name, size and modification time are visible to the provider. Local app storage also holds file access information, random identifiers, viewport and space selection. Unlocked content is available to the device, keyboard, browser and anyone with access to the unlocked window. Use a trusted device with disk encryption. Protect unencrypted originals and any exported photos. Keep the Drive folder private. Disconnect stops app sync and retains existing files. Revoke OS or browser file permissions separately if necessary.

Every successful local edit saves encrypted state. Up to 10 earlier local manifests share the encrypted attachments they reference. History includes trash. These versions share a device and cannot protect against complete device loss. Older backups can contain removed entries. Save a dated .bloom copy on a second drive, periodically verify it opens and keep the password separately. Import adds spaces. Recovery from the locked screen replaces local data and local history, so only use it after saving any needed current data. A fresh installation can open a .bloom file from Drive directly. Clearing the browser profile or Android app data and uninstalling can remove the local copy.

Save open edits before leaving. The app attempts to lock after five idle minutes or one minute in the background. A pending file operation, suspended app or storage error may delay this. Use Settings > Lock diary for immediate locking. Unsaved drafts may be lost on lock. Each attachment can be up to 80 MiB. The app uses a single full file and reads media into memory when unlocking. The practical limit depends on device memory, storage, and the file provider. Large video libraries can be slow or exceed these limits. Keep small, tested backups. This release is for personal testing.

## Build from source

Use Node 22 or newer with npm and Go 1.24 or newer. Run npm ci and npm run build in the source directory. This type-checks the project and builds the static files in desktop/assets.

In desktop run go test -buildvcs=false ./... and go build -buildvcs=false -o server . to create a test server. Launch ./server -serve and, from the source root, run python3 tests/flows.py with Python Playwright and a Chromium browser. Set CHROMIUM to its absolute path if needed. The tests create sample data only. The Windows file picker is simulated with a browser filesystem handle and Android content providers are simulated. OLDZIP and FIXTURES are optional paths for a legacy test ZIP and a directory containing weekend.mp4 and waves.mp3. Use fictional test content.

Cross-compile from desktop with this shell command.

    GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -buildvcs=false -trimpath -ldflags="-s -w -H=windowsgui" -o Daybloom.exe .

For Android use Java 21, the Android SDK 35 platform, Linux Build Tools 35.0.0, Eclipse Compiler for Java 3.39.0, and Python 3. Set BT to the absolute Build Tools directory, PLATFORM to android.jar, ECJ to the compiler JAR, STORE to your own signing keystore path and KS_PASS to its passphrase. Use the same key and store password. Run bash android/build.sh from the source directory. The APK appears in android/build. The signing key used for the original prototype is excluded. An APK built with your own key cannot update an installation signed with another key. Export, verify and keep an encrypted backup before changing signing keys or installations.

Tests performed in this release used a local Linux build of the same embedded server, Chromium with laptop and phone layouts, sample media, simulated document providers, Go HTTP tests, a Windows cross-build check and Android APK signature verification. Physical devices and live Drive synchronization were not tested.
