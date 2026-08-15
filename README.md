# MYGH - GitHub Actions Monitor

A web application that allows you to sign in via GitHub, subscribe to repository Actions/CI builds, and receive real-time push notifications about build status changes.

## Features

- **GitHub OAuth Authentication** - Sign in with your GitHub account
- **Repository Subscriptions** - Subscribe to repositories and workflows to monitor
- **Real-time Updates** - WebSocket-based instant notifications when app is open
- **Background Notifications** - Web Push API notifications when app is closed
- **Hybrid Notification System** - Automatically uses WebSocket when available, falls back to Push notifications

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

### 5. GitHub Webhook Setup

**Important:** Webhooks must be configured on **each repository** you want to monitor (not on the MYGH repo).

For each repository you want to receive notifications from:

1. Go to the repository you want to monitor → Settings → Webhooks
2. Click "Add webhook"
3. Configure:
   - **Payload URL**: `http://localhost:3014/api/webhooks/github` (or `https://your-domain.com/api/webhooks/github` for production)
   - **Content type**: `application/json`
   - **Secret**: Generate a random secret (or use the same secret for all repos)
   - **Events**: Select "Let me select individual events" → Check "Workflow runs"
4. Click "Add webhook"
5. Copy the webhook secret to `.env` as `GITHUB_WEBHOOK_SECRET`

**Note:** You'll need to set up a webhook for each repository you subscribe to. For local development, use a tool like [ngrok](https://ngrok.com/) to expose your local server to the internet.

### 6. Run Development Server

```bash
yarn dev
```

This starts both the backend server (port 3014) and frontend dev server (port 5173).

## Usage

1. Sign in with GitHub
2. Browse your repositories
3. Subscribe to repositories or specific workflows
4. In Settings, enable push notifications (browser permission prompt)
5. Receive notifications when builds start, complete, or fail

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
