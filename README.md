# MYGH - GitHub Actions Monitor

Sign in with GitHub, pick repositories, subscribe to workflows (one or all), and get notified when CI starts or finishes — in the tab while Dashboard is open, or as a browser push when it is closed.

## Features

- **GitHub OAuth Authentication** - Sign in with your GitHub account
- **Workflow Subscriptions** - Subscribe to one workflow or all workflows on a repository
- **Automatic GitHub Webhooks** - First subscribe on a repo creates the webhook; last unsubscribe removes it
- **In-tab Alerts** - WebSocket updates while Dashboard is open
- **Background Notifications** - Browser push (Web Push + VAPID) when the tab is closed — enable in Settings → Notifications
- **Hybrid Delivery** - WebSocket when a tab is connected; otherwise Web Push

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **Backend**: Express.js 5 + Node.js
- **Real-time**: WebSocket (ws)
- **Push Notifications**: Web Push API (web-push)
- **Build**: Webpack 5
- **Styling**: Stylus

## Setup

### 1. Install Dependencies

```bash
yarn install
```

### 2. Configure Environment Variables

Create a `.env` file based on `.env.example`:

```bash
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
GITHUB_WEBHOOK_SECRET=your_webhook_secret
VAPID_PUBLIC_KEY=your_vapid_public_key
VAPID_PRIVATE_KEY=your_vapid_private_key
VAPID_SUBJECT=mailto:your-email@example.com
PORT=3014
NODE_ENV=development
SESSION_SECRET=your-random-secret-string
BACKEND_URL=http://localhost:3014
```

### 3. GitHub OAuth App Setup

**Quick Setup:**

1. Go to: https://github.com/settings/applications/new
2. Fill in:
   - **Application name**: `MYGH - GitHub Actions Monitor`
   - **Homepage URL**: `http://localhost:3014`
   - **Authorization callback URL**: `http://localhost:3014/api/auth/github`
3. Click "Register application"
4. Copy **Client ID** and generate **Client Secret**
5. Add both to `.env` file

For detailed instructions, see [scripts/setup-github-oauth.md](scripts/setup-github-oauth.md)

### 4. Generate VAPID Keys

```bash
npx web-push generate-vapid-keys
```

Copy the public and private keys to `.env`

### 5. GitHub Webhooks (automatic)

End users do **not** add webhooks or secrets in GitHub repository settings.

The first workflow subscribe on a repository creates a GitHub webhook automatically. Unsubscribing from the last remaining workflow on that repo removes it.

Operators still set these server env vars (used when MYGH creates the hook):

- `GITHUB_WEBHOOK_SECRET` — shared secret MYGH attaches to created webhooks
- `BACKEND_URL` — public base URL GitHub can POST to (`https://your-host/api/webhooks/github`)

GitHub must be able to reach the server. Production: [gh.apostol.space](https://gh.apostol.space). For local development, expose the backend with a tool like [ngrok](https://ngrok.com/) and set `BACKEND_URL` to that URL.

### 6. Run Development Server

```bash
yarn dev
```

This starts both the backend server (port 3014) and frontend dev server (port 5173).

## Usage

1. Sign in with GitHub
2. Pick repositories and subscribe to workflows (one or all)
3. The first subscribe on a repo creates the GitHub webhook automatically
4. In Settings → Notifications, enable browser push (browser permission prompt)
5. In-tab alerts while Dashboard is open; browser push when the tab is closed — workflow started and finished (completed or failed)

## Project Structure

```
MYGH/
├── client/          # Frontend React app
│   ├── src/
│   │   ├── components/  # React components
│   │   ├── pages/       # Page components
│   │   ├── services/    # API clients and services
│   │   ├── stores/      # State management
│   │   └── utils/       # Utility functions
│   └── sw.js           # Service worker for push notifications
├── server/           # Backend Express server
│   ├── routes/       # API routes
│   ├── services/     # Business logic
│   └── websocket.js  # WebSocket server
└── config/           # Configuration files
```

## API Endpoints

- `GET /api/auth/github` - Initiate GitHub OAuth
- `GET /api/auth/me` - Get current user
- `GET /api/auth/logout` - Logout
- `GET /api/github/repos` - List user repositories
- `GET /api/github/repos/:owner/:repo/workflows` - List workflows
- `GET /api/github/repos/:owner/:repo/runs` - List workflow runs
- `GET /api/subscriptions` - Get user subscriptions
- `POST /api/subscriptions` - Create subscription
- `DELETE /api/subscriptions/:id` - Remove subscription
- `POST /api/webhooks/github` - GitHub webhook endpoint
- `POST /api/push/subscribe` - Subscribe to push notifications

## Build for Production

```bash
yarn build
yarn start
```

## License

MIT
