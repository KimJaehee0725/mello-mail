# Mello project context

Last updated 2026-12-21

## Goal

Read and compare Gmail conversations across two accounts on macOS. The product uses a Korean interface. Repository documentation and new commit messages use English.

## Architecture

Electron runs Gmail and Codex integrations under `src/main`. React renders mail and horizontal threads under `src/renderer`. The browser demo uses fictional content and runs without the Electron bridge.

## Distribution

The private GitHub repository stores source code. GitHub Releases hosts the Mac archives, standalone HTML demo, and SHA-256 checksums. See [development](../docs/development.md) for build commands.

## Open work

Mello 1.1 supports Gmail IMAP and SMTP with app passwords by default. Google desktop registration is optional for OAuth. Verify real account sign-in and ChatGPT with the owner, and evaluate Developer ID signing and notarization before wider distribution.
