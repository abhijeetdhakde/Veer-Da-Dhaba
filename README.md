# Restaurant Management & QR Ordering System

This starter project uses **Google Apps Script + Google Sheets**. Apps Script serves the website and handles database operations, so the browser does not need direct access to your Sheet.

## Included
- Customer QR entry with table identification, menu, cart, order placement, order tracking, waiter/help requests and feedback.
- Receptionist login: confirm orders, manage tables, edit menu, staff chat and payment status.
- Kitchen login: live order board, start preparation and mark orders ready.
- Owner login: staff-wide view, orders, tables, requests, menu and basic business settings.
- Google Sheets tabs are created by `setupRestaurant()`.

## Install
1. Create a new Google Sheet for the restaurant.
2. Open **Extensions → Apps Script**.
3. Replace the default script with `Code.gs` from this package.
4. Add an HTML file named **Index** and paste `Index.html`.
5. Save. Select `setupRestaurant` in the function dropdown and click **Run**. Approve permissions.
6. In the spreadsheet, populate the `Menu` tab. Columns: `itemId, name, category, description, price, available`. Use unique IDs and TRUE/FALSE for availability.
7. In `Users`, change the default passwords immediately. Default usernames are `owner`, `reception`, `kitchen`; initial password is `ChangeMe123!`.
8. In Apps Script, choose **Deploy → New deployment → Web app**. Execute as **Me**. Set access according to your operational needs (typically anyone for customer QR access). Deploy and copy the URL.
9. Create one QR code per table using this URL plus `?t=TABLE_QR_TOKEN`. Copy each table's `qrToken` from the `Tables` sheet. Example: `YOUR_WEB_APP_URL?t=PASTE_TOKEN_HERE`.

## Important setup notes
- Add real menu items before taking orders.
- The starter has basic cash/UPI payment status recording. It does **not** process payments or verify UPI transactions. Staff must verify payment and mark it Paid.
- Customer order tracking currently uses an order ID and page refresh. For a production launch, add a customer order lookup/session link and proper push notifications.
- Apps Script cache sessions expire after six hours. The included password hashing is a starter-level implementation, not a substitute for a security review.
- Do not publish the Sheet itself. Only the Apps Script web app should access it.
- Protect the Users and Settings tabs and restrict Sheet editor access to trusted owners.
- This is a starter implementation. Test all roles, QR links, permissions, peak order volume and recovery/backup before using it for live business.
