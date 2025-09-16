# Food Truck POS System: Technical Architecture

> Author: Madhu Dollu

For this architecture, I am assuming a food truck chain (multiple food trucks operating in different locations)
and each of them having 4 tablets (2 kiosks, 1 kitchen, 1 dispatch).
They should work offline and stay performant on older Android hardware.

---

## 1. Offline-First Architecture

### 1.a) How do you design a data synchronization strategy for orders, inventory, and menu items?

Use an operation-log based, peer-to-peer-first sync with operation-specific merge rules.
Prefer p2p communication over the cloud API when possible.
Queue and retry operations when offline.

```javascript
// Minimal shape for operations appended to the local op-log (Let's say IndexedDB)
function enqueueOperation(op) {
  // op = { opId (cuid or nanoid), type: 'ORDER|INV|MENU', payload, timestamp, deviceId }
  // Purpose:
  // persist an operation locally immediately so UI can proceed without network.
  // Then the sync loop will start syncing data to peers/cloud and mark it as synced (a boolean or may be a syncedAt timestamp).
}

async function processOutgoing() {
  // Purpose:
  // deliver operations to peers using reliable channels such as RTCDataChannel (I never worked, but read about RTCDataChannel and found out that it can help in peer-to-peer communications).
  // If no peers or channel is closed, then fallback to cloud WebSocket/HTTPS when online.
}

async function applyIncoming(op) {
  // Purpose:
  // validate the incoming message,
  // drop duplicates by opId,
  // merge them into current operations
  // persist them to IndexedDB, and reflect changes in the UI.
}

// Domain-specific merge hints
function mergeOrder(op, state) {
  // Purpose:
  // Append-only timeline for each order. Status can only move FORWARD
  // (PLACED -> IN_PROGRESS -> READY -> DELIVERED). No rollbacks.
  // Idempotent: drop if opId already applied for this order.
  //
  // Behavior:
  // - If order doesn't exist, create it with payload as the base and add a timeline entry.
  // - If exists, compare status ranks; apply only if new status rank >= current.
  // - Record timeline: {opId, status, ts, deviceId} for audit and replay.
  // - Emit minimal UI diffs (e.g., status badge + totals) to keep updates efficient.
}

function mergeInventory(op, state) {
  // Purpose:
  // Treat inventory as CRDT-like counters. We merge by SUMMATION, not overwrite.
  // Types of deltas: reservation(+1), consumption(-1), restock(+N), correction(+ or -N).
  // Idempotent: track opId per SKU; ignore duplicates.
  //
  // Behavior:
  // - Validate SKU exists; if not, create a stub with zero and flag for catalog repair.
  // - Apply delta: stock = stock + delta; maintain separate aggregates by delta type.
  // - If stock < 0, set backorder flag and surface alert (cashier/kitchen UI).
  // - Keep a short rolling ledger per SKU for troubleshooting and reconciliation.
}

function mergeMenu(op, state) {
  // Purpose:
  // Versioned documents per menu item. Latest valid version wins.
  // Authorized sources (e.g., cloud) can override local drafts.
  //
  // Behavior:
  // - Compare versions (semver preferred). If concurrent, prefer authorized source
  //   or later timestamp. Stable tiebreaker: deviceId lexical.
  // - Apply as full replace or patch (if payload.diff is provided).
  // - Invalidate derived caches (search index, images) lazily.
}
```

Key points:

- Orders: append-only, monotonic status changes, idempotent updates.
- Inventory: CRDT-like counters (reservations/consumption) to avoid double-counting.
- Menu: versioned documents; large payloads batched and compressed.

Examples:

```javascript
// New order created offline on kiosk
enqueueOperation({
  opId: 'lkfjaoisdufhfasldkf',
  type: 'ORDER',
  payload: {
    id: 'ord-1001',
    status: 'PLACED',
    items: [{ sku: 'BRG', qty: 1 }],
  },
  timestamp: Date.now(),
  deviceId: 'kiosk_1',
  vclock: { kiosk_1: 12 },
})

// Inventory reservation for the burger patty
enqueueOperation({
  id: 'op-inv-450',
  type: 'INV',
  payload: { sku: 'BRG-PATTY', delta: -1 },
  timestamp: Date.now(),
  deviceId: 'kiosk_1',
  vclock: { kiosk_1: 13 },
})

// Menu price update arriving from cloud later
applyIncoming({
  id: 'op-menu-77',
  type: 'MENU',
  payload: { sku: 'BRG', version: '1.4.2', price: 7.99 },
  timestamp: 1720000000000,
  deviceId: 'cloud',
  vclock: { cloud: 990 },
})
```

