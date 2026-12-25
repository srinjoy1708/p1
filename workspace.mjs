import { accounts, transactions } from './records.mjs';
import { downloadCsv } from './downloads.mjs';
import { mountProfileCamera } from './profile-camera.mjs';
import { readTransactionPhoto, saveTransactionPhoto, removeTransactionPhoto } from './transaction-photos.mjs';
import { mountPaymentSimulator } from './payment-simulator.mjs';
import { makeSimulation, classifySimulations } from './simulation-records.mjs';
const $ = id => document.getElementById(id);
const displayText = value => {
  const element = document.createElement('span');
  element.textContent = String(value);
  return element.innerHTML;
};
const money = n => new Intl.NumberFormat('en-IN', { style:'currency', currency:'INR', minimumFractionDigits:0, maximumFractionDigits:2 }).format(n);
const titles = { overview:'Overview', accounts:'Customer accounts', created:'Created accounts', create:'Create account', transactions:'Transaction history', flags:'Flagged activity', analytics:'Analytics', balance:'Check balance', send:'Send money', 'customer-transactions':'Check transactions' };
const successful = r => r.Transaction_Status === 'Success';
const flagged = transactions.filter(r => r.Fraud_Rules);
const notes = new Map();
let camera = null;
let simulator = null, simulations = [];
let addedAccounts = [];
try {
  addedAccounts = JSON.parse(sessionStorage.getItem('trustbank-demo-accounts') || '[]');
  if (Array.isArray(addedAccounts)) {
    for (const account of addedAccounts) {
      if (/^customer\d+@demo$/.test(account.upi || '')) account.upi = account.upi.replace(/@demo$/, '@trustbank');
    }
    accounts.push(...addedAccounts);
  }
  else addedAccounts = [];
  for (const [id,note] of JSON.parse(sessionStorage.getItem('trustbank-demo-notes') || '[]')) notes.set(id,note);
} catch { addedAccounts = []; }
try {
  simulations = JSON.parse(sessionStorage.getItem('trustbank-simulations') || '[]');
  if (!Array.isArray(simulations)) simulations = [];
  transactions.push(...classifySimulations(simulations));
  flagged.push(...transactions.filter(r => r.Fraud_Rules));
} catch { simulations = []; }
function previewSimulation(from,to,amount,description) {
  const draft = makeSimulation(from,to,amount,description);
  const classified = classifySimulations([...simulations,draft]);
  return { draft, flagged:!!classified.find(r => r.Transaction_ID === draft.Transaction_ID)?.Fraud_Rules };
}
function recordSimulation(from,to,amount,description,draft) {
  const record = draft || makeSimulation(from,to,amount,description);
  const next = [...simulations,record], classified = classifySimulations(next);
  simulations = next;
  transactions.splice(0,transactions.length,...classified);
  flagged.splice(0,flagged.length,...classified.filter(r => r.Fraud_Rules));
  try { sessionStorage.setItem('trustbank-simulations',JSON.stringify(simulations)); } catch { /* Current page retains the records. */ }
  return classified.find(r => r.Transaction_ID === record.Transaction_ID);
}
function saveSession() {
  try {
    sessionStorage.setItem('trustbank-demo-accounts',JSON.stringify(addedAccounts));
    sessionStorage.setItem('trustbank-demo-notes',JSON.stringify([...notes]));
    return true;
  } catch { return false; }
}
let page = 'overview', selected = accounts[0]?.id;
const intro = (tag, title, description) => `<div class="eyebrow">${tag}</div><h1>${title}</h1><p class="lead">${description}</p>`;
function metrics(items) {
  return `<div class="metrics">${items.map(([label, value, alert]) => `<div class="card"><span>${label}</span><strong class="${alert ? 'red' : ''}">${value}</strong></div>`).join('')}</div>`;
}
function chart() {
  const days = [...new Set(transactions.map(r => r.Transaction_Date))].sort();
  if (!days.length) return '<p class="muted">No transaction activity yet.</p>';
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
function transactionAccountPhoto(r, side) {
  const account = side === 'sender'
    ? accounts.find(a => (r.Sender_Account_Number && a.number === String(r.Sender_Account_Number)) || (r.Sender_UPI_ID && a.upi === r.Sender_UPI_ID) || (r.Sender_Name && a.name === r.Sender_Name))
    : accounts.find(a => (r.Receiver_UPI_ID && a.upi === r.Receiver_UPI_ID) || (r.Receiver_Name && a.name === r.Receiver_Name));
  return account && /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(account.photo || '') ? account : null;
}
function table(rows, mode = 'transactions', showAccountPhotos = false) {
  const isAccount = mode === 'accounts';
  const headers = isAccount ? ['Customer','Account','UPI ID','Type','Status',''] : ['Transaction','Sender','Recipient',...(showAccountPhotos ? ['Profile photos'] : []),'Amount','Date','Status','Rules',''];
  const body = rows.map(r => {
    if (isAccount) return `<tr><td>${displayText(r.name)}<div class="muted">${r.id}</div></td><td>${r.number}</td><td>${r.upi}</td><td>${r.type}</td><td><span class="pill ${r.status === 'Active' ? '' : 'other'}">${r.status}</span></td><td><button data-account="${r.id}">Details</button></td></tr>`;
    const photos = showAccountPhotos ? `<td>${[['Sender',transactionAccountPhoto(r,'sender')],['Recipient',transactionAccountPhoto(r,'recipient')]].map(([label,a]) => a
      ? `<figure class="transaction-profile"><img src="${a.photo}" alt="${label} profile photo for ${displayText(a.name)}"><figcaption>${label}<br>${displayText(a.name)}</figcaption></figure>`
      : `<div class="transaction-profile missing"><span aria-hidden="true">—</span><small>${label}<br>No photo</small></div>`).join('')}</td>` : '';
    return `<tr><td>${displayText(r.Transaction_ID)}</td><td>${displayText(r.Sender_Name)}</td><td>${displayText(r.Receiver_Name)}</td>${photos}<td>${money(Number(r.Amount))}</td><td>${r.Transaction_Date} ${r.Transaction_Time.slice(0,5)}</td><td><span class="pill ${successful(r) ? '' : 'other'}">${r.Transaction_Status}</span></td><td><span class="pill ${r.Fraud_Rules ? 'flag' : 'other'}">${r.Fraud_Rules || '—'}</span></td><td><button data-detail="${r.Transaction_ID}">Details</button></td></tr>`;
  }).join('');
  return `<div class="tablewrap"><table><thead><tr>${headers.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body || `<tr><td colspan="${headers.length}">No matching records.</td></tr>`}</tbody></table></div>`;
}
function overview() {
  const total = transactions.filter(successful).reduce((s,r) => s + Number(r.Amount),0);
  const r1 = flagged.filter(r => r.Fraud_Rules.includes('R1')).length;
  const r2 = flagged.filter(r => r.Fraud_Rules.includes('R2')).length;
  $('view').innerHTML = intro('BANKER WORKSPACE','Banking overview','A consolidated view of accounts, transaction activity and flagged patterns.') +
    `<div class="hero"><div class="eyebrow">TRUSTBANK INTELLIGENCE</div><h2>Transaction monitoring</h2><p>Explore the current workspace and review recent activity.</p></div>` +
    metrics([['Registered customers',accounts.length],['Active accounts',accounts.filter(a => a.status === 'Active').length],['Transactions',transactions.length],['Successful value',money(total)],['Flagged records',flagged.length,true]]) +
    `<div class="grid"><section class="panel"><h2>Daily transaction volume</h2><p class="sub">Records per day · December 2026</p>${chart()}</section>
    <section class="panel"><h2>Rule distribution</h2><p class="sub">A record may match both rules.</p>
    ${[['High value · R1',r1,'warn'],['Consecutive pair · R2',r2,'amber']].map(([label,n,cls]) => `<div class="barrow"><div class="barlabel"><span>${label}</span><b>${n}</b></div><div class="track"><div class="fill ${cls}" style="width:${100*n/Math.max(r1,r2,1)}%"></div></div></div>`).join('')}</section></div>
    <section class="panel"><h2>Recent transactions</h2><p class="sub">Latest activity in the workspace ledger</p>${table(transactions.slice(0,6))}<p><a class="action" href="#transactions">View all transactions →</a></p></section>`;
}
function directory() {
  const isAccount = page === 'accounts' || page === 'created', isFlag = page === 'flags';
  const data = isAccount ? accounts : isFlag ? flagged : transactions;
  $('view').innerHTML = intro('BANKER WORKSPACE',titles[page],page === 'created' ? 'View the accounts created in this browser session and open their full details.' : isAccount ? 'Browse the customer account directory.' : isFlag ? 'Review flagged transactions and compare available sender and recipient account photos.' : page === 'transactions' ? 'Browse the complete ledger and compare available sender and recipient account photos.' : 'Browse the complete workspace transaction ledger.') +
    `<section class="panel"><div class="toolbar"><input id="query" placeholder="Search records" aria-label="Search records"><select id="filter" aria-label="Filter records"><option value="">All records</option>${(isAccount ? ['Active','Inactive','Frozen'] : isFlag ? ['R1','R2'] : ['Success','Failed']).map(s => `<option>${s}</option>`).join('')}</select>
    ${isAccount ? '<a class="action" href="#create">＋ Create account</a>' : '<label>From <input id="from" type="date"></label><label>To <input id="to" type="date"></label><select id="sort" aria-label="Sort by date"><option value="new">Newest first</option><option value="old">Oldest first</option></select>'}
    <button id="exportList">Export filtered CSV ↓</button></div><div id="list"></div>
    <div class="pagination"><span id="listcount" class="muted"></span><div><button id="prev">Previous</button> <button id="next">Next</button></div></div></section>`;
  let current = 0, filtered = [];
  const size = 10;
  function update() {
    const q = $('query').value.toLowerCase(), f = $('filter').value;
    filtered = data.filter(r => Object.values(r).join(' ').toLowerCase().includes(q) &&
      (!f || (isAccount ? r.status === f : isFlag ? r.Fraud_Rules.includes(f) : r.Transaction_Status === f)) &&
      (isAccount || ((!$('from').value || r.Transaction_Date >= $('from').value) && (!$('to').value || r.Transaction_Date <= $('to').value))));
    if (!isAccount && $('sort').value === 'old') filtered.reverse();
    current = Math.min(current, Math.max(0, Math.ceil(filtered.length / size) - 1));
    $('list').innerHTML = !filtered.length && isAccount
      ? '<p>No accounts found. <a class="action" href="#create">Create an account</a></p>'
      : table(filtered.slice(current * size, (current + 1) * size),isAccount ? 'accounts' : 'transactions',page === 'transactions' || page === 'flags');
    $('listcount').textContent = filtered.length ? `Page ${current + 1} of ${Math.ceil(filtered.length / size)} · ${filtered.length} records` : '0 records';
    $('prev').disabled = current === 0; $('next').disabled = (current + 1) * size >= filtered.length;
  }
  const reset = () => { current = 0; update(); };
  $('query').addEventListener('input',reset); $('filter').addEventListener('change',reset);
  if (!isAccount) for (const id of ['from','to','sort']) $(id).addEventListener('change',reset);
  $('prev').onclick = () => { current--; update(); };
  $('next').onclick = () => { current++; update(); };
  $('exportList').onclick = () => {
    const columns = isAccount ? ['id','name','number','upi','type','opened','status','balance'] :
      ['Transaction_ID','Sender_Name','Sender_Account_Number','Sender_UPI_ID','Receiver_Name','Receiver_UPI_ID','Amount','Transaction_Date','Transaction_Time','Transaction_Status','Fraud_Rules'];
    downloadCsv(page + '.csv', filtered, columns);
  };
  update();
}
function accountPicker(id = '') {
  return `<div class="toolbar"><label for="viewAccount">Bank account</label><select id="viewAccount">
    <option value="">Select an account</option>
    ${accounts.map(a => `<option value="${a.id}" ${a.id === id ? 'selected' : ''}>${displayText(a.name)} · •••• ${displayText(a.number.slice(-4))}</option>`).join('')}
    </select></div>`;
}
function bindAccountPicker(render) {
  $('viewAccount').onchange = e => render(e.target.value);
}
function balance(id = '') {
  const a = accounts.find(x => x.id === id);
  $('view').innerHTML = intro('CUSTOMER WORKSPACE','Check balance','Select a bank account to view its balance.') +
    `<section class="panel">${accountPicker(id)}
      ${!accounts.length ? '<p>Ask your bank to create an account.</p>' : ''}
      ${a ? metrics([['Balance',money(a.balance)],['Account status',displayText(a.status)]]) : ''}</section>`;
  bindAccountPicker(balance);
}
function customerTable(rows, account) {
  if (!rows.length) return '<p class="muted">No transactions for this account.</p>';
  return `<div class="tablewrap"><table><thead><tr><th>Transaction</th><th>Direction</th><th>Counterparty</th><th>Amount</th><th>Date</th><th>Status</th></tr></thead><tbody>
    ${rows.map(r => {
      const sent = r.Sender_Account_Number === account.number;
      return `<tr><td>${displayText(r.Transaction_ID)}</td><td>${sent ? 'Sent' : 'Received'}</td>
        <td>${displayText(sent ? r.Receiver_Name : r.Sender_Name)}</td><td>${money(Number(r.Amount))}</td>
        <td>${displayText(r.Transaction_Date)} ${displayText(r.Transaction_Time)}</td><td>${displayText(r.Transaction_Status)}</td></tr>`;
    }).join('')}</tbody></table></div>`;
}
function customerTransactions(id = '') {
  const a = accounts.find(x => x.id === id);
  $('view').innerHTML = intro('CUSTOMER WORKSPACE','Check transactions','Select a bank account to view its sent and received transactions.') +
    `<section class="panel">${accountPicker(id)}</section>`;
  bindAccountPicker(customerTransactions);
  if (!a) {
    if (!accounts.length) $('view').insertAdjacentHTML('beforeend','<section class="panel"><p>Ask your bank to create an account.</p></section>');
    return;
  }
  $('view').insertAdjacentHTML('beforeend', `<section class="panel">
    <div class="toolbar">
      <label>Direction <select id="direction"><option value="all">All</option><option value="sent">Sent</option><option value="received">Received</option></select></label>
      <label>From <input id="historyFrom" type="date"></label><label>To <input id="historyTo" type="date"></label>
      <button id="historyExport">Export CSV ↓</button></div><div id="historyList"></div><p id="historyCount" class="muted"></p>
    </section>`);
  let rows = [];
  function update() {
    const direction = $('direction').value, from = $('historyFrom').value, to = $('historyTo').value;
    rows = transactions.filter(r => {
      const sent = r.Sender_Account_Number === a.number, received = r.Receiver_UPI_ID === a.upi;
      return (sent || received) && (direction === 'all' || (direction === 'sent' ? sent : received)) &&
        (!from || r.Transaction_Date >= from) && (!to || r.Transaction_Date <= to);
    });
    $('historyList').innerHTML = customerTable(rows,a);
    $('historyCount').textContent = rows.length + ' transactions';
    $('historyExport').disabled = !rows.length;
  }
  for (const id of ['direction','historyFrom','historyTo']) $(id).onchange = update;
  $('historyExport').onclick = () => downloadCsv('customer-transactions.csv',rows,
    ['Transaction_ID','Sender_Name','Receiver_Name','Amount','Transaction_Date','Transaction_Time','Transaction_Status']);
  update();
}
function analytics() {
  $('view').innerHTML = intro('BANKER WORKSPACE','Banking analytics','Explore the workspace ledger by date, transaction value and rule distribution.') +
    `<section class="panel"><div class="toolbar"><label>From <input id="aFrom" type="date"></label><label>To <input id="aTo" type="date"></label><button id="aReset">Clear dates</button></div></section><div id="analyticsResults"></div>`;
  function draw() {
    const rows = transactions.filter(r => (!$('aFrom').value || r.Transaction_Date >= $('aFrom').value) && (!$('aTo').value || r.Transaction_Date <= $('aTo').value));
    const good = rows.filter(successful), marked = rows.filter(r => r.Fraud_Rules);
    const sum = list => list.reduce((n,r) => n + Number(r.Amount),0);
    const days = [...new Set(rows.map(r => r.Transaction_Date))].sort();
    const daily = days.map(day => ({ label:day, count:rows.filter(r => r.Transaction_Date === day).length, value:sum(good.filter(r => r.Transaction_Date === day)) }));
    function bars(items, format = n => String(n)) {
      const max = Math.max(1,...items.map(i => i.value));
      return `<div class="chartbars">${items.map(i => `<div><div class="barlabel"><span>${i.label}</span><b>${format(i.value)}</b></div><div class="track"><div class="fill ${i.color || ''}" style="width:${i.value / max * 100}%"></div></div></div>`).join('') || '<p>No records in this period.</p>'}</div>`;
    }
    const r1 = marked.filter(r => r.Fraud_Rules.includes('R1')).length;
    const r2 = marked.filter(r => r.Fraud_Rules.includes('R2')).length;
    const creationDays = [...new Set(accounts.map(a => a.opened))].sort().map(day => ({ label:day, value:accounts.filter(a => a.opened === day).length }));
    $('analyticsResults').innerHTML = metrics([['Records',rows.length],['Successful',good.length],['Successful value',money(sum(good))],['Flagged',marked.length,true]]) +
      `<div class="grid">
       <section class="panel"><h2>Daily transaction volume</h2>${bars(daily.map(d => ({label:d.label,value:d.count})))}</section>
       <section class="panel"><h2>Daily transaction value</h2><p class="sub">Successful transactions</p>${bars(daily.map(d => ({label:d.label,value:d.value})),money)}</section>
       <section class="panel"><h2>Normal vs flagged</h2>${bars([{label:'Normal successful',value:good.length-marked.length},{label:'Flagged',value:marked.length,color:'warn'}])}</section>
       <section class="panel"><h2>Rule distribution</h2><p class="sub">Records can match both rules.</p>${bars([{label:'Rule 1',value:r1,color:'warn'},{label:'Rule 2',value:r2,color:'amber'}])}</section>
       <section class="panel"><h2>Transaction status</h2>${bars([{label:'Success',value:good.length},{label:'Failed',value:rows.length-good.length,color:'amber'}])}</section>
       <section class="panel"><h2>Account creation trends</h2><p class="sub">All accounts</p>${bars(creationDays)}</section>
       <section class="panel"><h2>High-value transactions</h2>${bars(good.filter(r => Number(r.Amount)>10000).map(r => ({label:r.Transaction_ID,value:Number(r.Amount)})),money)}</section>
      </div>`;
  }
  $('aFrom').onchange = draw; $('aTo').onchange = draw;
  $('aReset').onclick = () => { $('aFrom').value = ''; $('aTo').value = ''; draw(); }; draw();
}
function createAccount() {
  $('view').innerHTML = intro('BANKER WORKSPACE','Create account','Enter customer details to add a record to the account directory.') +
    `<section class="panel">
      <p class="sub">Records are kept in this browser tab’s session when storage is available. Do not enter real personal information.</p>
      <form id="accountForm">
        <h2>Personal information</h2>
        <div class="formgrid">
          <label>Full name<input name="name" required maxlength="80" placeholder="Full name"></label>
          <label>Email address<input name="email" type="email" required placeholder="priya@example.test"></label>
          <label>Mobile number<input name="mobile" type="tel" pattern="[0-9]{10}" title="Enter 10 digits" required placeholder="10-digit number"></label>
          <label>Date of birth<input name="dob" type="date" required max="${new Date().toISOString().slice(0,10)}"></label>
          <label>Residential address<input name="address" required maxlength="200"></label>
          <label>Nominee name<input name="nominee" required maxlength="80"></label>
          <label>Nominee relationship<input name="relationship" required maxlength="50"></label>
        </div>
        <h2 class="formheading">Account information</h2>
        <div class="formgrid">
          <label>Account type<select name="type"><option>Savings</option><option>Current</option></select></label>
          <label>Opening balance (₹)<input name="balance" type="number" min="0" max="100000000" step="0.01" value="0" required></label>
          <label>Account status<select name="status"><option>Active</option><option>Inactive</option><option>Frozen</option></select></label>
        </div>
        <section id="photoModule"></section>
        <p class="muted">The workspace assigns an account number and UPI-style identifier automatically.</p>
        <div class="toolbar"><button type="submit" class="primary">Create account</button><button type="reset">Reset</button><a class="action" href="#accounts">Cancel</a></div>
        <p id="formMessage" role="status"></p>
      </form>
    </section>`;
  camera = mountProfileCamera($('photoModule'));
  $('accountForm').addEventListener('reset', () => camera?.reset());
  $('accountForm').addEventListener('submit', e => {
    e.preventDefault();
    if (camera?.pending()) {
      $('formMessage').textContent = 'Confirm the photo or cancel the camera before creating the account.';
      return;
    }
    const f = new FormData(e.currentTarget);
    if (accounts.some(a => a.email === String(f.get('email')).trim().toLowerCase() || a.mobile === f.get('mobile'))) {
      $('formMessage').textContent = 'That email or mobile number already exists in this workspace session.';
      return;
    }
    const n = Math.max(0, ...accounts.map(a => Number(String(a.id).replace(/^C/, '')) || 0)) + 1;
    const account = {
      id:'C' + String(n).padStart(3,'0'), name:String(f.get('name')).trim(),
      number:String(100000 + n), upi:'customer' + n + '@trustbank',
      type:f.get('type'), status:f.get('status'), balance:Number(f.get('balance')),
      email:String(f.get('email')).trim().toLowerCase(), mobile:f.get('mobile'),
      dob:f.get('dob'), address:f.get('address'), nominee:f.get('nominee'), relationship:f.get('relationship'),
      ...camera?.getPhoto(),
      opened:new Date().toISOString().slice(0,10)
    };
    accounts.push(account);
    addedAccounts.push(account);
    const saved = saveSession();
    e.currentTarget.reset();
    $('formMessage').textContent = 'Account created. Account ' + account.number + ' · ' + account.upi + (saved ? '' : ' (page memory only)');
    $('notice').textContent = 'Customer added to the account directory.';
  });
}
function detail(id) {
  const r = transactions.find(t => t.Transaction_ID === id); if (!r) return;
  const dialog = document.createElement('dialog');
  dialog.innerHTML = `<h2>Transaction ${r.Transaction_ID}</h2><p><b>${money(Number(r.Amount))}</b> · ${r.Transaction_Date} ${r.Transaction_Time}</p>
    <div class="detailgrid"><div><small>Sender</small><b>${displayText(r.Sender_Name)}</b>${displayText(r.Sender_UPI_ID)}</div><div><small>Recipient</small><b>${displayText(r.Receiver_Name)}</b>${displayText(r.Receiver_UPI_ID)}</div></div>
    <p>Rules: ${r.Fraud_Rules || 'None'}</p><section id="transactionPhoto"></section><label>Review remarks<textarea id="remarks" placeholder="Add a session note"></textarea></label><div class="toolbar"><button id="saveNote">Save note</button><button id="closeDetail">Close</button></div>`;
  document.body.append(dialog);
  const photoCleanup = r.Fraud_Rules ? mountTransactionPhoto(dialog.querySelector('#transactionPhoto'), id) : () => {};
  dialog.querySelector('#remarks').value = notes.get(id) || '';
  dialog.querySelector('#saveNote').onclick = () => { notes.set(id,dialog.querySelector('#remarks').value); saveSession(); dialog.close(); $('notice').textContent = 'Review note saved for this browser session.'; };
  dialog.querySelector('#closeDetail').onclick = () => dialog.close();
  dialog.addEventListener('close',() => { photoCleanup(); dialog.remove(); },{once:true}); dialog.showModal();
}
function mountTransactionPhoto(root, id) {
  let capture = null;
  function dispose() { capture?.dispose(); capture = null; }
  function render(message = '') {
    dispose();
    root.innerHTML = '<h2 class="formheading">Transaction photograph</h2><p class="muted" role="status"></p><div class="photo-content"></div>';
    const status = root.querySelector('[role="status"]'), content = root.querySelector('.photo-content');
    status.textContent = message;
    let record;
    try { record = readTransactionPhoto(sessionStorage, id); }
    catch { status.textContent = 'Session storage is unavailable. Photos cannot be saved or reviewed.'; return; }
    const button = (label, action) => {
      const b = document.createElement('button'); b.type = 'button'; b.textContent = label;
      b.onclick = action; content.append(b); return b;
    };
    if (record) {
      const figure = document.createElement('figure'), img = document.createElement('img'), caption = document.createElement('figcaption');
      figure.className = 'profile-photo'; img.src = record.photo; img.alt = 'Consented transaction photograph';
      caption.textContent = 'Captured ' + new Date(record.photoCapturedAt).toLocaleString() + ' · Consent recorded ' + new Date(record.consentAt).toLocaleString();
      figure.append(img, caption); content.append(figure);
      button('Remove photograph', () => {
        try { removeTransactionPhoto(sessionStorage, id); render('Photograph removed.'); }
        catch { status.textContent = 'Could not remove the photograph from session storage.'; }
      });
      return;
    }
    if (!message) status.textContent = 'No photograph attached.';
    button('Add photograph with consent', () => {
      content.replaceChildren();
      const cameraRoot = document.createElement('div'); content.append(cameraRoot);
      capture = mountProfileCamera(cameraRoot, { transaction:true });
      const actions = document.createElement('div'); actions.className = 'toolbar'; content.append(actions);
      const save = document.createElement('button'); save.type = 'button'; save.textContent = 'Save photograph'; save.className = 'primary';
      const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Cancel';
      actions.append(save, cancel);
      cancel.onclick = () => render('Photograph capture canceled.');
      save.onclick = () => {
        const photo = capture.getPhoto(), consentAt = capture.getConsentAt();
        if (!photo.photo || !consentAt) { status.textContent = 'Obtain consent, capture and confirm the photo first.'; return; }
        try { saveTransactionPhoto(sessionStorage, id, photo, consentAt); render('Photograph saved for this browser tab’s session.'); }
        catch { status.textContent = 'Could not save the photograph. Browser storage may be full or unavailable.'; }
      };
    });
  }
  render();
  return dispose;
}
function accountDetail(id) {
  const a = accounts.find(x => x.id === id); if (!a) return;
  const dialog = document.createElement('dialog');
  const fields = [['Customer ID',a.id],['Account number',a.number],['UPI identifier',a.upi],['Type',a.type],
    ['Status',a.status],['Opened',a.opened],['Balance',money(a.balance)],['Email',a.email || 'Not provided'],
    ['Mobile',a.mobile || 'Not provided'],['Address',a.address || 'Not provided'],['Date of birth',a.dob || 'Not provided'],
    ['Nominee',a.nominee || 'Not provided'],['Nominee relationship',a.relationship || 'Not provided']];
  dialog.innerHTML = `<h2>${displayText(a.name)}</h2><div class="detailgrid">${fields.map(([k,v]) => `<div><small>${k}</small><b>${displayText(v)}</b></div>`).join('')}</div><div class="toolbar"><button>Close</button></div>`;
  if (a.photo) {
    const figure = document.createElement('figure'), img = document.createElement('img'), caption = document.createElement('figcaption');
    figure.className = 'profile-photo'; img.src = a.photo; img.alt = 'Profile photograph';
    caption.textContent = 'Profile photo · ' + new Date(a.photoCapturedAt).toLocaleString();
    figure.append(img,caption); dialog.querySelector('.toolbar').before(figure);
  }
  document.body.append(dialog);
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.addEventListener('close',() => dialog.remove(),{once:true}); dialog.showModal();
}
document.addEventListener('click',e => {
  const button = e.target.closest('[data-detail]'), account = e.target.closest('[data-account]');
  if (button) detail(button.dataset.detail);
  if (account) accountDetail(account.dataset.account);
});
function navigate() {
  camera?.dispose(); camera = null;
  simulator?.dispose(); simulator = null;
  const hash = location.hash.slice(1);
  const customerWorkspace = document.body.dataset.workspace === 'customer';
  const pages = customerWorkspace ? ['send','balance','customer-transactions'] :
    ['overview','accounts','created','create','transactions','flags','analytics'];
  page = pages.includes(hash) ? hash : pages[0];
  $('crumb').textContent = titles[page]; $('notice').textContent = '';
  document.querySelectorAll('[data-page]').forEach(a => { a.classList.toggle('active',a.dataset.page === page); if (a.dataset.page === page) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current'); });
  if (page === 'overview') overview(); else if (page === 'balance') balance(); else if (page === 'send') simulator = mountPaymentSimulator($('view'),accounts,recordSimulation,selected,previewSimulation); else if (page === 'customer-transactions') customerTransactions(); else if (page === 'create') createAccount(); else if (page === 'analytics') analytics(); else directory();
}
window.addEventListener('hashchange',navigate); navigate();
window.addEventListener('pagehide',() => { camera?.dispose(); simulator?.dispose(); });
