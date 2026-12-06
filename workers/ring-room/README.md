# FEINT 1v1 Live Boxing Ring — Cloudflare Durable Objects Worker

Authoritative Mode A (Reaction-Window Dodge Duel) room server powered by **Cloudflare Durable Objects + WebSocket Hibernation API + SQLite**.

## Deploy in 2 Commands

```bash
cd workers/ring-room
pnpm install
npx wrangler login
npx wrangler deploy
```

After deploying, Wrangler prints your Worker URL, e.g.:
`https://feint-ring-room.<your-subdomain>.workers.dev`

Set this environment variable in your Vercel project (`www.feint.tv`):

```env
NEXT_PUBLIC_RING_WS_URL=wss://feint-ring-room.<your-subdomain>.workers.dev
```

Once set, any two players opening `https://www.feint.tv/ring/<ROOM_CODE>` connect to the exact same Durable Object instance for real-time sub-80ms 1v1 webcam boxing!
