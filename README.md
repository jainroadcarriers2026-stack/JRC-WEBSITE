# Jain Road Carriers website

Next.js, React Three Fiber (3D) and Framer Motion, with SQLite storage. Needs Node 22.13 or newer.

## Run it

```bash
npm install
cp .env.example .env.local
npm run dev
```

Open http://localhost:3000. For production: `npm run build`, then `npm start`. Tests: `npm test`.

## Pages

| Address | What it is |
| --- | --- |
| `/` | Homepage with three 3D scenes |
| `/logistics-quote`, `/warehousing-quote` | Express quote forms |
| `/privacy` | Draft privacy policy |
| `/admin` | Lead desk: search, status history, email retry, deletion, WhatsApp takeover. Off until `ADMIN_PASSWORD` is set |
| `/api/enquiries/logistics`, `/api/enquiries/warehousing` | Lead submission |
| `/api/whatsapp/webhook` | WhatsApp Business Platform webhook |
| `/api/health` | Uptime check |

## Before launch (needs JRC)

1. **Email**: set the `SMTP_*` and `MAIL_FROM` values. Until then leads are saved and their emails wait in the queue.
2. **Privacy Policy**: approve or edit `src/app/privacy/page.tsx`, then set `privacyApproved: true` in `src/lib/site.ts`. The retention period (`retentionDays`, two years) is there too and is enforced daily on closed leads.
3. **Photographs**: add `road.jpg` and `warehouse.jpg` to `public/photos` and rebuild. The photo section stays hidden until they exist.
4. **Logo**: the mark in `src/components/Icons.tsx` and `src/app/icon.svg` is a placeholder. Replace both.
5. **Operations**: confirm vehicle options, storage types, handling, capacity and team routing (`src/lib/options.ts`, `src/lib/server/enquiries.ts`).
6. **Domain**: set `NEXT_PUBLIC_SITE_URL` before building.

## Hosting

Use a server with a persistent disk (a VPS, or a container host with a volume) and run one instance. Serverless hosts such as Vercel lose the SQLite file. With Docker, fill in `.env.local`, point the domain at the server, then:

```bash
DOMAIN=www.example.com docker compose up -d --build
```

Caddy handles HTTPS. With your own proxy, make it set `X-Forwarded-For` and `X-Forwarded-Host`, and do not expose port 3000. Back up the database (`data/jrc.db`, or the `leads` volume).

## WhatsApp

Click-to-chat works now. The chatbot (phase 2) turns on when the four `WHATSAPP_*` credentials are set:

1. In Meta for Developers, add WhatsApp to an app and register the number. Check its eligibility and current rules first.
2. Set the webhook to `https://YOUR-DOMAIN/api/whatsapp/webhook`, using your `WHATSAPP_VERIFY_TOKEN`, and subscribe to `messages`.
3. Send "hi" to the number. Agents take over and release chats from `/admin`.

There is no tracking system connected, so the bot collects the LR number and passes it to a person. It never states a shipment status.
