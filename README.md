# Trustbank transaction analysis

## Browser interface and Vercel

The root index.html provides a responsive, static CSV analysis interface. The browser runs the same core rules as the CLI. Files are processed locally in the browser and are not uploaded to a server.

For local preview, serve this directory with any static HTTP server. For Vercel, deploy this directory as a static project with the Other framework preset, no build command and the project root as the output directory. Ensure index.html, styles.css, ui.mjs, core.mjs and sample.csv are included in the deployed repository. Redeploy after committing these files.

This standalone offline module analyses fictional transaction CSV files. It does not connect to a bank or process payments. It is a partial deliverable and does not include the requested banking portals, authentication, database, camera or deployment integration.

## Run

Install Node.js 20 or later, then run from this directory.

```powershell
node --test analysis.test.mjs
node analysis.mjs sample.csv reports
```

The command writes summary.json, report.json, flagged.csv, normal.csv and full.csv to the output directory. Normal results include successful, unflagged transactions only. Full results also include failed records.

## Input and rules

The CSV must include Transaction_ID, Sender_Account_Number, Receiver_UPI_ID, Amount, Transaction_Date, Transaction_Time and Transaction_Status. Additional columns are retained. Dates use YYYY-MM-DD and times use HH:mm or HH:mm:ss in India Standard Time. Amounts are positive rupee values with up to two decimal places. Success and Successful identify successful transactions, case-insensitively. Duplicate IDs and invalid required values stop the analysis.

R1 flags successful transactions strictly above ₹10,000. R2 flags both members of each consecutive successful pair for the same sender and recipient when the elapsed time is at most five minutes and the total is strictly above ₹14,000. Equal timestamps are ordered by CSV row order. A transaction can receive both flags. The exported pair count counts each adjacent pair once. Photographs are always marked unavailable.

The exported analyzeCsv function accepts highValue and pairValue as decimal strings and minutes as a positive number for alternate analytical thresholds.
