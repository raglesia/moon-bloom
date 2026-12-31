# Our Memories

Open /memories for month groups. Choose Select to assign existing memories to several albums in successive operations. Album owners can manage membership. Uploaders can remove their own contributions. The gallery retains the latest four loaded pages of 24 items. Download copies requests up to five files and the browser may ask for multiple-download permission. The original download can include coordinates and device information.

## Access and lifecycle

The API checks origin for writes, verifies the session with Supabase, then locks and checks membership inside each scoped transaction. All media tables live in bloom. Browser roles have neither schema privileges nor RLS policies. A server-only SQL connection executes parameterized queries. Relationship advisory locks serialize reservations across both members. Each asset is its upload UUID. A reservation includes declared bytes, an extra video copy if applicable and 1 MB of derivative allowance. Final publication charges exact variant lengths, rejecting excess. Trash counts until storage deletion completes. The quota covers application assets and reservations. Temporary processing copies, late quarantine writes and provider operations can incur additional usage.

The server signs a single [R2 PUT](https://developers.cloudflare.com/r2/objects/upload-objects/) for 15 minutes, bound to a UUID quarantine key, content length and content type. The default 500 MB video limit fits one request. Retries restart the upload. No multipart sessions are created. Pending and processing leases last 30 minutes each. Only the uploader can claim a pending row. A retry of a published upload returns its ID. Approved objects use separate prefixes. The bucket quarantine lifecycle is mandatory even after immediate deletion.

Protected GET rechecks membership and active status on each request, including ranges. No signed GETs are issued. Existing streams can finish and downloaded copies cannot be recalled. Do not cache responses, log query strings or enable image optimization for private paths. Avatar reads are thumbnail-only. Gift covers require visible gift context through the existing shelf and the current link. Shared photos remain independently accessible. Customize a gift after saving a draft, before scheduling. Removing a shared photo falls back to illustrated art. Replaced portraits expire immediately. Unlinked custom uploads expire after a day. Soft-deleted memories become unrestorable after 30 days. Cleanup retries object deletion before removing metadata.

## Preview

Run npm run preview and select Explore fictional preview. A per-login cookie partitions embedded PostgreSQL records. Object bytes live in the local Node process under unique keys. Restart the server to discard all temporary data. Use synthetic files only. The sample contact sheet and silent clip are fictional. Preview simulates storage, with no browser-to-provider signing or persistent uploads.
