# Security Specification & Threat Model

## 1. Data Invariants

1. **Identity & PII Isolation**: `users/{userId}` stores organizer email PII and may only be read (`get`), created, updated, or deleted by the verified user whose `request.auth.uid == userId` and `request.auth.token.email_verified == true`. Blanket `list` queries on `/users` are strictly denied.
2. **Master Gate Ownership**: Every tournament in `/users/{userId}/tournaments/{tournamentId}` requires a verified existing parent `/users/{request.auth.uid}` document whose `uid == request.auth.uid`, requires `userId` to match either `request.auth.uid` or a verified `/discordLinks/{userId}` claim owned by `request.auth.uid`, and requires `ownerId == request.auth.uid`.
3. **Immutable Ownership & Timestamps**: `uid`, `ownerId`, `id`, and `createdAt` cannot be modified after creation. `createdAt` on create and `updatedAt` on create/update must equal `request.time`.
4. **Strict Key & Type Enforcement**: No shadow/ghost fields are allowed on create or update (`hasOnly` + `affectedKeys().hasOnly(...)`). All IDs match `^[a-zA-Z0-9_-]+$` and all strings/lists enforce explicit upper size bounds to prevent storage abuse.
5. **Query Security**: `list` on `/users/{userId}/tournaments` verifies `resource.data.ownerId == request.auth.uid` directly on `resource.data` without `get()`/`exists()` inside `allow list`.
6. **Public Live Scoreboard Shares (`/liveShares/{shareId}`)**: Contains zero PII and zero operator keys (only `operatorKeyEpoch` and `lastOperatorProofId` nonce). `get` is permitted for active live shares (`resource.data.isLive == true`), open registrations (`resource.data.registrationOpen == true`), or the owner. `list` requires authentication and filters `resource.data.ownerId == request.auth.uid`.
7. **Tiered Co-Admin Access (`/liveShares/{shareId}/operatorGrants/{grantKey}` & `operatorProofs/{proofId}`)**: `operatorGrants` may only be created, updated, deleted, or listed by the verified tournament owner. `operatorProofs` are strictly `allow read: if false;` write-only batch proofs. A Co-Admin may update `/liveShares/{shareId}` ONLY via an atomic batch proving an `active == true` grant matching `operatorKeyEpoch`, and ONLY on non-owner fields (`activeGroupId`, `groups`, `teams`, `matches`, `bracket`, `poster`, `posterOverrides`, `claimedSlots`, `lastOperatorProofId`, `updatedAt`), keeping `rules`, `operatorKeyEpoch`, `registrationOpen`, and `ownerId` immutable.
8. **Self-Registration & Isolated IGL Contacts (`/liveShares/{shareId}/registrations` & `/contacts`)**: Public registration records contain zero contact PII and require atomic slot claim verification (`getAfter` on `liveShares/{shareId}.claimedSlots`). Optional IGL Contact/Discord strings are stored separately in `/contacts/{registrationId}` where `create` requires a paired registration (`existsAfter`) and `get`/`list`/`delete` are strictly restricted to the verified tournament owner.
9. **Discord Bot Registrations Queue (`/registrations/{registrationId}`)**: Read-only (`get`, `list`) strictly for verified organizers with a valid `/users/{uid}` parent profile; all client-side `create`, `update`, and `delete` operations are denied (`if false;`) so only trusted server/bot Admin SDK writers can insert registrations.
10. **Multi-Organizer Discord Bot Sync (`/discordLinks/{discordId}` & `/users/{discordId}/tournaments/{tournamentId}/registrations`)**: Verified organizers claim their `discordId` once in `/discordLinks/{discordId}` (`ownerUid == request.auth.uid`). Reading `users/{discordId}/tournaments/{tournamentId}/registrations` requires either `request.auth.uid == discordId` or a verified matching `/discordLinks/{discordId}` link owned by `request.auth.uid`; client writes are denied (`if false;`).
11. **Tournament Bot Secrets & Verified Teams (`/users/{userId}/tournaments/{tournamentId}/privateConfig/discord` & `/teams/{teamId}` + legacy `/tournaments/{tournamentId}`)**: Parent tournament enforces `ownerId == request.auth.uid`. Private Discord bot tokens and channel settings at `privateConfig/discord` deny all `list` queries (`if false;`) and strictly restrict `get`, `create`, `update`, `delete` to the verified tournament owner. Verified teams allow `list` strictly filtered by `resource.data.ownerId == request.auth.uid && resource.data.tournamentId == tournamentId` and gate writes by Master Gate parent ownership.

