import { mountQrReader } from './qr-reader.mjs';
import { download } from './downloads.mjs';
import { mountProfileCamera } from './profile-camera.mjs';
import { saveTransactionPhoto } from './transaction-photos.mjs';

export function parseUpiLink(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Enter a valid UPI link.'); }
  if (url.protocol !== 'upi:' || url.hostname.toLowerCase() !== 'pay' || !url.searchParams.get('pa'))
    throw new Error('The link must contain a UPI recipient address.');
  return { recipient:url.searchParams.get('pa').trim(), amount:url.searchParams.get('am') || '' };
}
export function mountPaymentSimulator(root, accounts, onRecord, initialSender) {
  let qr = null, child = null, photoCamera = null;
  function dispose() {
    qr?.dispose(); qr = null; photoCamera?.dispose(); photoCamera = null;
    child?.dispose(); child = null;
  }
  const $ = id => root.querySelector('#' + id);
  root.innerHTML = `<div class="eyebrow">CUSTOMER WORKSPACE</div><h1>Send Money Simulator</h1>
    <p class="lead">Create a simulated transaction for financial analysis. No funds are transferred.</p>
    <section class="panel"><h2>Transaction details</h2>
      <form id="simForm">
        <div class="formgrid">
          <label>Sender account<select id="simSender" required></select></label>
          <label>Payment method<select id="simMethod"><option value="mobile">Mobile number</option><option value="account">Account number</option><option value="upi">UPI ID</option><option value="qr">Scan QR</option></select></label>
        </div>
        <div id="recipientField"><label>Recipient <input id="simRecipient" required></label></div>
        <div id="qrField" hidden></div>
        <div class="formgrid formheading">
          <label>Amount (₹)<input id="simAmount" type="number" min="0.01" max="100000000" step="0.01" required></label>
          <label>Description<input id="simDescription" maxlength="120" placeholder="Optional"></label>
        </div>
        <p id="simMessage" role="status" class="muted"></p>
        <button class="primary" type="submit">Review transaction</button>
      </form>
      <div id="simReview" hidden></div>
    </section>`;
  const sender = $('simSender'), method = $('simMethod'), recipient = $('simRecipient'), amount = $('simAmount');
  for (const a of accounts) { const option = document.createElement('option'); option.value = a.id; option.textContent = a.name + ' · ' + a.number; sender.append(option); }
  if (accounts.some(a => a.id === initialSender)) sender.value = initialSender;
  if (accounts.length < 2) {
    $('simForm').hidden = true; $('simMessage').textContent = 'Create at least two accounts before simulating a transaction.';
    $('simMessage').hidden = false;
    root.querySelector('.panel').append($('simMessage'));
    return { dispose };
  }
  function changeMethod() {
    dispose(); recipient.value = ''; $('simMessage').textContent = '';
    const scanning = method.value === 'qr';
    $('recipientField').hidden = scanning; recipient.required = !scanning; $('qrField').hidden = !scanning;
    if (scanning) {
      qr = mountQrReader($('qrField'), value => {
        const parsed = parseUpiLink(value); recipient.value = parsed.recipient;
        if (parsed.amount) amount.value = parsed.amount;
      });
    } else recipient.placeholder = method.value === 'mobile' ? 'Registered mobile number' : method.value === 'account' ? 'Account number' : 'UPI ID';
  }
  function resolveRecipient() {
    const value = recipient.value.trim();
    const field = method.value === 'mobile' ? 'mobile' : method.value === 'account' ? 'number' : 'upi';
    return accounts.find(a => String(a[field] || '').toLowerCase() === value.toLowerCase());
  }
  method.onchange = changeMethod; changeMethod();
  $('simForm').onsubmit = e => {
    e.preventDefault();
    const from = accounts.find(a => a.id === sender.value), to = resolveRecipient();
    if (!from || !to || from.id === to.id) {
      $('simMessage').textContent = 'Enter another registered account as the recipient.'; return;
    }
    if (from.status !== 'Active' || to.status !== 'Active') {
      $('simMessage').textContent = 'Both accounts must be active for this simulation.'; return;
    }
    if (!amount.value || !amount.checkValidity() || Number(amount.value) <= 0) {
      $('simMessage').textContent = 'Enter a positive amount with up to two decimal places.'; return;
    }
    dispose();
    $('simForm').hidden = true; const review = $('simReview'); review.hidden = false;
    review.innerHTML = '<h2>Review transaction</h2><p id="reviewText"></p><p class="muted">Confirming creates a simulation record only.</p><div class="toolbar"><button id="confirmSim" class="primary">Confirm simulation</button><button id="editSim">Back</button></div><p id="reviewStatus" role="status"></p>';
    $('reviewText').textContent = from.name + ' → ' + to.name + ' · ₹' + Number(amount.value).toLocaleString('en-IN', {minimumFractionDigits:2});
    $('editSim').onclick = () => { review.hidden = true; $('simForm').hidden = false; if (method.value === 'qr') changeMethod(); };
    $('confirmSim').onclick = () => {
      $('confirmSim').disabled = true;
      try {
        const record = onRecord(from,to,amount.value,$('simDescription').value);
        review.innerHTML = '<h2>Simulation receipt</h2><p id="receiptText"></p><div class="toolbar"><button id="receiptDownload">Download receipt</button><button id="newSim" class="primary">New simulation</button></div>';
        const receipt = ['SIMULATED TRANSACTION', 'Reference: ' + record.Transaction_ID, 'From: ' + from.name,
          'To: ' + to.name, 'Amount: INR ' + amount.value, 'Date: ' + record.Transaction_Date,
          'Time: ' + record.Transaction_Time, 'Rules: ' + (record.Fraud_Rules || 'None'), 'No funds were transferred.'].join('\n');
        $('receiptText').textContent = receipt.replaceAll('\n',' · ');
        $('receiptDownload').onclick = () => download(record.Transaction_ID + '.txt',receipt,'text/plain');
        $('newSim').onclick = () => { dispose(); child = mountPaymentSimulator(root,accounts,onRecord,from.id); };
        if (record.Fraud_Rules) {
          const section = document.createElement('section');
          section.className = 'panel formheading';
          section.innerHTML = '<h2>Flagged transaction review</h2><p>This simulation was flagged for review. You may choose to attach a photograph to its review record in this browser tab.</p><button type="button" class="primary" id="startReviewPhoto">Add photo with consent</button><div id="reviewCamera"></div><p id="reviewPhotoStatus" role="status" class="muted"></p>';
          review.append(section);
          const start = $('startReviewPhoto'), cameraRoot = $('reviewCamera'), status = $('reviewPhotoStatus');
          start.onclick = () => {
            start.hidden = true;
            photoCamera = mountProfileCamera(cameraRoot, { transaction:true });
            const actions = document.createElement('div'); actions.className = 'toolbar';
            const send = document.createElement('button'); send.type = 'button'; send.className = 'primary'; send.textContent = 'Send photo for review';
            const cancel = document.createElement('button'); cancel.type = 'button'; cancel.textContent = 'Continue without photo';
            actions.append(send, cancel); section.append(actions);
            cancel.onclick = () => {
              photoCamera?.dispose(); photoCamera = null;
              cameraRoot.replaceChildren(); actions.remove(); start.hidden = false;
              status.textContent = 'Photo capture canceled.';
            };
            send.onclick = () => {
              const photo = photoCamera.getPhoto(), consentAt = photoCamera.getConsentAt();
              if (!photo.photo || !consentAt) {
                status.textContent = 'Give consent, capture and confirm the photo before sending it for review.'; return;
              }
              try {
                saveTransactionPhoto(sessionStorage, record.Transaction_ID, photo, consentAt);
                photoCamera.dispose(); photoCamera = null;
                cameraRoot.replaceChildren(); actions.remove();
                status.textContent = 'Photo attached to the flagged transaction for review in this browser tab.';
              } catch {
                status.textContent = 'The photo could not be saved. Browser storage may be full or unavailable.';
              }
            };
          };
        }
      } catch (error) { $('reviewStatus').textContent = error.message; $('confirmSim').disabled = false; }
    };
  };
  return { dispose };
}
