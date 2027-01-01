# Database setup

1. Use a new private Supabase project. In Authentication settings disable **Allow new users to sign up**, anonymous sign-ins and unused providers. Keep email/password enabled. Verify public registration fails. See [Auth configuration](https://supabase.com/docs/guides/auth/general-configuration).
2. Set Site URL to APP_URL and allow the exact APP_URL/reset URL. The default recovery email uses same-browser PKCE. With custom SMTP an optional alternative template is `<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}">Reset password</a>`. See [email templates](https://supabase.com/docs/guides/auth/auth-email-templates). Do not enable email link tracking.
3. Run [the migration](../supabase/migrations/202612290001_home.sql) once as project owner in SQL Editor. Alternatively apply versioned migrations through your linked Supabase CLI workflow. Keep chapter_private outside exposed API schemas.
4. In Authentication > Users use the administrator **Create new user** command twice. Verify email ownership privately before confirming each user. Use separate randomly generated temporary passwords from a password manager. Never put them in SQL, source control or chat. Give each person a recovery link through their own verified inbox.
5. In a private copy of [provision.sql](../supabase/provision.sql) replace every FIRST_UUID and SECOND_UUID with the respective Auth user IDs. Replace Alex and Sam with display names, escaping SQL quotes. Review IDs and run the entire transaction once as owner. Do not commit the filled script. Verify exactly two rows in relationship_members and two in user_preferences.
6. Default start is 2026-11-18 in Asia/Manila. To change it, update relationship_start_date and timezone on the single relationships row as owner. Use a valid IANA name supported by Intl. Review before committing.

The constant unique index permits one home. A required slot is either 1 or 2. A unique constraint on (relationship_id, slot) serializes conflicting inserts. Primary and unique keys also prevent duplicate residents. No count-then-insert race exists. Notes reference both memberships and block accidental removal of their authors or recipients. Plan retention and backup before any administrator changes membership.

Authenticated clients see their own membership, both profiles, their own preferences and notes involving them. Only the author can edit content or delete a note. Column grants prevent rewriting ownership, IDs or timestamps. The shared-profile helper uses a fixed search path and controlled execution rights. Keep table ownership with the trusted migration administrator.

## Gift Studio

Use a disposable staging project with synthetic users first. If Phase 1 is already installed, leave its migration and provision.sql untouched. On a fresh database complete Phase 1 above.

1. As project owner run [202612300001_gift_studio.sql](../supabase/migrations/202612300001_gift_studio.sql) once in SQL Editor. This adds gifts, gift_openings, gift_reactions and gift_comments with RLS. The private schema holds the owner-managed hostname list. No existing rows need backfilling.
2. Review each destination and its ownership. Example SQL using a fictional host follows. Substitute the actual lowercase host without protocol, port, wildcard or path.

```sql
insert into chapter_private.gift_hosts(host)
values ('example-gift.vercel.app')
on conflict do nothing;
```

3. Set GIFT_ALLOWED_HOSTS=example-gift.vercel.app in the server environment, using the same exact names separated by commas. Restart Next.js. Removing a host from the server setting blocks subsequent launches. Remove its corresponding private database row to block new RPC writes too.
4. Verify one account can save a draft and the other sees no row. Check wrapped and hidden schedules from both accounts. Check that a third identity sees no gifts. Test two independent recipient sessions unwrapping together and verify a single immutable opening. Test a denied host before any real gifts.

Clients have SELECT under RLS only. The gift_shelf() security-definer function authorizes each row and builds a four-field teaser only for wrapped deliveries. The gift_write(op,target,payload) function derives both users, locks the gift, checks ownership and delivery, and applies one operation. Both functions pin the search path. Opening rows use the gift ID as primary key. The recipient is fixed by the parent gift. The reaction key is (gift_id,user_id). Comment writes match both gift and actor. Author deletion cascades to that gift’s responses. Once delivered, editing cannot return the gift to draft or reschedule it.

Vitest uses embedded PGlite with simulated auth.uid(). The test issues simultaneous open promises on one serialized database connection. This checks idempotence but does not replace a multi-connection staging test.

## Moon & Bloom branding

Apply [202612310001_moon_bloom.sql](../supabase/migrations/202612310001_moon_bloom.sql) after the earlier migrations. It updates the default and renames only relationships that still use the original name. Custom names remain unchanged.

## Private media

Apply [202701010001_memories.sql](../supabase/migrations/202701010001_memories.sql) once after the rename. The migration creates the bloom schema, ten RLS tables, a narrow membership function and the NOLOGIN group bloom_backend. Keep bloom outside exposed schemas. The migration owner needs role creation privileges. Use an isolated server login with INHERIT and only bloom_backend membership. Set a random password through a secure administrative interface. Store the URL as MEDIA_DATABASE_URL only on the server. Do not grant the group to any API role or use the database owner at runtime.

The group can read and write all media for this two-person installation. The application enforces per-member permissions. Composite foreign keys constrain owners and album joins. The membership function locks the verified membership during each transaction. The optional public.gifts foreign key cascades deletion of the association only. Verify grants as the restricted login in staging. Preview omits public.gifts and uses the fictional shelf.

## Phase 4

Apply [202701020001_timeline.sql](../supabase/migrations/202701020001_timeline.sql) once after Memories. Require PostgreSQL 15+ and a reviewed backup. Run the migration as the migration owner. Keep bloom private and the application login restricted to bloom_backend. Verify all six new tables have RLS. Test both partners and an unrelated user with separate sessions. Check that transaction-local bloom.actor and bloom.home clear after commit and rollback. See [the model](timeline.md).

## Interactive website gifts

Review 202701030001_gift_websites.sql after Timeline. Private website metadata and single-use exchanges are denied to client roles. No production migration has been applied for this feature. See [hosting gates](gift-hosting.md).
