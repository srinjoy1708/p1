# Trustbank workspace

The website starts with no preloaded accounts or transactions. Created accounts appear under Created accounts in the banker workspace. Open Details to see the account information and any confirmed profile photo.

Account entries and review notes use browser session storage when available. Photos remain in the same browser session and are not uploaded to a server. Do not enter real personal information. Camera access requires HTTPS or localhost.

The workspace does not include authentication, payment execution, server-persistent accounts or a banking backend.

The Customer Workspace includes a Send Money Simulator. Create two active accounts first, then choose a recipient by mobile, account number, UPI identifier or QR link. Camera decoding requires a supported browser and HTTPS or localhost. A pasted UPI link is available as a fallback. Confirmed simulations appear in transaction history and financial rule analysis, with a downloadable text receipt. No funds move and balances do not change. Simulation records remain in browser session storage when available.

## Vercel

The included vercel.json builds static assets into dist. Select the project root and Other framework preset. The build command is npm run build and the output directory is dist. Redeploy after committing changes.

## Local preview

With Node.js 20 or later, run npm start and open http://localhost:3000. Run npm run build to create the deployable static files.

## CSV analysis

Download the blank transaction template from the CSV analysis page and add your records. The browser processes files locally. Required columns are Transaction_ID, Sender_Account_Number, Receiver_UPI_ID, Amount, Transaction_Date, Transaction_Time and Transaction_Status.

Dates use YYYY-MM-DD and times use HH:mm or HH:mm:ss in India Standard Time. Amounts are positive rupee values with up to two decimal places. Success and Successful identify successful transactions. Duplicate IDs and invalid required values stop analysis.

R1 flags successful transactions strictly above 10000 rupees. R2 flags consecutive successful pairs for the same sender and recipient within five minutes when their combined value is strictly above 14000 rupees. Equal timestamps use CSV row order. A transaction can match both rules.

## Tests and command line

    node --test analysis.test.mjs
    node analysis.mjs your-transactions.csv reports

The CLI writes summary.json, report.json, flagged.csv, normal.csv and full.csv.