### 1.b) How would you handle conflict resolution when multiple devices modify the same data offline?

Encode causal metadata (vector clocks), then resolve per domain with deterministic rules. Keep operations idempotent and commutative where possible.

```javascript
function compareVectorClocks(a, b) {
  // Purpose: return 'before' | 'after' | 'concurrent' based on a.vclock vs b.vclock
}

function resolveConflict(domain, a, b) {
  // Purpose: deterministic tie-breaker per domain
  // Orders:
  //    monotonic status rank wins; if concurrent same-rank → earlier timestamp wins;
  //    final tiebreaker: lower opId (lexical) to ensure determinism.
  // Inventory:
  //    merge by summing deltas, and do not discard either side.
  // Menu:
  //    higher semantic version or later ts from authorized role wins
  //    final tiebreaker: lower deviceId (lexical) for stability.
}

function normalizeOp(op) {
  // Purpose:
  // Coerce partial updates to a canonical shape and ensure idempotency keys.
  // - Ensure op.opId exists (generate if missing) and type is valid.
  // - Stamp missing timestamps; attach deviceId; clamp payload fields to schema.
  // - For ORDER: compute statusRank and ensure items/totals are normalized.
  // - For INV: coerce delta to integer; clamp absurd values.
  // - For MENU: ensure version string is semver-ish and payload is validated.
}
```

Examples:

- Last item race: reservations summed; if stock negative, mark backorder and alert cashier.
- Price mismatch: server-authoritative on price; local price used only for UI until cloud confirms.
- Duplicate updates: op.id guards idempotency; late duplicates ignored.

Concrete example:

```javascript
// Two kiosks set same order status concurrently
const a = {
  type: 'ORDER',
  payload: { id: 'ord-1001', status: 'READY' },
  timestamp: 10,
  vclock: { kiosk_1: 5 },
}
const b = {
  type: 'ORDER',
  payload: { id: 'ord-1001', status: 'IN_PROGRESS' },
  timestamp: 12,
  vclock: { kiosk_2: 7 },
}

// Status ranks: PLACED(0) < IN_PROGRESS(1) < READY(2) < DELIVERED(3)
// resolveConflict('ORDER', a, b) → picks a (higher status rank), even though earlier ts.

// Inventory deltas always merge
const invA = { type: 'INV', payload: { sku: 'BRG-PATTY', delta: -1 } }
const invB = { type: 'INV', payload: { sku: 'BRG-PATTY', delta: -2 } }
// merge → net delta -3
```

### 1.c) How do you ensure data consistency across devices?

Event-sourced state with periodic checkpoints, causal ordering, and repair on reconnect.
On reconnect, we prefer causal (vector-clock) ordering where possible. Otherwise we apply by timestamp with deterministic tiebreakers and then verify invariants.

```javascript
async function rebuildFromCheckpoint(sinceTs) {
  // Purpose:
  // replay ops from last checkpoint to rebuild state deterministically
  // using domain-specific merges. Keep memory bounded by batching.
}

async function createCheckpoint() {
  // Purpose: snapshot hot aggregates (orders/inventory/menu heads) to speed cold starts
}

async function reconcileWithPeer(peerSummary) {
  // Purpose:
  // exchange op ranges by time/op-id, request missing ops, drop superseded ones
  // Prefer chunked transfers
  // ACK per range
  // resume on failure.
}

function verifyStateInvariants() {
  // Purpose:
  // assert totals (e.g., inventory >= 0 unless backorder flag), status monotonicity
  // Also validate menu references (product in catalog) and order-item SKU existence.
}
```

Consistency model:

- Eventual consistency overall; causal consistency via vector clocks; strong confirmation only for payments.

Example repair:

```javascript
// On reconnect, we exchange lastAppliedOpId and ranges
await reconcileWithPeer({ last: 'op-999' })
// We request missing ops [op-1000..op-1015], apply in ts order, then verify invariants.
await createCheckpoint() // so next startup is fast
```

