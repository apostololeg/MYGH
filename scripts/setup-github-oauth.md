# GitHub OAuth App Setup Guide

Follow these steps to create a GitHub OAuth App for MYGH:

## Step 1: Navigate to GitHub Developer Settings

1. Go to: https://github.com/settings/developers
2. Click on "OAuth Apps" in the left sidebar
3. Click "New OAuth App" button

## Step 2: Fill in Application Details

Fill in the form with the following information:

- **Application name**: `MYGH - GitHub Actions Monitor`
- **Homepage URL**: `http://localhost:3014` (or your production URL)
- **Application description**: `Monitor GitHub Actions. Subscribe to workflows and get in-tab and browser push notifications.`
- **Authorization callback URL**: `http://localhost:3014/api/auth/github` (or `https://your-domain.com/api/auth/github` for production)

## Step 3: Register the Application

Click "Register application" button.

## Step 4: Generate Client Secret

1. After registration, you'll see your **Client ID** (copy this)
2. Click "Generate a new client secret" button
3. Copy the **Client Secret** (you'll only see it once!)

## Step 5: Update .env File

Add the credentials to your `.env` file:

```bash
GITHUB_CLIENT_ID=your_client_id_here
GITHUB_CLIENT_SECRET=your_client_secret_here
```

## Quick Links

- **OAuth Apps**: https://github.com/settings/developers
- **Create New OAuth App**: https://github.com/settings/applications/new

## Notes

- For local development, use `http://localhost:3014` as the callback URL
- For production, update the callback URL in GitHub settings to match your domain
- The Client Secret is only shown once - save it immediately!
- Keep your Client Secret secure and never commit it to version control
