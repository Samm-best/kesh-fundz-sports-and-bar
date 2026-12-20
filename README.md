# KESH FUNDZ Sports & Bar

Internal operations application for the KESH FUNDZ Sports & Bar business.

## Included

- Login and role-aware app shell
- Dashboard and operational KPIs
- POS cart, product search, categories and payment selection
- Sales history and sale detail/receipt screen
- Products, inventory and stock movement screens
- Expenses, customers and suppliers
- Reports and analytics
- Staff, settings and profile
- Responsive desktop, tablet and mobile navigation

## Development

```powershell
cd "C:\KESH FUNDZ\kesh-fundz-app"
npm install
npm run dev
```

Open `http://localhost:3000`.

## Deploy to Vercel

1. Import `Samm-best/kesh-fundz-sports-and-bar` into Vercel. The project is a standard Next.js app; keep the detected Next.js framework and default build settings.
2. Add these environment variables to the Vercel project for each environment:
   - `MONGODB_URI`: a MongoDB Atlas connection string accessible from the deployment.
   - `AUTH_SESSION_SECRET`: a unique, random secret with at least 32 characters.
   - `SETUP_KEY`: a unique, one-time setup key with at least 32 characters. Keep it private and remove/rotate it after owner setup.
3. Ensure the MongoDB Atlas network rules permit the Vercel deployment to connect. Avoid committing `.env.local` or production credentials.
4. Deploy and verify the sign-in page, then use the one-time setup key to create the first owner account.

## Implementation status

The application includes database-backed APIs, session authentication, role-based authorization,
MongoDB persistence, POS workflows, inventory, sales, expenses, staff, reporting and setup.
Configure the variables in `.env.local` (see `.env.example`) before starting the application.
