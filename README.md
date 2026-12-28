# Mello

A macOS mail client for two Gmail accounts. Read a conversation from left to right, compare messages side by side, and reply to the message you choose.

**[Download Mello 2.2.0 for Mac](https://github.com/KimJaehee0725/mello-mail/releases/tag/v2.2.0)** · [Setup and privacy](docs/setup.md) · [Development](docs/development.md)

![Five messages on a horizontal timeline with three open side by side](docs/images/conversation.png)

## Download for Mac

| Mac hardware | Download |
| --- | --- |
| Apple silicon (M series) | [Mello-arm64.zip](https://github.com/KimJaehee0725/mello-mail/releases/download/v2.2.0/Mello-arm64.zip) |
| Intel | [Mello-x64.zip](https://github.com/KimJaehee0725/mello-mail/releases/download/v2.2.0/Mello-x64.zip) |

Sign in to GitHub with access to this private repository. Unzip the matching archive and move Mello.app to Applications. The bundles specify macOS 13 or later. These personal builds use ad hoc signatures. Apple has not notarized them, so macOS may block the first launch. See [installation and verification](docs/setup.md#install-on-macos).

**Connect Gmail without Google Cloud registration.** Turn on 2-Step Verification and create a [Google app password](https://myaccount.google.com/apppasswords) for each account. Enter the address and the 16-character app password in Mello on your Mac. Never enter your normal Google password. See [IMAP setup](docs/setup.md#gmail-with-imap-and-smtp) for account restrictions and the alternative OAuth flow. The Mac interface is in Korean.

## What you can do

- Open every folder from encrypted local copies, download only new mail, and get quiet notifications with the window closed.
- Take back a message within three minutes of sending, or schedule it for later.
- Choose a default sender for new mail and save a formatted signature for each account. Replies use the receiving account.
- View both inboxes together or filter by account, unread status, attachments, or label.
- Filter loaded messages by sender and date, and move selected messages from either account to Gmail Trash.
- Enlarge pictures in a message or attachment, and zoom with a trackpad pinch.
- Compare up to three messages at once, fold quoted text, and read HTML messages with their images or as plain text at an adjustable size.
- Search all of Gmail, including mail that was never loaded.
- Address new messages and replies to multiple recipients with Cc and Bcc. Format messages, attach files, forward mail, and save drafts locally. Replies quote the original, and its attachments follow when someone new is added.
- Choose models and reasoning efforts from the signed-in Codex catalog, and set the starting folder for the attachment save dialog.
- Keep a shared local address book and review suggested contacts before saving.
- Connect ChatGPT through Codex for reply drafts and optional Gmail labeling. [See what leaves your Mac](docs/setup.md#chatgpt-and-data-sharing).

![Unified inbox with account filters and an open conversation](docs/images/inbox.png)

## Try it in a browser

Download [Mello.html](https://github.com/KimJaehee0725/mello-mail/releases/download/v2.2.0/Mello.html) and open it locally. Select the first message, then click the expand icon beside its subject. Swipe horizontally or use the arrow keys to move between messages. Select a sender above the cards to jump to a specific reply.

The preview uses sample messages and a Korean interface. It simulates sending mail. Use fictional contact details because your browser may retain drafts and contacts.

## Run from source

With Node.js 22.12 or newer installed, run the following from the repository root.

```sh
npm ci
npm start
```

Use `npm run build` for the standalone HTML demo. See the [developer guide](docs/development.md) for the repository layout, tests, and macOS packaging.
