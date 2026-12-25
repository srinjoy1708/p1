import { analyzeCsv, toCsv } from './core.mjs';
import { download, downloadCsv } from './downloads.mjs';

const $ = id => document.getElementById(id);
let source = null, result = null, visible = [];
const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
function message(text, error = false) {
  $('message').textContent = text;
  $('message').classList.toggle('error', error);
}
function successful(r) { return ['success', 'successful'].includes(r.Transaction_Status.toLowerCase()); }
function analyse() {
  if (!source) return;
  try {
    result = analyzeCsv(source.text, { highValue: $('high').value, pairValue: $('pair').value, minutes: Number($('minutes').value) });
    const s = result.stats;
    const cards = [
      ['Total records', s.total], ['Successful', s.successful], ['Flagged', s.flagged],
      ['Normal successful', s.normalSuccessful], ['Flagged value', money(s.suspiciousValue)],
      ['Rule 1', s.rule1], ['Rule 2 pairs', s.rule2Pairs], ['Both rules', s.both]
    ];
    $('stats').replaceChildren(...cards.map(([label, value]) => {
      const card = document.createElement('div');
      card.className = 'stat' + (label === 'Flagged' ? ' alert' : '');
      const title = document.createElement('span'), number = document.createElement('strong');
      title.textContent = label; number.textContent = value;
      card.append(title, number); return card;
    }));
    $('filename').textContent = source.name;
    $('results').hidden = false;
    message('Analysis complete. ' + s.total + ' records processed.');
    render();
  } catch (e) {
    result = null; $('results').hidden = true; message(e.message, true);
  }
}
function render() {
  if (!result) return;
  const filter = $('filter').value, query = $('search').value.trim().toLowerCase();
  visible = result.records.filter(r => {
    const match = filter === 'all' || (filter === 'flagged' && r.Fraud_Rules) ||
      (filter === 'normal' && successful(r) && !r.Fraud_Rules) || (filter === 'failed' && !successful(r));
    return match && [r.Transaction_ID, r.Sender_Account_Number, r.Receiver_UPI_ID].some(v => v.toLowerCase().includes(query));
  });
  $('rows').replaceChildren(...visible.map(r => {
    const tr = document.createElement('tr');
    const values = [r.Transaction_ID, r.Sender_Account_Number, r.Receiver_UPI_ID, money(Number(r.Amount)),
      r.Transaction_Date + ' ' + r.Transaction_Time, r.Transaction_Status, r.Fraud_Rules || '—'];
    values.forEach((value, i) => {
      const td = document.createElement('td');
      if (i === 6) {
        const pill = document.createElement('span');
        pill.className = 'pill' + (r.Fraud_Rules ? ' flag' : successful(r) ? '' : ' muted');
        pill.textContent = r.Fraud_Rules || (successful(r) ? 'Normal' : 'Unsuccessful');
        td.append(pill);
      } else td.textContent = value;
      tr.append(td);
    });
    return tr;
  }));
  $('count').textContent = 'Showing ' + visible.length + ' of ' + result.records.length + ' records';
}
async function loadFile(file) {
  if (!file) return;
  if (!file.name.toLowerCase().endsWith('.csv')) { message('Choose a .csv file.', true); return; }
  try {
    source = { name: file.name, text: await file.text() };
    analyse();
  } catch { message('Could not read the file.', true); }
}
$('file').addEventListener('change', e => loadFile(e.target.files[0]));
const drop = $('drop');
for (const type of ['dragenter', 'dragover']) drop.addEventListener(type, e => { e.preventDefault(); drop.classList.add('drag'); });
for (const type of ['dragleave', 'drop']) drop.addEventListener(type, e => { e.preventDefault(); drop.classList.remove('drag'); });
drop.addEventListener('drop', e => loadFile(e.dataTransfer.files[0]));
$('demo').addEventListener('click', async () => {
  try {
    const response = await fetch('./sample.csv');
    if (!response.ok) throw new Error();
    source = { name: 'Sample data', text: await response.text() }; analyse();
  } catch { message('Could not load sample data.', true); }
});
for (const id of ['high', 'pair', 'minutes']) $(id).addEventListener('change', analyse);
$('filter').addEventListener('change', render);
$('search').addEventListener('input', render);
$('export').addEventListener('click', () => {
  if (!result) return;
  downloadCsv('transaction-results.csv', visible, [...result.headers, 'Fraud_Rules', 'Photograph_Status']);
});
for (const [id, name, select] of [
  ['exportFlagged','flagged.csv', rows => rows.filter(r => r.Fraud_Rules)],
  ['exportNormal','normal.csv', rows => rows.filter(r => successful(r) && !r.Fraud_Rules)],
  ['exportFull','full.csv', rows => rows]
]) $(id).onclick = () => {
  if (result) downloadCsv(name, select(result.records), [...result.headers, 'Fraud_Rules', 'Photograph_Status']);
};
$('exportReport').onclick = () => {
  if (result) download('analysis-report.json', JSON.stringify(result, null, 2), 'application/json');
};
