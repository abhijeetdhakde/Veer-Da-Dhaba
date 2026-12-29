# Veer Da Dhaba — GitHub Pages + Google Sheets (v2.1)

This project separates the public website from the backend:
- `index.html`, `config.js`: static frontend hosted on GitHub Pages.
- `Code.gs`: Google Apps Script backend.
- Google Sheets: database.

## 1) Create the Google Sheet and backend
1. Create a NEW Google Sheet named `Veer Da Dhaba Database`.
2. Open **Extensions → Apps Script**.
3. Replace the contents of `Code.gs` with this package's `Code.gs`.
4. Save the project.
5. Run `setupRestaurant()` once from the Apps Script editor and authorize it.
6. Confirm these tabs exist: Users, Menu, Tables, Orders, Requests, Messages, Feedback, Settings, AuditLog.
7. In the Settings tab, configure the restaurant's real name, UPI ID, UPI display name, address, phone and applicable tax rate. Update Menu with actual dishes and prices.
8. Change all three starter passwords immediately. Initial staff usernames: `owner`, `reception`, `kitchen`. Initial password for all three: `ChangeMe123!`.
9. Deploy → **New deployment** → type **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone** (required for public QR ordering; availability may depend on your Google account/Workspace policy).
10. Deploy and copy the URL ending in `/exec`. Do not use the `/dev` URL.

## 2) Configure the frontend
1. Open `config.js`.
2. Replace `PASTE_YOUR_GOOGLE_APPS_SCRIPT_WEB_APP_URL_HERE` with the `/exec` URL from the deployment.
3. Save the file.
4. Test the API by opening the `/exec` URL in a browser. It should say the API is running.

## 3) Publish on GitHub Pages
1. Create a GitHub repository named exactly `veer-da-dhaba` (or use another name and adjust the expected URL).
2. Upload `index.html` and `config.js` to the repository root.
3. Open repository **Settings → Pages**.
4. Under Build and deployment choose **Deploy from a branch**.
5. Select branch `main`, folder `/ (root)`, then Save.
6. Wait for GitHub Pages to publish. Your URL will be:
   `https://YOUR-GITHUB-USERNAME.github.io/veer-da-dhaba/`
7. Open the website and test customer and staff flows.

## 4) Table QR codes
The `Tables` tab has a unique `qrToken` for every table. For each table, create a QR code pointing to:
`https://YOUR-GITHUB-USERNAME.github.io/veer-da-dhaba/?t=PASTE_QR_TOKEN`
Replace the token with that table's exact `qrToken`. Print and place the QR code on its table.
The same base website URL (without `?t=`) is used by staff to log in.

## Included capabilities
- Customer: bilingual menu, cart, dine-in/table QR and takeaway order placement, order tracking, waiter/help requests, bill view/print, feedback, UPI intent link when a UPI ID is configured.
- Receptionist: confirm/reject orders, update table states, resolve service requests, add/edit menu items, record cash/UPI payment status, chat with kitchen.
- Kitchen: active order board, mark preparing and ready, receptionist-kitchen chat.
- Owner: overview metrics, restaurant settings, staff account creation, recent orders and feedback.
- Apps Script database tabs and audit log.

## Critical security and production notes — read before using with customers
**This is a functional starter, not a security-audited enterprise POS.** It needs real-world testing and a security review before production use.

1. This static GitHub Pages integration uses JSONP requests to Apps Script so a browser can read the response cross-origin. JSONP uses GET requests, including for some write operations. This is a compatibility compromise, not the preferred architecture for a high-risk payment or POS system. For a hardened production deployment, put a proper HTTPS API gateway/server in front of Apps Script or use a backend with CORS and POST support.
2. Never put a Google service-account key, private API key, or spreadsheet editor credentials in GitHub. `config.js` contains only the public Apps Script web-app URL.
3. Keep the Google Sheet private. Do not publish it to the web. Only trusted owners should have editor access.
4. Apps Script cache sessions expire after six hours. The login implementation uses password hashes and random salts, but it is not a substitute for a security audit, brute-force controls, MFA or a mature identity provider.
5. The public QR token identifies a table; it is not proof of payment or customer identity. Do not put private customer information in QR URLs.
6. UPI is not processed or automatically verified by this website. It opens a UPI payment app where supported; staff must verify receipt in the merchant's bank/UPI app before marking an order paid. Cash is recorded by staff.
7. The bill is a basic customer receipt, not a guarantee of GST-compliant invoicing. Configure taxes and invoice fields with your accountant before issuing tax invoices.
8. Browser order tracking polls while the page remains open. It is not a push notification service.
9. Test concurrent orders, mobile browsers, all four roles, QR tokens, payment reconciliation, sheet permissions, backups, Apps Script quotas and recovery procedures before launch.

## Troubleshooting
- **Backend URL not configured:** check `config.js`; it must contain the deployed `/exec` URL.
- **Script cannot be reached:** redeploy as a Web App, execute as Me, and allow public access if your account permits it.
- **Missing sheet:** run `setupRestaurant()` from Apps Script.
- **Login fails:** check the Users sheet and change the default password after first login.
- **QR opens but table is unknown:** copy the exact `qrToken` from the Tables sheet into the QR URL.
