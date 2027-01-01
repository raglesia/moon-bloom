# Private notifications

The restricted server calls bloom.notify_partner in the transaction that publishes a post, inserts a comment or reply, or adds or changes a reaction. The database calculates the other member. It stores a kind, references, sender, recipient, timestamp and read state. There are no notification bodies, draft previews, uploaded bytes, destinations or media grants. Bookmarking, pinning, editing and saving drafts are silent.

One row represents a given recipient, post, kind and optional comment. Changing a reaction refreshes its row. Repeating an identical reaction does nothing. Removing a reaction does not erase past activity. Deleted posts clear their references. Deleted comment bodies produce neutral fallback text. History uses timestamp and ID cursors. Only the recipient may update the seen flag. Clicking a reference marks it read and opens the authorized private page.

The Watch component polls the unread count and newest published ID every 45 seconds by default. TIMELINE_POLL_SECONDS is clamped to 30–60 seconds. A hidden document aborts pending polls. Returning refreshes immediately. Failures back off to five minutes. This avoids publishing the private schema to Realtime. New content waits behind a banner, leaving the editor, comments and playback alone. Existing edits can be refreshed by revisiting the page.

No browser push, background delivery or external messages are sent. Future notification kinds need a forward migration for their reference constraint, a safe display label and a membership-checked destination.

## Interactive website gifts

The forward migration adds gift release, opening, reaction and comment events. A restrictive release policy hides future events even from unread counts. See [hosting gates](gift-hosting.md).
