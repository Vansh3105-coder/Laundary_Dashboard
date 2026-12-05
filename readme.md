# LaundryDesk — Multi-PG Laundry Management SaaS

LaundryDesk is a complete, interactive, multi-PG laundry management web application built for real-world laundry operators managing clothes, customers, PG-specific pricing, billing, payments, and expenses across multiple paying guest (PG) accommodations.

## Key Capabilities

- **Executive Dashboard**: Animated KPI counters, global PG filtering, interactive Chart.js revenue and collection graphs, PG-wise revenue breakdown, pending deliveries, and overdue balance tracking.
- **Multi-PG Management**: Add, edit, inspect, and activate/deactivate PG accommodations with live customer, billing, collection, and outstanding statistics.
- **Customer Management**: Full CRUD, live search, PG and payment-status filtering, sorting, pagination, and detailed customer profile modals with order and payment histories.
- **Laundry Order Management**: Guided order creation workflow (PG -> Customer -> PG-specific pricing rate card with instant calculations), status pipeline (`Received` -> `Washing` -> `Ready` -> `Delivered`), and immutable historical item price snapshots.
- **PG-Specific Pricing**: Independent rate lists per PG with custom clothing categories and active/inactive switches. Updating prices never modifies existing orders.
- **Payment Management**: Full and partial payment recording across Cash, UPI, Bank Transfer, and Other with strict overpayment protection and automatic balance calculation.
- **Expense Management**: Operational expense logging with category breakdowns, monthly totals, and Chart.js distribution visuals.
- **Reports & Analytics**: Daily, weekly, and monthly revenue, net earnings, PG-wise comparisons, customer-wise billing summaries, date-range filtering, and CSV exports.
- **Settings & Persistence**: Business details, INR currency and date formatting, light/dark theme toggle, compact mode, JSON backup/restore, and an isolated `localStorage` data layer (`assets/js/storage.js`) structured for straightforward migration to Supabase.

## How to Run

No build tools, frameworks, or servers are required.

1. Open `index.html` directly in any modern desktop or mobile browser, **or**
2. Open the `laundry-management/` folder in VS Code and start **Live Server**.