# Wangdynasty Online Management System — Security Specification

## 1. Data Invariants
1. **Verified Authentication Gate**: Every Firestore read and write requires `request.auth != null && request.auth.token.email_verified == true`.
2. **Workspace Scoping**: All operational documents carry `workspaceId == 'wangdynasty'` so list queries evaluate `resource.data.workspaceId == 'wangdynasty'` without blanket collection reads.
3. **Actor & Temporal Integrity**: Every created document records `actorUid == request.auth.uid` and server timestamp `request.time`. Updates enforce `updatedAt == request.time` and preserve immutable creation timestamps.
4. **Strict Schema Keys & Sizes**: All entities enforce `keys().hasAll(...)` and `keys().hasOnly(...)` with explicit `.size()` bounds on every string and array field.
5. **Order Terminal State Locking**: Once a `ShopOrder` reaches `status == 'paid'`, non-admin clients cannot mutate or revert the bill.

## 2. Adversarial "Dirty Dozen" Payloads
1. Unauthenticated write to `/shop_orders/order1` -> **DENIED** (`request.auth == null`).
2. Unverified email account writing to `/members/mem1` -> **DENIED** (`email_verified == false`).
3. Oversized path ID (>128 chars or invalid chars `/shop_orders/bad$id`) -> **DENIED** (`isValidId` fails).
4. Shadow/ghost field injection (`{ ..., isAdmin: true }`) in `shop_orders` -> **DENIED** (`hasOnly` fails).
5. Client-forged `actorUid` (`actorUid: 'other-uid'`) on `create` -> **DENIED** (`actorUid == request.auth.uid` fails).
6. Client-forged timestamp (`createdAt: '2020-01-01'`) on `create` -> **DENIED** (`createdAt == request.time` fails).
7. Mutating `paid` order back to `kitchen` as non-admin -> **DENIED** (terminal state lock).
8. Unbounded array injection (`items` size > 200) -> **DENIED** (`items.size() <= 200` fails).
9. Oversized `receiptDataUrl` (>400KB) in `stock_logs` -> **DENIED** (`receiptDataUrl.size() <= 400000` fails).
10. Invalid `member.tier` enum (`'PLATINUM'`) -> **DENIED** (enum check fails).
11. Blanket `list` without `workspaceId == 'wangdynasty'` match -> **DENIED** (`allow list` checks `resource.data.workspaceId == 'wangdynasty'`).
12. Deleting a `stock_logs` record directly when `pendingDelete == false` as non-admin -> **DENIED**.
