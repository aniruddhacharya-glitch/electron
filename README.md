# Empower Plant — Electron Demo

An Electron demo app styled as the Empower Plant e-commerce store, built to showcase [Sentry](https://sentry.io) error monitoring, performance tracing, structured logging, custom metrics, and user feedback across both the **main process** and **renderer process**.

---

## Screenshots

### Home
![Home page](screenshots/01-home.png)

### About
![About page](screenshots/02-about.png)

### Products (loading)
![Products loading state](screenshots/03-products-loading.png)

### Products
![Products page](screenshots/04-products.png)

### Cart
![Cart page](screenshots/05-cart.png)

### Checkout
![Checkout page](screenshots/06-checkout.png)

### Errors — Sentry demo cards
![Errors page](screenshots/07-errors.png)

### AI agent
![AI agent](screenshots/13-agent-full-view.png)

### AI agent — orders
![AI agent orders](screenshots/08-ai-chat.png)

### Footer
![Footer](screenshots/09-footer.png)

### Report-a-Bug tooltip
![Report a Bug tooltip](screenshots/10-report-bug.png)

### Sentry issue — renderer error with resolved source maps
Stack frame resolves to `./src/index.js` with original source context, plus linked Session Replay.

![Sentry issue view](screenshots/11-sentry-issue-view.png)

### Sentry trace view
![Sentry trace view](screenshots/12-sentry-trace-view.png)

---

## Prerequisites

- Node.js v20.19+ or v22.12+ (tested on v24)
- An Apple Silicon or Intel Mac on macOS 13 or later (Windows/Linux also supported by Electron)
- A Sentry account with an **Electron** project

---

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure credentials

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

The template is documented — the key variables:

| Variable | Where to get it |
|---|---|
| `SENTRY_DSN` | Sentry → Project Settings → Client Keys |
| `SENTRY_AUTH_TOKEN` | Sentry → Settings → Auth Tokens (`project:read`, `project:releases`, `org:read`). Used only at build time. |
| `SENTRY_ORG` / `SENTRY_PROJECT` | Your org / project slugs. |
| `SENTRY_RELEASE` | Unique per build (e.g. `empower-plant-electron@1.0.0`). Ties events to their source maps. |
| `SENTRY_ENVIRONMENT` | `development` / `staging` / `production`. |
| `BACKEND_URL` | Any hosted Empower backend or a local instance. Default: `https://flask.empower-plant.com`. See `.env.example` for other language variants. |
| `AGENT_URL` | AI agent service behind the in-app chat widget (`/api/v1/chat`). |

### 3. Build the renderer + upload source maps

```bash
npm run build
```

Webpack bundles the renderer into `dist/main.js`, generates a hidden source map, and uploads it to Sentry with Sentry CLI. See [Renderer source maps](#renderer-source-maps) below for the technical details on how the upload matches `app:///` paths from `@sentry/electron`.

### 4. (Optional) Upload debug symbols for native crash stack traces

```bash
node sentry-symbols.js
```

Downloads Electron's debug symbol files and uploads them to Sentry so native crash reports have readable stack traces. Verify at **Sentry → Project Settings → Debug Files**.

---

## Run

```bash
npm start
```

---

## Architecture

| File | Process | Purpose |
|---|---|---|
| `main.js` | Main | App lifecycle, BrowserWindow, IPC handlers, offline event replay |
| `sentry.js` | Main | Sentry init for the main process (`@sentry/electron/main`) |
| `src/index.js` | Renderer | Products / cart / checkout / AI chat widget logic, error & performance demo functions, custom metrics, scope setup |
| `src/sseStream.js` | Renderer | Server-Sent Events reader over `fetch` + `ReadableStream`, used by the chat widget |
| `src/sentry-renderer.js` | Renderer | Sentry init for the renderer (`@sentry/electron/renderer`) |
| `src/index.html` | Renderer | Empower Plant UI — nav, hero, product card grid, footer |
| `src/styles.css` | Renderer | Full Empower Plant design system (Playfair Display + Poppins) |
| `webpack.config.js` | Build | Bundles renderer JS and uploads source maps via Sentry webpack plugin |
| `sentry-symbols.js` | Build | Downloads and uploads Electron native debug symbols |

### Why two Sentry init files?

`@sentry/electron` v5+ requires separate entry points for each process:
- **Main process** → `@sentry/electron/main`
- **Renderer process** → `@sentry/electron/renderer`

A single shared `require('@sentry/electron')` will throw at startup.

---

## Sentry Features Demonstrated

### Error Monitoring
| Demo | Process | Error Type |
|---|---|---|
| Monstera Deliciosa | Main | `process.crash()` native crash |
| Spider Plant | Renderer | Native renderer crash |
| Fiddle-Leaf Fig | Renderer | `TypeError` — not a function |
| Philodendron | Renderer | `ReferenceError` — undefined variable |
| Chinese Evergreen | Renderer | `RangeError` — out of range parameter |
| Snake Plant | Renderer | `SyntaxError` — via `eval()` |
| Peace Lily | Renderer | Generic unhandled `Error` |
| Aloe Vera | Renderer | `TypeError` — "Cannot read properties of undefined" from a broken inventory check in the add-to-cart flow |
| Bird of Paradise | Main | Generic unhandled `Error` via IPC |
| Pothos | Main | `ReferenceError` via IPC |
| ZZ Plant | Main | `RangeError` via IPC |

### Performance Tracing
| Demo | What it does |
|---|---|
| Bonsai Tree | 200 ms busy-wait wrapped in `Sentry.startSpan()` — surfaces as a custom span inside the current pageload transaction |
| Ivy Vine | 20 parallel fetches each in their own child span under one parent transaction (N+1 pattern — Sentry auto-detects and flags as a Performance Issue) |

Pageload and navigation transactions are captured automatically by `browserTracingIntegration` on every route change (`showPage(...)`).

### Distributed Tracing
`tracePropagationTargets` is set to `['localhost', /empower-plant\.com/, /\.run\.app$/]`. Every fetch to the Empower backends injects `sentry-trace` and `baggage` headers, so a single trace spans the Electron renderer → backend transaction in Sentry.

### AI Chat Widget
A streaming conversation with the Empower Plant agent, on a page of its own reached from **Ask our
plant agent** on the hero. Matches the React app as of `sentry-demos/empower@53a2483b`, which dropped
the floating popup in favour of this page only. The session starts when the page opens and ends when
it is left by any route (rail, nav link, or 120s of inactivity).

The widget POSTs to `AGENT_URL/api/v1/chat` and consumes the reply as Server-Sent Events
(`src/sseStream.js` — `fetch` + `ReadableStream`, not `EventSource`, which cannot POST or set the
required `x-conversation-id` header). The agent orchestrates three specialists and streams back:

| event | renders as |
| --- | --- |
| `status` | "Plant Agent · Checking the catalogue…" ticker |
| `token` | assistant prose, appended to one bubble |
| `message_end` | closes that bubble and badges it with the agent that wrote it |
| `agent_end` | retires a ticker for a specialist that was refused (`ran: false`) |
| `widget` | product list / cart / checkout / promo / confirmation / orders / order / policy / error card |
| `pills` | suggestion chips, ids `chat-pill-*` |
| `done`, `error` | ends the turn |

Suggestion pills drive a reproducible demo path — *Show me plants under $200 → Add one of each →
Checkout → Apply Coupon → Purchase* — but the input is always live and the conversation is a real
LLM loop over whatever you type. The coupon and purchase steps are seeded to fail and deliberately
show the backend's own wording (410 "Provided coupon code has expired.", 500 on purchase).

The two empty-state starters each open one of the agent's silent failure scenarios — failures the chat
cannot show you and a trace can:

| Starter | Scenario | Where it shows in Sentry |
| --- | --- | --- |
| *Show my recent orders* → **Cancel order #445** | **Ghost cancel.** The refund to the payment provider times out and Flask answers 500, but `cancel_order` treats anything but 404/409 as success. The agent says the order is being cancelled; the order card still reads *Cancel requested*. | The tool span stays green; the 500 is on the Flask span and in the agent's logs, tagged `order.id`. |
| *What is your return policy?* | **Context snowball.** `search_policies` ignores the query and returns the whole ~160KB help-centre export, which lands in the orchestrator's next LLM call. The answer is right and nothing errors. | Input tokens on that one `gen_ai.chat` span, with `policy.pages` / `policy.bytes` on the tool span above it. |

Instrumentation:
- `AI Agent Chat Session` root transaction per session, in its own trace
- One `chat.turn` span per turn, carrying `chat.message`, `chat.tool.*`, `chat.agent.*`, `chat.turn.error`
- `chat.open`, `chat.conversation_started`, `chat.message_sent`, `chat.cart.add` counters
- `Sentry.setConversationId` ties the turns of one conversation together
- Trace headers propagate to the agent, so one trace spans renderer → agent → Flask

The **AI Agent — Tool Failures** cards on the Errors page arm the agent's two plant-lookup failures
for the next turn (the equivalent of `?agent_advice_error` / `?agent_info_error` in the React app,
which Electron has no address bar for). Arming is one-shot: the flag rides along as a query param on
the next `POST /api/v1/chat` and is cleared as the URL is built. The tool only runs if the message
routes to its agent, so each card names a prompt that gets there.

The two behave differently, and that difference is the interesting part rather than a bug. Both flags
live in the agent's `get_plant_basic_info` tool, at different depths:

| Card | Flag | What happens |
|---|---|---|
| Rubber Plant | `validate_plant_advice` | Raised in `_invoke_plant_advice` above its own `try`, so it escapes the tool and fails the turn — an error card in the chat, and the exception in Sentry. |
| Peace Lily | `validate_plant_info` | Raised inside `get_plant_basic_info`, which that `try` wraps, so it returns to the model as a string and the model answers around it. The chat looks healthy; only the trace shows the failed tool call. |

The second is the more realistic of the two: a silently-degraded agent answering from a tool that
errored is exactly the failure a chat UI cannot show you and a trace can.

### Structured Logging
Logs are on by default in `@sentry/electron` v8 (the old `enableLogs` option is gone). `consoleLoggingIntegration({ levels: ['log', 'warn', 'error'] })` mirrors every console call into Sentry Logs. `Sentry.logger.*` calls are also captured. The `beforeSendLog` hook attaches the current user's email to every log entry.

### Custom Metrics
15+ metrics instrumented across the app:

| Metric | Type | Where |
|---|---|---|
| `cart.add`, `cart.remove` | counter | Add / remove from cart |
| `items_in_cart` | distribution | On every cart change |
| `checkout_submit.click` / `.success` / `.error` | counter | Checkout submission |
| `checkout_submit.num_items` / `.order_total` | distribution | Checkout submission |
| `checkout_submit.status` | gauge | Checkout submission |
| `products.load_duration`, `request.duration` | distribution | Products page pageload |
| `chat.open`, `chat.message_sent`, `chat.conversation_started`, `chat.cart.add` | counter | AI chat widget |
| `demo.error.triggered` | counter | Every error demo button |
| `demo.task.duration` | distribution | Bonsai Tree slow span |
| `demo.nplusone.triggered` / `.items_fetched` | counter / gauge | Ivy Vine N+1 |

### Session Replay
`replayIntegration` runs with `replaysSessionSampleRate: 1.0` and `replaysOnErrorSampleRate: 1.0` — every session is recorded. `networkDetailAllowUrls: [/.*/]` captures full request/response bodies. Elements marked `class="sentry-unmask"` (cart nav label, checkout email input) are captured un-blurred; everything else is masked.

### Browser Profiling
`browserProfilingIntegration` runs with `profileSessionSampleRate: 1.0` and `profileLifecycle: 'trace'`, so every session is profiled while a span is active. The main process injects `Document-Policy: js-profiling` via `session.defaultSession.webRequest.onHeadersReceived` — required to enable the JS Self-Profiling API in Electron's renderer (equivalent to the `serve.json` header used by the React app).

### Element Timing
`elementTimingIntegration` captures LCP-style element render timings for elements with `elementtiming` attributes. Data lands under **Insights → Frontend → Web Vitals**.

### User Feedback
`feedbackIntegration` auto-injects a floating **Report a Bug** button (screenshot above). Clicking it opens the Sentry feedback dialog, which links the submission to the most recent error event ID via `sessionStorage`.

### Offline Event Replay
When the app goes offline, `beforeSend` writes Sentry events to `./offlineEvents/` on disk instead of sending. On reconnect, the IPC `online-status-changed` handler reads those files and replays them to the Sentry Store API.

### Error Fingerprinting
Both `sentry.js` and `src/sentry-renderer.js` include a `beforeSend` hook that sets `event.fingerprint` to `['{{ default }}', errorType]`, grouping issues by JavaScript error class rather than message.

### Customer Type Tag
On renderer startup, a random `customerType` (`small-plan`, `medium-plan`, `large-plan`, `enterprise`) is set on the scope and as a global metric attribute — matching the Empower Plant React app's tagging pattern.

---

## Renderer source maps

Renderer stack frames arrive at Sentry as `app:///dist/main.js` — `@sentry/electron`'s `normalizePathsIntegration` rewrites every `file:///abs/path/to/project/...` filename to `app:///...` before sending events. Source maps must be uploaded under a matching URL prefix or Sentry can't resolve frames back to `src/index.js`.

**Config**:
- Debug IDs are not used. They are keyed by the raw `file://` path, which the SDK rewrites to `app:///`, so the lookup never matches.
- `@sentry/webpack-plugin` creates the release, with debug ID injection and upload off (`sourcemaps: { upload: false, injectDebugIds: false }`).
- A small `UploadSourceMapsPlugin` in the same file then runs `sentry sourcemap upload` on `dist/` with `--release`, `--url-prefix app:///dist/` and `--no-rewrite`. Without `--no-rewrite`, Sentry CLI v4 injects debug IDs into the built files. (The plugin's own `release.uploadLegacySourcemaps` option does the same rewrite and is removed in v12.)
- `require('dotenv').config()` at the top of `webpack.config.js` so `SENTRY_AUTH_TOKEN` is available to the plugin at build time.

Full config is in `webpack.config.js`.

---

## Dependencies

| Package | Version | Purpose |
|---|---|---|
| `@sentry/electron` | ^8.5.0 | Sentry SDK (main + renderer) |
| `@sentry/cli` | ^4.9.0 | Source map upload CLI (run from `webpack.config.js`) |
| `axios` | ^1.22.0 | HTTP client for offline event replay |
| `dotenv` | ^18.0.10 | Loads `.env` at runtime (main process) and build time (webpack config) |
| `electron` | ^45.8.2 | App runtime |
| `@sentry/webpack-plugin` | ^11.28.0 | Release creation at build time — see [Renderer source maps](#renderer-source-maps) |
| `webpack` / `webpack-cli` | ^5.114.1 / ^7.3.3 | Renderer bundle + source map generation |

---

## Docs

- [Sentry Electron SDK](https://docs.sentry.io/platforms/javascript/guides/electron/)
- [Electron debug symbols on GitHub Releases](https://github.com/electron/electron/releases)
- [Sentry Custom Metrics](https://docs.sentry.io/product/metrics/)
- [Sentry Structured Logging](https://docs.sentry.io/platforms/javascript/guides/electron/logs/)
- [Sentry User Feedback](https://docs.sentry.io/product/user-feedback/)
