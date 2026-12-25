# Trustbank demonstration workspace

A static financial analytics workspace using fictional data. The root page includes an overview, customer account directory, transaction history, flagged activity and a customer summary selector. CSV analysis is available at csv.html. Review notes last only for the current page session.

This project does not include authentication, payment execution, persistent accounts, document storage or a banking backend. It is not a production banking application.

## Vercel

Choose the Other framework preset, leave the build command empty and serve the project root as the output directory. Include index.html, workspace.css, workspace.mjs, demo-data.mjs, core.mjs, csv.html, styles.css, ui.mjs and sample.csv in the repository. Redeploy after committing changes.

## Offline CLI

With Node.js 20 or later, run

    node --test analysis.test.mjs
    node analysis.mjs sample.csv reports

The CLI writes summary.json, report.json, flagged.csv, normal.csv and full.csv.

## CSV format

Required columns are Transaction_ID, Sender_Account_Number, Receiver_UPI_ID, Amount, Transaction_Date, Transaction_Time and Transaction_Status. Additional columns are retained. Dates use YYYY-MM-DD and times use HH:mm or HH:mm:ss in India Standard Time. Amounts are positive rupee values with up to two decimal places. Success and Successful identify successful transactions. Duplicate IDs and invalid required values stop analysis.

R1 flags successful transactions strictly above ₹10,000. R2 flags both members of each consecutive successful pair for the same sender and recipient when the elapsed time is at most five minutes and the total is strictly above ₹14,000. Equal timestamps use CSV row order. A transaction can match both rules. Photographs are marked unavailable.

The browser processes CSV files locally. Thresholds can be adjusted in the interface or passed to analyzeCsv as highValue, pairValue and minutes.