---

## 2. Performance Constraints

### 2.a) The system runs on Android tablets with 2GB RAM and older ARM processors. What does that change?

Simple answer: make the app lightweight by reducing asset/bundle sizes, doing less on the main thread, and respecting memory limits.

1. Use natively supported language definitions, and avoid heavy polyfills.
2. Compress assets. Avoid heavy images where possible (prefer SVG over PNG/JPEG when appropriate).
3. Minimize main-thread work; push operations to async/background.
4. Reduce memory use by reusing objects and pooling where it helps.
5. Reduce/remove expensive CPU/GPU work (transitions/animations). Feature flag based on device capability.

```javascript
function detectDevice() {
  // Purpose:
  // feature flag low-power mode (reduced animations, lower image resolutions, etc.)
  // return a rank such as 'LOW_POWER', 'MID_POWER', 'HIGH_POWER'
}

function configureResourceBudgets() {
  // Purpose:
  // cap in-memory orders/menu items etc.. (kind of lazy loading for UI)
  // limit concurrent network requests may be to 2-3 (depends of device)
}
```

Examples:

```javascript
if (detectDevice() === 'LOW_POWER') {
  document.documentElement.classList.add('low-power') // CSS reduces shadows/transitions
  configureResourceBudgets() // set caps for caches and concurrency
}
```

### 2.b) How would you optimize JavaScript bundle size and runtime performance?

1. Code-split frontend app by route.
2. Lazy-load routes/modules based on logged-in user role (admin vs cashier vs kitchen).
3. Avoid big dependencies; import only what’s needed (e.g., lodash/debounce).
4. Minimize global CSS.
5. Compress the assets.
6. Use non-blocking code (async) and schedule non-critical work during idle time.

```javascript
// Vite/webpack dynamic imports: only load what the device’s role needs
const modules = {
  orders: () => import('./modules/orders.js'),
  kitchen: () => import('./modules/kitchen.js'),
  dispatch: () => import('./modules/dispatch.js'),
}

function preloadCritical() {
  // Purpose:
  // warm small core (state + UI shell + sync) < 250KB gz
}

function scheduleIdleWork(task) {
  // Purpose:
  // defer heavy tasks to requestIdleCallback/fallback setTimeout
}

function avoidBigDeps() {
  // Purpose:
  // prefer native APIs or micro-libs; import per-method (e.g., lodash/debounce)
}
```

Example lazy role load:

```javascript
const role = localStorage.getItem('device_role')
if (role && modules[role]) modules[role]() // load only necessary module
```

### 2.c) Describe strategies for efficient DOM manipulation and memory management

1. Virtualize long lists.
2. Batch DOM mutations.
3. Implement LRU caches with explicit disposal.

```javascript
function renderVirtualWindow(items, start, end) {
  // Purpose:
  // render only visible rows [start,end]
  // reuse DOM nodes where possible
  // attach a single fragment to DOM tree instead of many individual DOM nodes.
}

function batchDomUpdates(fn) {
  // Purpose:
  // coalesce many small updates into a single rAF frame
}

function evictLRUImages(max = 48) {
  // Purpose:
  // cap image cache; drop oldest first; free references for GC
}

function disposeDetachedNodes() {
  // Purpose:
  // remove listeners/timers tied to unmounted elements to avoid leaks
}
```

Example batching:

```javascript
batchDomUpdates(() => {
  // Multiple small DOM writes here will flush once per frame
})
```

---

## 3. Multi-Device Coordination

### 3.a) How would you implement real-time order status updates between kitchen display and cashier devices?

I think WebRTC is the best choice here.
Data channels (RTCDataChannel) in the WiFi/LAN network for peer-to-peer communication.
When local communication fails, fallback to sending data to internet (cloud) using WebSockets/HTTP endpoints.
Store data offline and sync them as fallback to above.

```javascript
async function broadcastOrderUpdate(order) {
  // Purpose: send {id,status,ts} to all peers over reliable RTCDataChannel
}

function onIncomingOrderUpdate(msg) {
  // Purpose: validate, applyIncoming, then ACK to sender to stop retries
}

function ack(id) {
  // Purpose: notify sender of receipt to suppress duplicate sends
}
```

