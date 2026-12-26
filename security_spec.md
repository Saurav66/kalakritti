# KalaKritti Crafts — Security Specification & Threat Model

## 1. Data Invariants
1. **Public Catalog Integrity**: Anyone can browse `/products`, while only a verified studio admin (`sauravkumar3897@gmail.com` with `email_verified == true`, or a doc in `/admins/{uid}`) can create, update, or delete products.
2. **PII Isolation**: `/users/{userId}` and `/orders/{orderId}` contain personal data (email, phone, shipping address). Read (`get`/`list`) access is restricted strictly to `resource.data.customerId == request.auth.uid` (or `userId == request.auth.uid`) or `isAdmin()`. Blanket signed-in reads are forbidden.
3. **Order Ownership & State Integrity**: Customers can create orders ONLY for their own `request.auth.uid`, with initial status `'Order Placed'`, non-negative bounded totals, and `createdAt == request.time` / `updatedAt == request.time`. Customers cannot skip statuses (`Sketching` → `Delivered`), fake `paymentRef`, modify `totalAmount` after creation, or update terminal orders (`Delivered`/`Cancelled`).
4. **Master Gate on Subcollections**: `/orders/{orderId}/items`, `/orders/{orderId}/updates`, and `/conversations/{conversationId}/messages` call `get()` on their parent document to verify the caller is either the parent's `customerId` or `isAdmin()`.
5. **Sender Spoofing Prevention**: In `/conversations/{cid}/messages`, `senderId` must equal `request.auth.uid`. Non-admins must use `senderRole == 'customer'`; admins use `senderRole == 'studio'`.
6. **Path & Size Hardening**: Every document ID path variable on `get`/`create`/`update`/`delete` is validated with `isValidId()`, and every string/list enforces strict `.size()` caps matching `firebase-blueprint.json`.

## 2. The "Dirty Dozen" Attack Payloads (All Must Fail)
1. **Shadow field on user profile create**: `{ uid, displayName, email, createdAt, updatedAt, isAdmin: true }` → rejected by `hasOnly()`.
2. **Unverified admin email spoof**: Auth token has `email: "sauravkumar3897@gmail.com"`, `email_verified: false` writing `/products/p1` → rejected by `email_verified == true`.
3. **Cross-user order read**: Customer A calling `get('/orders/orderOfCustomerB')` → rejected by `existing().customerId == request.auth.uid`.
4. **Unscoped order list scraping**: Customer A calling `list('/orders')` without `where('customerId', '==', uid)` → rejected by `resource.data.customerId == request.auth.uid`.
5. **Forged order status on create**: Customer creating order with `status: 'Delivered'` → rejected because create requires `status == 'Order Placed'`.
6. **Client status shortcut on update**: Customer updating their own order `{ status: 'Shipped', updatedAt: request.time }` → rejected because only admin may transition order statuses (customer may only cancel while in `'Order Placed'`).
7. **Post-terminal mutation**: Updating an order whose existing `status` is `'Delivered'` (non-admin) → rejected by terminal state guard.
8. **Backdated timestamp**: Creating a message with `createdAt` set to a client date instead of `request.time` → rejected by `incoming().createdAt == request.time`.
9. **Sender role spoofing**: Customer posting message with `senderRole: 'studio'` → rejected by role check.
10. **Orphaned message**: Posting to `/conversations/nonexistent/messages/m1` → rejected by parent `get()`/`exists()` check.
11. **Oversized ID poisoning**: Creating `/orders/` with a 200-char or symbol-laden ID → rejected by `isValidId(orderId)`.
12. **Value poisoning on update**: Updating `makerNote` with a 5,000-character string or non-string → rejected by `isValidOrder()` wrapper on update.

## 3. Red Team Audit Checklist
- [x] Global default-deny catch-all at top of `match /databases/{database}/documents`.
- [x] No `request.resource` or `incoming()` used in `read` or `delete`.
- [x] All `allow list` rules evaluate `resource.data` (or parent path wildcard) directly.
- [x] Every `allow update` begins with `isValid[Entity](incoming())` and partitions actions with `affectedKeys().hasOnly(...)`.
- [x] Every `is string` check is accompanied by `.size()`.
- [x] All `create`/`update` timestamps enforce `request.time`.
- [x] `isAdmin()` requires `email_verified == true`.
