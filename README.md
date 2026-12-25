# Trustbank demonstration workspace

A static financial analytics workspace using fictional data. The landing page links to the banker and customer workspaces. Banker views include an overview, account entry and directory, transaction history, flagged activity, analytics and CSV analysis. The customer view provides a fictional account summary and activity selector. Demo account entries and review notes are stored in browser session storage when available.

The account-entry form includes optional consent-based webcam capture for a demo profile photo. Confirmed photos appear in the account details in the same browser session. Camera access requires HTTPS or localhost. Photos are not uploaded to a server, and browser storage limits may prevent a session from being saved.

This project does not include authentication, payment execution, server-persistent accounts, document storage or a banking backend. It is not a production banking application. Use fictional data only.

## Vercel

The included vercel.json builds static assets into dist. Import the repository into Vercel with the project root selected and the Other framework preset. The build command is npm run build and the output directory is dist. Redeploy after committing changes.

## Local preview

With Node.js 20 or later, run npm start and open http://localhost:3000. Run npm run build to create the deployable static files.

## Offline CLI

With Node.js 20 or later, run

    node --test analysis.test.mjs
    node analysis.mjs sample.csv reports

The CLI writes summary.json, report.json, flagged.csv, normal.csv and full.csv.

## CSV format

Required columns are Transaction_ID, Sender_Account_Number, Receiver_UPI_ID, Amount, Transaction_Date, Transaction_Time and Transaction_Status. Additional columns are retained. Dates use YYYY-MM-DD and times use HH:mm or HH:mm:ss in India Standard Time. Amounts are positive rupee values with up to two decimal places. Success and Successful identify successful transactions. Duplicate IDs and invalid required values stop analysis.

R1 flags successful transactions strictly above ₹10,000. R2 flags both members of each consecutive successful pair for the same sender and recipient when the elapsed time is at most five minutes and the total is strictly above ₹14,000. Equal timestamps use CSV row order. A transaction can match both rules. Photographs are marked unavailable.

The browser processes CSV files locally. Thresholds can be adjusted in the interface or passed to analyzeCsv as highValue, pairValue and minutes.