Example flow:

```text
Kitchen → updates ord-1001 to READY → broadcast
Cashier → applies, shows banner, sends ACK → kitchen stops retry timer
```

### 3.b) How do you design a queuing system for print jobs when multiple devices share a thermal printer?

Use a per-printer FIFO. Optionally guard with a lightweight distributed lock per device so only one holder prints at a time. Retry on failure (no ACK from printer) with backoff; failover to a backup printer when available.

```javascript
async function enqueuePrintJob(job) {
  // Purpose: push to local queue and try to acquire printer lock (leader or token)
}

async function processPrinterQueue(printerId) {
  // Purpose: while lock held, shift job → print → broadcast completion or error
}

async function acquirePrinterLock(printerId) {
  // Purpose: small TTL-based lock via peer messages; leader election fallback
}

function handlePrintFailure(job, error) {
  // Purpose: retry with backoff; reroute to backup printer if offline
}
```

Example lock:

```text
Device A acquires lock(printer-1, ttl=3000ms) → prints 2 jobs → renews lock.
If A goes offline, ttl expires → Device B acquires and continues.
```

### 3.c) Explain your approach to device discovery and pairing in a local network

mDNS/Bonjour to discover peers on LAN; secure pairing with short-lived codes; QR as a fallback.

```javascript
async function startDiscovery() {
  // Purpose: advertise role and truckId; listen for same-truck services
}

async function initiatePairing(peer) {
  // Purpose: show 6-char code; exchange keys over secure channel; store trust
}

function verifyPairingCode(input) {
  // Purpose: prevent rogue pairing; expire codes quickly
}
```

Example pairing:

```text
Cashier displays code 7K2QF9 → Kitchen enters code → mutual key exchange → trusted.
Optionally scan QR to avoid mistypes.
```

## 4. Data Storage Strategy

### 4.a) Compare IndexedDB, WebSQL, and localStorage for this use case

**IndexedDB:**

It can store data like a tiny database. Ex: orders, inventory, op-log, products.
Handles large data and indexes well. Also supports transactions.
The APIs are verbose; using a library like Dexie helps.

**WebSQL:**

Operations could be simple SQL to store/fetch data, but WebSQL is deprecated,
so I would not consider it.

**localStorage:**

Simple and easy API, but only key-value storage.
For our use case, values would be JSON strings, which adds conversion overhead and lacks indexing.

**Conclusion:**

I prefer IndexedDB (via Dexie) for all critical data (orders, menu, inventory).
Use localStorage for tiny non-critical data (device specs, flags).

### 4.b) How would you implement efficient local querying for large product catalogs?

Create indexes on fields that are frequently queried (name, category, tags).
For search, precompute a prefix index (or use trigrams) to speed typeahead.

```javascript
async function setupProductIndexes(db) {
  // Purpose:
  // ensure indexes on name (prefix), category, price, popularity
}

async function searchProductsByPrefix(db, q, limit = 30) {
  // Purpose:
  // use IDBKeyRange.bound(q, q) to implement prefix scans
  // paginate the results via cursors
}

async function getProductsByCategory(db, category, limit = 100, offset = 0) {
  // Purpose:
  // fast category listing with stable pagination
}
```

Examples:

```javascript
// Search box input 'bur' finds 'Burger', 'Burnt Ends'
const results = await searchProductsByPrefix(db, 'bur')

// Category grid
const mains = await getProductsByCategory(db, 'mains', 50, 0)
```

### 4.c) Design a data pruning strategy to manage storage limitations

Budget by item size and its age
Remove cold data (in frequent data) - using LRU
Compact/compress the operations/menu data.
Store the recent aggregates, pre-computed data.
Run schedulers to automatically prune the data.

```javascript
function schedulePrune() {
  // Purpose:
  // run daily
  // also trigger when storage > 80% budget (e.g. 200MB)
}

async function pruneOrders(keepDays = 3) {
  // Purpose:
  // delete completed orders older than keepDays (e.g. 3 days)
  // keep totals
}

async function pruneOpLog(keepDays = 7) {
  // Purpose:
  // drop applied ops before last checkpoint
  // keep reconciliation markers for the next prune call.
}
```

---
