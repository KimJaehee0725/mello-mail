# Account setup and privacy

## Install on macOS

1. Check **About This Mac**. Choose arm64 for an Apple chip or x64 for an Intel processor.
2. Download the matching ZIP and SHA256SUMS.txt from the [private release](https://github.com/KimJaehee0725/mello-mail/releases/tag/v1.0.0). In the download directory, run `shasum -a 256 Mello-arm64.zip` or `shasum -a 256 Mello-x64.zip` and compare the matching line.
3. Quit any older Mello instance. Extract the ZIP, move Mello.app to Applications, and open it. These personal builds have an ad hoc signature. They have no Developer ID signature or Apple notarization. If macOS flags an unidentified developer, follow [Apple's guidance](https://support.apple.com/en-us/102445) only after verifying the download. Stop if macOS reports malware or damage.

## Google sign-in

A configured Mac build opens Google's account chooser in your default browser. Approve access to the first Gmail account. Open Settings and choose the option to add another Google account for the second inbox. Both accounts use the same app registration and separate tokens.

Mello 1.0 opens account setup on a fresh Mac. Register the desktop client once on your own Mac. You do not need a new build or a separate JSON file for each account.

1. Create or select a [Google Cloud project](https://console.cloud.google.com/) and enable the [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com).
2. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), configure branding and the audience. For personal Gmail accounts, use an external audience and add both addresses as test users. Managed accounts may require administrator approval.
3. Add the scope `https://www.googleapis.com/auth/gmail.modify` for reading, sending, labeling, archiving, and changing read status.
4. Create a **Desktop app** OAuth client and download its JSON file outside the repository. Use the JSON selection button on the first screen to import the file. The app validates the desktop credentials and stores them encrypted on this Mac. You can replace the file before connecting an account. For source builds, use the [developer guide](development.md#google-configuration).
5. Complete sign-in for each account. External apps in testing may require reauthorization after seven days.

The app loads up to 40 messages per account per folder. Search covers the loaded list. Opening a thread retrieves older messages separately and excludes spam, trash, and drafts. The same thread may appear in several rows. Toolbar actions apply to the selected row. Each card has its own reply target.

Received attachments can be downloaded. Mello displays plain text without remote images. Mello 1.0 supports one recipient per message and local drafts. Outgoing attachments and Gmail draft synchronization are unavailable.

## ChatGPT and data sharing

Sign in through Settings. The packaged app includes Codex CLI 0.179.0 and uses its own ChatGPT login. A plan with Codex access is required. Plan limits and workspace policies apply. No API key is required.

| Action | Data sent to OpenAI | Result |
| --- | --- | --- |
| Open an empty reply after connecting ChatGPT | Sender name, subject, and up to 8,000 body characters | An editable draft. Sending requires confirmation. |
| Enable automatic labeling | Subject and first 600 body characters per message, in batches of up to 12 | A label under Mello in the original Gmail account. |
| Parse a contact request | Your request and any matching local contact | A proposed contact you can review before saving. |

Automatic labeling starts off. Enabling it also processes recently loaded inbox messages without a Mello label. Mello checks for new mail about every three minutes while running. The five categories cover work, personal mail, events, newsletters, and payments. Attachments are excluded from AI requests.

For contacts, try “Save Alex Kim at alex@example.com in Design and add a note that Alex edits the newsletter.” You can also use macOS dictation. Recent senders come from loaded mail. Saved contacts are shared across both accounts and stay separate from Google Contacts.

## Local storage and removal

The Mac app encrypts Gmail authorization data, contacts, and drafts with Electron safeStorage. Reply drafts include a copy of the original message. Codex manages its own authentication in a dedicated CODEX_HOME directory.

Removing an account deletes its local drafts and retains saved contacts. To revoke Google access, visit [Google account connections](https://myaccount.google.com/connections). Sign out of ChatGPT separately in Mello.
