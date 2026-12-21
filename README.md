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

### Resetting shop data

Only do this after taking a database backup. This permanently deletes all documents from the users, products, stock movements, sales, expenses, customers, suppliers, business settings and activity logs collections. It does not drop collections or indexes, or change the database schema. The reset requires MongoDB transaction support (as provided by MongoDB Atlas).

Send a `POST` request to `/api/setup/reset` with JSON containing the configured `SETUP_KEY` and the exact confirmation string:

```json
{
  "setupKey": "<your SETUP_KEY>",
  "confirmation": "RESET ALL DATA"
}
```

After a successful reset, open `/login` and create the replacement owner account using the same setup key. The login page will offer owner setup when no user accounts exist. Once the new owner has been created, remove or rotate `SETUP_KEY`.

## Implementation status

The application includes database-backed APIs, session authentication, role-based authorization,
MongoDB persistence, POS workflows, inventory, sales, expenses, staff, reporting and setup.
Configure the variables in `.env.local` (see `.env.example`) before starting the application.
