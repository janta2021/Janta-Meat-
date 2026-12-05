# Janta Meat

A mobile-friendly wholesale order dashboard built with React, Vite and Supabase.

## Features in this starter
- Staff sign-in using Supabase Auth
- Shared orders across signed-in phones
- Customer, phone, delivery area and delivery date
- Multiple products per order and order totals
- Packed, delivered and invoice status checkboxes
- Search and status filters
- Share order text using the phone share sheet (WhatsApp can be selected)
- Paste WhatsApp order text into a new order's notes
- Customer list based on saved orders

## 1. Supabase database

In your Supabase project, open **SQL Editor → New query**. Review the SQL in `supabase/schema.sql` and run it. It creates the `orders` and `order_items` tables and policies. It does not delete existing tables.

Staff must already exist under **Authentication → Users**. The app signs in using their email and password. Staff need to be authenticated to see the shared orders.

## 2. Environment variables

Create a file named `.env` in the project root (same folder as package.json) with:

```env
VITE_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```

Find these in Supabase: **Project Settings → API** (Project URL and anon/public key). Do not use the service_role/secret key. Do not upload `.env` to GitHub.

For Netlify, add the same two variables in **Site configuration → Environment variables** before deploying.

## 3. Run locally

```bash
npm install
npm run dev
```

## 4. Publish with Netlify

1. Push this project to your GitHub repository.
2. In Netlify, choose **Add new project → Import an existing project**.
3. Connect GitHub and select `janta-meat`.
4. Build command: `npm run build`
5. Publish directory: `dist`
6. Add the two environment variables above and deploy.

## Important

- The app is designed for the Supabase schema in `supabase/schema.sql`. If you already created tables with different names/columns, compare before running the SQL and contact us with the SQL Editor result rather than deleting anything.
- Five delivery-area labels are starter values and can be adjusted in `src/App.jsx`.
- The WhatsApp import feature currently pastes message text into the order notes; it does not automatically understand every WhatsApp message. Check the customer and product details before saving.
- This project does not store invoice PDFs yet. The invoice checkbox records whether an invoice has been issued.
- Configure Supabase Auth URL settings with your final Netlify site URL after deployment.
