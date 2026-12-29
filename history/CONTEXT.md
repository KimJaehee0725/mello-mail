# Mello project context

Last updated 2026-12-25

## Goal

Read and compare Gmail conversations across two accounts on macOS. The product uses a Korean interface. Repository documentation and new commit messages use English.

## Architecture

Electron runs Gmail and Codex integrations under `src/main`. React renders mail and horizontal threads under `src/renderer`. The browser demo uses fictional content and runs without the Electron bridge.

## Distribution

The private GitHub repository stores source code. GitHub Releases hosts the Mac archives, standalone HTML demo, and SHA-256 checksums. See [development](../docs/development.md) for build commands.

## Open work

Mello 2.3.0 is the current GitHub Release. Mello 2.2.0 added complete attachments, local storage for every folder, delayed and scheduled sending, an image viewer, and mail checks that run independently of AI classification. On the macOS build server, notifications from the ad hoc signed app failed with "Notifications are not allowed for this application", so the Dock bounces and Mello falls back to an AppleScript notification. The 2.3.0 run reported the same kind of notification as shown, so the refusal is not consistent and the fallback has not run on macOS yet. Mello 2.3.0 adds that fallback and a Spam folder. Evaluate Developer ID signing and notarization to restore them and before wider distribution.
