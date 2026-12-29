# Account setup and privacy

## Install on macOS

1. Check **About This Mac**. Choose arm64 for an Apple chip or x64 for an Intel processor.
2. Download the matching ZIP and SHA256SUMS.txt from the [private release](https://github.com/KimJaehee0725/mello-mail/releases/tag/v2.3.0). In the download directory, run `shasum -a 256 Mello-arm64.zip` or `shasum -a 256 Mello-x64.zip` and compare the matching line.
3. Quit any older Mello instance. Extract the ZIP, move Mello.app to Applications, and open it. These personal builds have an ad hoc signature. They have no Developer ID signature or Apple notarization. If macOS flags an unidentified developer, follow [Apple's guidance](https://support.apple.com/en-us/102445) only after verifying the download. Stop if macOS reports malware or damage.

## Gmail with IMAP and SMTP

1. Open your [Google Account](https://myaccount.google.com/security) and turn on 2-Step Verification. Open [App passwords](https://myaccount.google.com/apppasswords), choose **Mello** as the app name, and generate a password. Never share the password in chat, logs, or screenshots.
2. In Mello, choose the IMAP tab and enter your full Gmail address and the 16-character app password. Spaces between groups are fine. Mello verifies both IMAP and SMTP before saving the account. It sends no test email.
3. For the second inbox, open Settings and repeat the process with that account's own app password. Re-entering the same account replaces its saved credentials. OAuth remains available in the other tab.

Mello uses TLS with certificate verification for imap.gmail.com on port 993 and smtp.gmail.com on port 465. No Google Cloud project or JSON is required for this option. Gmail's All Mail folder must be visible to IMAP. Mello retrieves up to 40 messages per folder per batch and up to 100 per thread. It fetches up to 512 KiB of the encoded text part per message and downloads attachments on request.

A managed account, Advanced Protection, or security-key-only 2-Step Verification may prevent app passwords. Check [Google's app password guidance](https://support.google.com/accounts/answer/185833). If the option is unavailable, use OAuth if allowed by your organization. Changing your Google password revokes app passwords. Generate a new one and reconnect in Settings. To remove access, disconnect the account in Mello and revoke its app password in Google.

## Google sign-in

A configured Mac build opens Google's account chooser in your default browser. Approve access to the first Gmail account. Open Settings and choose the option to add another Google account for the second inbox. Both accounts can share an app registration if the project and both organizations allow it. Each account keeps its own tokens and registration for reauthorization.

Choose the Google OAuth tab if you prefer browser authorization. Register the desktop client once on your own Mac. You do not need a new build or a separate JSON file for each account.

1. Create or select a [Google Cloud project](https://console.cloud.google.com/) and enable the [Gmail API](https://console.cloud.google.com/apis/library/gmail.googleapis.com).
2. In [Google Auth Platform](https://console.cloud.google.com/auth/overview), configure branding and the audience. For personal Gmail accounts, use an external audience and add both addresses as test users. Managed accounts may require administrator approval.
3. Add the scope `https://www.googleapis.com/auth/gmail.modify` for reading, sending, labeling, archiving, and changing read status.
4. Create a **Desktop app** OAuth client and download its JSON file outside the repository. Use the JSON selection button on the first screen to import the file. The app validates the desktop credentials and stores them encrypted on this Mac. You can also enter a desktop OAuth client ID and client secret directly in the app. An API key alone cannot authorize Gmail access. For source builds, use the [developer guide](development.md#google-configuration).
5. Complete sign-in for each account. External apps in testing may require reauthorization after seven days.

### Add a second Google account

Open Settings and select Google OAuth. If both accounts can use the same project, click the add account button and select the other address in the browser. If the second organization uses a separate desktop client, select its JSON or enter its client ID and secret first. This changes the registration used for the next sign-in. It leaves the first account and its drafts intact. Use the button beside a connected address to reauthorize it with its original registration.

Closing a browser tab sends no notification back to Mello. While waiting, reopen the sign-in page from Settings or cancel and start over. Dismissing Settings also cancels the pending Gmail login. Google Workspace administrators can still restrict third-party access.

## Mail and attachments

The app initially syncs up to 40 messages per account per folder. Typing in the search box filters the loaded list. Press Return to search all of Gmail in the selected accounts, up to the 40 newest matches per account. Spam and Trash are excluded unless you search from the Spam folder, and Gmail operators such as `has:attachment` work. Opening a thread retrieves older messages separately and excludes spam, trash, and drafts. The same thread may appear in several rows. Toolbar actions apply to the selected row. Each card has its own reply target.

The message header shows the names and addresses supplied in To and Cc. Click the recipient lines to expand a long list. Use the Reply all icon to draft a reply to the sender or Reply-To address and the original To and Cc recipients. Mello omits connected accounts and duplicate addresses. It uses the message headers for recipients and leaves the draft open for review. Older cached messages can display updated headers and body text once their conversation loads from Gmail.

Enter multiple recipients separated by commas. Use an email address, an exact contact name or a display name in the form `Name <address@example.org>`. Use quotes around a display name containing a comma. Open **Cc and Bcc** in the composer to add either kind of copy. The send confirmation lists all addresses, and local drafts store all three fields.

Attach files with the paperclip or by dropping them on the composer, up to 25 MB in total. Drafts remember where a file is, not its contents, so keep the file in place until you send. The send confirmation lists attachments and points out a message that mentions one but has none.

Use the Forward icon to send a message on with its layout, embedded images and files. **Include original** in a reply adds the received text below yours, and Mello remembers the choice. Command-Return sends. The **메일** menu lists the shortcuts, which follow Apple Mail.

In Settings, select a default attachment folder. The attachment save dialog starts there and lets you choose the final filename and location. Reset the setting to use the Mac's Downloads folder.

The reader preserves headings, lists, tables, emphasis, code blocks and web links in supported HTML messages. Scroll a wide table horizontally and expand quoted text when needed. Use **Text view** for a simpler layout and the reader toolbar to set a saved text size. Plain-text web links also open in your browser.

The reader uses its own styles, compacts excess blank lines, and can show meaningful image descriptions supplied by the sender. It hides decorative image filenames and the grid lines of signature layout tables. Interactive email forms are excluded.

External images load automatically over HTTPS, including those with an `http` address. Loading an image tells the sender's server when and from which IP address the message was opened. Mello removes cookies and the referrer from these requests and skips images declared at one or two pixels. Trackers disguised as ordinary images still load. Turn off **Show external images automatically** in Settings to block all of them and load images one message at a time. Images embedded in the message come from Gmail and always display.

Click an image to enlarge it over the whole window. A linked image keeps its link, so use the magnifier button that appears over it. Pinch, Command-scroll or the + and - keys zoom, 0 fits the window, 1 shows the actual size, dragging moves the picture, and Escape closes it. Image attachments have the same magnifier button. Right-click an image to copy or save it.

Older cached messages may need an online conversation reload or inbox sync to show formatted content. Oversized HTML bodies use text view.

Open the search filters beside the search box to enter a sender name or email address and an optional start or end date. Both dates are inclusive in your Mac's local time. The filters apply to messages loaded in the current folder, and to Gmail when you press Return in the search box or choose **Search all of Gmail** below the list. Use **Load older mail** at the bottom of a folder to include more.

Use **Select** above the mail list to mark one or more messages. **Select all** marks the currently displayed results. Confirm the Trash action to move the selected messages to each account's Gmail Trash. The same bar archives messages or switches their read status. The message toolbar also offers these actions for a single message. Archiving can be undone from the notice that follows. To restore a message, use Gmail's Trash folder.

The **Spam** folder shows what Gmail filtered in both accounts. Mello does not load external images there until you ask, does not send notifications for spam and does not classify it. **Not spam** moves a message to the inbox and can be undone. For IMAP, the Gmail Trash folder must be visible and the server must support IMAP MOVE.

## ChatGPT and data sharing

In **Settings → ChatGPT subscription**, Mello loads picker-visible text models and their supported reasoning efforts from the Codex session connected to your ChatGPT account. Reopen Settings or choose **Refresh model list** after switching accounts. Codex can use its own cached or built-in catalog. Model access and usage limits are checked when you run a request.

Choose a default model and effort for contact requests, reply drafts and automatic labels. Reply drafts and automatic labels can each override both settings. When a task follows the default model, it inherits the default effort unless you choose a task-specific effort. Selecting a separate model starts with that model's default effort.

Sign in through Settings. The packaged app includes Codex CLI 0.179.0 and uses its own ChatGPT login. A plan with Codex access is required. Plan limits and workspace policies apply. No API key is required.

| Action | Data sent to OpenAI | Result |
| --- | --- | --- |
| Open an empty reply after connecting ChatGPT | Sender name, subject, and up to 8,000 body characters | An editable draft. Sending requires confirmation. |
| Enable automatic labeling | Subject and first 600 body characters per message, in batches of up to 12 | A label under Mello in the original Gmail account. |
| Parse a contact request | Your request and any matching local contact | A proposed contact you can review before saving. |

Automatic labeling starts off. Enabling it also processes recently loaded inbox messages without a Mello label. Classification runs separately from mail checks, so slow AI responses do not delay new mail. The five categories cover work, personal mail, events, newsletters, and payments. Attachments are excluded from AI requests.

For contacts, try “Save Alex Kim at alex@example.com in Design and add a note that Alex edits the newsletter.” You can also use macOS dictation. Recent senders come from loaded mail. Saved contacts are shared across both accounts and stay separate from Google Contacts.

## Local storage and removal

The Mac app encrypts Gmail app passwords, OAuth authorization data, contacts, and drafts with Electron safeStorage. Reply drafts include a copy of the original message. Codex manages its own authentication in a dedicated CODEX_HOME directory.

Removing an account deletes its local drafts and retains saved contacts. To revoke Google access, visit [Google account connections](https://myaccount.google.com/connections). Sign out of ChatGPT separately in Mello.

## Default sender and signatures

Open Settings and find the account and signature section. Select the radio button beside your preferred address. New messages use that address even when you are viewing the other inbox. Replies use the address that received the message.

Use the button beside each address to create or edit a formatted signature. Select text and use the link icon to set a web address, or enter a label and URL to insert a link at the cursor. Automatic insertion is enabled by default, with independent controls for new mail and replies. Switching the sender of a new message also switches the automatic signature. In the composer, use the signature button to insert or edit a signature, or the × beside it to remove it from this message only.

Drafts retain their own copy of the signature. Changes in Settings apply to future messages. Mello includes the signature in both the plain text and HTML versions when sending. Disconnecting an account removes its saved signature and drafts. If it was the default, the remaining account becomes the default.

## Startup and background checks

When the window opens, Mello shows stored inbox messages while it refreshes. Every other folder also opens with its stored mail first. A refresh downloads the bodies of new messages only and asks Gmail for the current labels and read state of the rest.

Use **Load older mail** at the bottom of a folder to go further back. It reads local copies first, then Gmail, up to 40 messages per account at a time. No automatic bulk download runs in the background.

Local storage is enabled by default and covers every message you have loaded, including sent mail, conversations and search results. Each message is encrypted using Electron safeStorage. File names include the delivery timestamp, a hash of the message identifier and short folder flags. Attachments are downloaded separately on request. Mello keeps the newest 2,000 messages per account and removes the oldest beyond that. Turning storage off clears these copies. Removing an account clears its copies. Gmail messages and saved drafts are not affected.

## Delayed and scheduled sending

Mello waits three minutes after you press Send. Until then, choose **Cancel sending** in the notice or open the Outbox to edit the message or send it at once. Settings offers 1, 3, 5 or 10 minutes, or immediate sending. The clock icon in the composer schedules a message for a later time.

Your Mac sends these messages, so Mello must be running at that time. Closing the window is fine. If Mello was closed or the Mac was asleep, overdue messages go out when it is running again. Quitting with a delayed message asks whether to send it first. A failed message stays in the Outbox with the reason and is not retried automatically. If Mello stops during delivery, check Sent before sending that message again.

While the window is open, Mello checks the inbox every three minutes, when you return to Mello, and when the Mac wakes. The inbox shows the time of the last successful check, or the reason a check failed. Mello also shows the unread count of loaded mail in the Dock. If another app is in front, new unread mail triggers a silent notification with a count only. Settings can turn it off.

Closing the last window on macOS releases the renderer and takes a baseline for each connected account. Mello checks inbox IDs over OAuth or UID status over IMAP every five minutes by default. Settings offers 5, 15 or 30 minutes, or off. Network errors increase the delay up to an hour. These checks do not fetch bodies or run AI. New arrivals trigger a silent, generic notification and a Dock dot. Allow notifications in macOS System Settings. macOS can refuse notifications from these builds because they have no Developer ID. Mello then delivers them through AppleScript, which macOS lists under Script Editor, and clicking one opens Script Editor instead of Mello. **Test notifications** in Settings shows which path your Mac uses. Reopen from the Dock or click a notification. Command-Q stops checks. macOS sleep can delay checks.
