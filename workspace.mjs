import { accounts, transactions } from './demo-data.mjs';
const $ = id => document.getElementById(id);
const displayText = value => {
  const element = document.createElement('span');
  element.textContent = String(value);
  return element.innerHTML;
};
const money = n => new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR', maximumFractionDigits:0 }).format(n);
const titles = { overview:'Overview', accounts:'Customer accounts', create:'Create account', transactions:'Transaction history', flags:'Flagged activity', customer:'Customer dashboard' };
const successful = r => r.Transaction_Status === 'Success';
const flagged = transactions.filter(r => r.Fraud_Rules);
const notes = new Map();
let page = 'overview', selected = accounts[0].id;
const intro = (tag, title, description) => `<div class="eyebrow">${tag}</div><h1>${title}</h1><p class="lead">${description}</p>`;
function metrics(items) {
  return `<div class="metrics">${items.map(([label, value, alert]) => `<div class="card"><span>${label}</span><strong class="${alert ? 'red' : ''}">${value}</strong></div>`).join('')}</div>`;
}
function chart() {
  const days = [...new Set(transactions.map(r => r.Transaction_Date))].sort();
  const counts = days.map(d => transactions.filter(r => r.Transaction_Date === d).length);
  const max = Math.max(...counts, 1);
  const points = counts.map((n,i) => [36 + i * 408 / Math.max(1, counts.length-1), 132 - n * 104 / max]);
  return `<svg class="chart" viewBox="0 0 480 165" role="img" aria-label="Daily transaction counts">
    ${[28,63,98,132].map(y => `<line x1="36" y1="${y}" x2="444" y2="${y}" stroke="#e0e8f3"/>`).join('')}
    <path d="M ${points[0][0]} 132 L ${points.map(p => p.join(' ')).join(' L ')} L ${points.at(-1)[0]} 132 Z" fill="#dbeafe"/>
    <polyline points="${points.map(p => p.join(',')).join(' ')}" fill="none" stroke="#2563eb" stroke-width="3" stroke-linejoin="round"/>
    ${points.map(([x,y],i) => `<circle cx="${x}" cy="${y}" r="4" fill="#2563eb"><title>${days[i]} · ${counts[i]} transactions</title></circle><text x="${x}" y="153" text-anchor="middle" font-size="10" fill="#61718a">${days[i].slice(5)}</text>`).join('')}
  </svg>`;
}
function table(rows, mode = 'transactions') {
  const isAccount = mode === 'accounts';
  const headers = isAccount ? ['Customer','Account','UPI ID','Type','Status'] : ['Transaction','Sender','Recipient','Amount','Date','Status','Rules',''];
  const body = rows.map(r => {
    if (isAccount) return `<tr><td>${displayText(r.name)}<div class="muted">${r.id}</div></td><td>${r.number}</td><td>${r.upi}</td><td>${r.type}</td><td><span class="pill ${r.status === 'Active' ? '' : 'other'}">${r.status}</span></td></tr>`;
    return `<tr><td>${r.Transaction_ID}</td><td>${r.Sender_Name}</td><td>${r.Receiver_Name}</td><td>${money(Number(r.Amount))}</td><td>${r.Transaction_Date} ${r.Transaction_Time.slice(0,5)}</td><td><span class="pill ${successful(r) ? '' : 'other'}">${r.Transaction_Status}</span></td><td><span class="pill ${r.Fraud_Rules ? 'flag' : 'other'}">${r.Fraud_Rules || '—'}</span></td><td><button data-detail="${r.Transaction_ID}">Details</button></td></tr>`;
  }).join('');
  return `<div class="tablewrap"><table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body || `<tr><td colspan="${headers.length}">No matching records.</td></tr>`}</tbody></table></div>`;
}
function overview() {
  const total = transactions.filter(successful).reduce((s,r) => s + Number(r.Amount),0);
  const r1 = flagged.filter(r => r.Fraud_Rules.includes('R1')).length;
  const r2 = flagged.filter(r => r.Fraud_Rules.includes('R2')).length;
  $('view').innerHTML = intro('BANKER WORKSPACE','Banking overview','A consolidated view of accounts, transaction activity and flagged patterns.') +
    `<div class="hero"><div class="eyebrow">TRUSTBANK INTELLIGENCE</div><h2>Transaction monitoring</h2><p>Explore the fictional banking dataset and review recent activity.</p></div>` +
    metrics([['Registered customers',accounts.length],['Active accounts',accounts.filter(a => a.status === 'Active').length],['Transactions',transactions.length],['Successful value',money(total)],['Flagged records',flagged.length,true]]) +
    `<div class="grid"><section class="panel"><h2>Daily transaction volume</h2><p class="sub">Records per day · December 2026</p>${chart()}</section>
    <section class="panel"><h2>Rule distribution</h2><p class="sub">A record may match both rules.</p>
    ${[['High value · R1',r1,'warn'],['Consecutive pair · R2',r2,'amber']].map(([label,n,cls]) => `<div class="barrow"><div class="barlabel"><span>${label}</span><b>${n}</b></div><div class="track"><div class="fill ${cls}" style="width:${100*n/Math.max(r1,r2,1)}%"></div></div></div>`).join('')}</section></div>
    <section class="panel"><h2>Recent transactions</h2><p class="sub">Latest activity in the demonstration ledger</p>${table(transactions.slice(0,6))}<p><a class="action" href="#transactions">View all transactions →</a></p></section>`;
}
function directory() {
  const isAccount = page === 'accounts', isFlag = page === 'flags';
  const data = isAccount ? accounts : isFlag ? flagged : transactions;
  $('view').innerHTML = intro('BANKER WORKSPACE',titles[page],isAccount ? 'Browse the fictional customer account directory.' : isFlag ? 'Review transactions matching the configured financial thresholds.' : 'Browse the complete demonstration transaction ledger.') +
    `<section class="panel"><div class="toolbar"><input id="query" placeholder="Search records" aria-label="Search records"><select id="filter" aria-label="Filter records"><option value="">All records</option>${(isAccount ? ['Active','Inactive','Frozen'] : isFlag ? ['R1','R2'] : ['Success','Failed']).map(s => `<option>${s}</option>`).join('')}</select></div><div id="list"></div><p id="listcount" class="muted"></p></section>`;
  function update() {
    const q = $('query').value.toLowerCase(), f = $('filter').value;
    const rows = data.filter(r => Object.values(r).join(' ').toLowerCase().includes(q) &&
      (!f || (isAccount ? r.status === f : isFlag ? r.Fraud_Rules.includes(f) : r.Transaction_Status === f)));
    $('list').innerHTML = table(rows,isAccount ? 'accounts' : 'transactions');
    $('listcount').textContent = rows.length + ' records';
  }
  $('query').addEventListener('input',update); $('filter').addEventListener('change',update); update();
}
function customer() {
  const a = accounts.find(x => x.id === selected) || accounts[0];
  const sent = transactions.filter(r => successful(r) && r.Sender_Account_Number === a.number);
  const received = transactions.filter(r => successful(r) && r.Receiver_UPI_ID === a.upi);
  const sum = rows => rows.reduce((s,r) => s + Number(r.Amount),0);
  const activity = transactions.filter(r => r.Sender_Account_Number === a.number || r.Receiver_UPI_ID === a.upi);
  $('view').innerHTML = intro('CUSTOMER WORKSPACE','Customer dashboard','Explore a fictional customer’s account summary and transaction activity.') +
    `<div class="toolbar"><label for="customerSelect">Demo customer</label><select id="customerSelect">${accounts.map(x => `<option value="${x.id}" ${x.id === a.id ? 'selected' : ''}>${displayText(x.name)}</option>`).join('')}</select></div>
    <div class="hero"><div class="eyebrow">ACCOUNT SUMMARY</div><h2>${displayText(a.name)}</h2><p>${a.type} · Account •••• ${a.number.slice(-4)} · ${a.upi}</p></div>` +
    metrics([['Demo balance',money(a.balance)],['Money sent',money(sum(sent))],['Money received',money(sum(received))],['Account status',a.status]]) +
    `<section class="panel"><h2>Account activity</h2>${table(activity)}</section>`;
  $('customerSelect').addEventListener('change',e => { selected = e.target.value; customer(); });
}
function createAccount() {
  $('view').innerHTML = intro('BANKER WORKSPACE','Create account','Enter fictional customer details to add a record to the demo directory.') +
    `<section class="panel">
      <p class="sub">Demo records last until the page is refreshed. Do not enter real personal information.</p>
      <form id="accountForm">
        <h2>Personal information</h2>
        <div class="formgrid">
          <label>Full name<input name="name" required maxlength="80" placeholder="e.g. Priya Demo"></label>
          <label>Email address<input name="email" type="email" required placeholder="priya@example.test"></label>
          <label>Mobile number<input name="mobile" type="tel" pattern="[0-9]{10}" title="Enter 10 digits" required placeholder="10-digit demo number"></label>
          <label>Date of birth<input name="dob" type="date" required max="${new Date().toISOString().slice(0,10)}"></label>
          <label>Residential address<input name="address" required maxlength="200"></label>
          <label>Nominee name<input name="nominee" required maxlength="80"></label>
          <label>Nominee relationship<input name="relationship" required maxlength="50"></label>
        </div>
        <h2 class="formheading">Account information</h2>
        <div class="formgrid">
          <label>Account type<select name="type"><option>Savings</option><option>Current</option></select></label>
          <label>Demo opening balance (₹)<input name="balance" type="number" min="0" max="100000000" step="0.01" value="0" required></label>
          <label>Account status<select name="status"><option>Active</option><option>Inactive</option><option>Frozen</option></select></label>
        </div>
        <p class="muted">The demo assigns an account number and UPI-style identifier automatically.</p>
        <div class="toolbar"><button type="submit" class="primary">Create demo account</button><button type="reset">Reset</button><a class="action" href="#accounts">Cancel</a></div>
        <p id="formMessage" role="status"></p>
      </form>
    </section>`;
  $('accountForm').addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    if (accounts.some(a => a.email === String(f.get('email')).trim().toLowerCase() || a.mobile === f.get('mobile'))) {
      $('formMessage').textContent = 'That email or mobile number already exists in this demo session.';
      return;
    }
    const n = accounts.length + 1;
    const account = {
      id:'C' + String(n).padStart(3,'0'), name:String(f.get('name')).trim(),
      number:String(100000 + n), upi:'customer' + n + '@demo',
      type:f.get('type'), status:f.get('status'), balance:Number(f.get('balance')),
      email:String(f.get('email')).trim().toLowerCase(), mobile:f.get('mobile'),
      dob:f.get('dob'), address:f.get('address'), nominee:f.get('nominee'), relationship:f.get('relationship'),
      opened:new Date().toISOString().slice(0,10)
    };
    accounts.push(account);
    e.currentTarget.reset();
    $('formMessage').textContent = 'Demo account created. Account ' + account.number + ' · ' + account.upi;
    $('notice').textContent = 'Customer added to the demo directory.';
  });
}
function detail(id) {
  const r = transactions.find(t => t.Transaction_ID === id); if (!r) return;
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<h2>Transaction ${r.Transaction_ID}</h2><p>${r.Sender_Name} → ${r.Receiver_Name}</p><p><b>${money(Number(r.Amount))}</b> · ${r.Transaction_Date} ${r.Transaction_Time}</p><p>Rules: ${r.Fraud_Rules || 'None'}</p><p>Photographs: Not available</p><label>Demo review remarks<textarea id="remarks" placeholder="Add a session note"></textarea></label><div class="toolbar"><button id="saveNote">Save note</button><button id="closeDetail">Close</button></div>`;
  document.body.append(dialog);
  dialog.querySelector('#remarks').value = notes.get(id) || '';
  dialog.querySelector('#saveNote').onclick = () => { notes.set(id,dialog.querySelector('#remarks').value); dialog.close(); $('notice').textContent = 'Review note saved for this browser session.'; };
  dialog.querySelector('#closeDetail').onclick = () => dialog.close();
  dialog.addEventListener('close',() => dialog.remove(),{once:true}); dialog.showModal();
}
document.addEventListener('click',e => { const button = e.target.closest('[data-detail]'); if (button) detail(button.dataset.detail); });
function navigate() {
  const hash = location.hash.slice(1);
  page = Object.hasOwn(titles,hash) ? hash : 'overview';
  $('crumb').textContent = titles[page]; $('notice').textContent = '';
  document.querySelectorAll('[data-page]').forEach(a => { a.classList.toggle('active',a.dataset.page === page); if (a.dataset.page === page) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  if (page === 'overview') overview(); else if (page === 'customer') customer(); else if (page === 'create') createAccount(); else directory();
}
window.addEventListener('hashchange',navigate); navigate();
