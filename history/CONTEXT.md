# Mello project context

Last updated 2026-12-25

## Goal

Read and compare Gmail conversations across two accounts on macOS. The product uses a Korean interface. Repository documentation and new commit messages use English.

## Architecture

Electron runs Gmail and Codex integrations under `src/main`. React renders mail and horizontal threads under `src/renderer`. The browser demo uses fictional content and runs without the Electron bridge.

## Distribution

The private GitHub repository stores source code. GitHub Releases hosts the Mac archives, standalone HTML demo, and SHA-256 checksums. See [development](../docs/development.md) for build commands.

## Open work

Mello 1.9.0 is the last review build before 2.0. GitHub Releases still holds 1.8.1. Versions 1.8.2 and later exist only as local archives under `out/`. The owner needs to confirm image loading, attachments and Gmail-wide search with real accounts on macOS. Then evaluate Developer ID signing and notarization before wider distribution.
