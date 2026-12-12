# 24×7 HIGH — AI-Powered Smart Bar, Lounge & Restaurant Management Platform

> **Tagline:** *"Where Every Hour Becomes an Experience."*

## Project Introduction
**24×7 HIGH** is a full-stack luxury hospitality technology platform built with React, TypeScript, Tailwind CSS, Express, Firebase (Firestore, Authentication, Security Rules), and Google Gemini AI. It unifies:
- **Customer Lounge & Digital Menu** (Alcoholic & Non-Alcoholic beverages, Culinary Menu with dietary & allergen filters, Age 21+ & Licensing Hour compliance, Table Reservations, Events, Loyalty, Reviews).
- **Point of Sale (POS) & Order Lifecycle** (`Placed → Confirmed → Preparing → Ready → Served → Completed`, Cash/UPI/Card/Online Gateway, Tax GST/VAT calculation, PDF Tax Invoices, Refunds, Inventory Stock Deduction).
- **Operations & ERP Suite** (Inventory & Expiry/Wastage tracking, Suppliers & Purchase Orders, Employee Roster & RBAC Role Management, CRM Segments, Finance & P&L Analytics, Marketing Promotions, Venue Compliance Settings).
- **24×7 HIGH – AI Business Intelligence** (Drag-and-drop CSV/Excel/XLSX dataset profiling, descriptive statistics, Pearson correlations, data quality diagnostics, dynamic Gemini-powered ML algorithm ranking, interactive Recharts visualizations, and downloadable PDF executive reports).

---

## Technology Stack
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Recharts, Lucide Icons, jsPDF & jspdf-autotable
- **Data Processing:** PapaParse (CSV), SheetJS `xlsx` (Excel `.xlsx` / `.xls`), custom statistical profiler
- **Backend & Server:** Node.js + Express (`server.ts`) with Vite middleware & Firebase Admin ID token verification
- **Database & Auth:** Firebase Authentication (Google Sign-In + Email/Password + Verification + Reset), Cloud Firestore with hardened security rules (`firestore.rules`)
- **AI Engine:** Google Gemini API (`@google/genai`, server-side `/api/ai/analyze-dataset`)

---

## Firebase Configuration Instructions
1. `firebase-applet-config.json` is provisioned in the project root with your `projectId`, `apiKey`, `authDomain`, and `firestoreDatabaseId`.
2. **Authentication Providers:** Google Sign-In works immediately. To enable Email/Password registration and password reset, open the **Firebase Console → Authentication → Sign-in method** and enable **Email/Password**.
3. **Firestore Security Rules:** The complete role-based security rules are defined in `firestore.rules` (modeled in `firebase-blueprint.json` and audited in `security_spec.md`).
   - New registrations always default to `CUSTOMER`.
   - Privileged roles (`STAFF`, `MANAGER`, `SUPER_ADMIN`) can only be granted by a `SUPER_ADMIN` from **Management → Employees**.
   - PII (`email`, `phone`, `address`, `dob`) is isolated under `/users/{userId}/private/info`.

---

## Gemini API Configuration Instructions
1. Set `GEMINI_API_KEY` in the **Settings → Secrets** panel (or `.env` in local development).
2. All Gemini calls execute exclusively on the server inside `server.ts` (`POST /api/ai/analyze-dataset`) after verifying the caller's Firebase ID token.
3. For large or sensitive datasets, client-side profiling summarizes schema metadata, descriptive statistics, and Pearson correlations with email/phone redaction before calling Gemini.

---

## Firestore Database Structure
All collections are documented in `firebase-blueprint.json`:
- `users`, `users/{userId}/private/info`
- `customers`, `employees`
- `categories`, `beverages`, `food_items`, `products`
- `orders`, `order_items`, `payments`
- `tables`, `reservations`, `events`
- `inventory`, `suppliers`, `purchases`, `expenses`
- `feedback`, `loyalty_points`, `promotions`
- `uploaded_datasets`, `analytics_reports`
- `notifications`, `audit_logs`, `venue_settings`

---

## Local Development & Deployment
```bash
npm install
npm run dev      # Starts Express + Vite on http://localhost:3000
npm run lint     # TypeScript type-checking
npm run build    # Builds frontend into dist/
npm start        # Runs production server (NODE_ENV=production tsx server.ts)
```