## 2. The "Dirty Dozen+" Adversarial Payloads

| # | Attack Vector | Target Path | Expected Result |
|---|---------------|-------------|-----------------|
| 1 | Unauthenticated read/write | `/users/u1/tournaments/t1` | `PERMISSION_DENIED` |
| 2 | Unverified email (`email_verified: false`) | `/users/u1/tournaments/t1` | `PERMISSION_DENIED` |
| 3 | Cross-user read (PII leak) | `/users/victimUid` as `attackerUid` | `PERMISSION_DENIED` |
| 4 | Cross-user tournament write | `/users/victimUid/tournaments/t1` | `PERMISSION_DENIED` |
| 5 | Owner spoofing (`ownerId != request.auth.uid`) | `/users/attackerUid/tournaments/t1` | `PERMISSION_DENIED` |
| 6 | Ghost/shadow field (`isAdmin: true`) on create | `/users/u1/tournaments/t1` | `PERMISSION_DENIED` |
| 7 | Shadow field update (`extraField: 1`) | `/users/u1/tournaments/t1` | `PERMISSION_DENIED` |
| 8 | Invalid tournament ID (`../bad!id` or >128 chars) | `/users/u1/tournaments/bad!id` | `PERMISSION_DENIED` |
| 9 | Invalid `format` enum (`"invalid_mode"`) | `/users/u1/tournaments/t1` | `PERMISSION_DENIED` |
| 10 | Forged `createdAt` timestamp (not `request.time`) | `/users/u1/tournaments/t1` | `PERMISSION_DENIED` |
| 11 | Mutating immutable `ownerId` or `createdAt` on update | `/users/u1/tournaments/t1` | `PERMISSION_DENIED` |
| 12 | Unbounded list injection (`teams.size() > 64`) or oversized `name` (>100 chars) | `/users/u1/tournaments/t1` | `PERMISSION_DENIED` |
| 13 | Unauthenticated list or cross-owner hijack of `/liveShares/{shareId}` | `/liveShares/share-1` | `PERMISSION_DENIED` |
| 14 | Guest registration when `registrationOpen == false` or slot already claimed | `/liveShares/share-1/registrations/reg-1` | `PERMISSION_DENIED` |
| 15 | Public or non-owner read of private IGL contact document | `/liveShares/share-1/contacts/reg-1` | `PERMISSION_DENIED` |
| 16 | Co-Admin mutating scoring `rules`, `operatorKeyEpoch`, or deleting tournament | `/liveShares/share-1` | `PERMISSION_DENIED` |
| 17 | Revoked `operatorKey` or reading `operatorProofs` / listing `operatorGrants` | `/liveShares/share-1/operatorProofs/p1` | `PERMISSION_DENIED` |
| 18 | Unauthenticated list or client write to `/registrations/{registrationId}` | `/registrations/reg-1` | `PERMISSION_DENIED` |
| 19 | Hijacking another organizer's Discord Sync ID in `/discordLinks/{discordId}` | `/discordLinks/victimDiscordId` | `PERMISSION_DENIED` |
| 20 | Reading another organizer's Discord bot registrations or client writing to nested `/registrations` | `/users/victimDiscordId/tournaments/t1/registrations` | `PERMISSION_DENIED` |
| 21 | Non-owner read/write or `list` on scoped private Discord bot token config | `/users/victimDiscordId/tournaments/victim-t1/privateConfig/discord` | `PERMISSION_DENIED` |
| 22 | Cross-owner write or unbounded `players` injection on scoped verified Discord teams | `/users/victimDiscordId/tournaments/victim-t1/teams/team-1` | `PERMISSION_DENIED` |
