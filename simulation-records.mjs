import { analyzeCsv, toCsv } from './core.mjs';
export const columns = ['Transaction_ID','Sender_Name','Sender_Account_Number','Sender_UPI_ID','Receiver_Name',
  'Receiver_UPI_ID','Amount','Transaction_Date','Transaction_Time','Transaction_Status','Description'];
export function makeSimulation(from, to, amount, description, now = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone:'Asia/Kolkata', year:'numeric', month:'2-digit', day:'2-digit',
    hour:'2-digit', minute:'2-digit', second:'2-digit', hourCycle:'h23'
  }).formatToParts(now).map(p => [p.type,p.value]));
  return {
    Transaction_ID:'SIM-' + (globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2)),
    Sender_Name:from.name, Sender_Account_Number:from.number, Sender_UPI_ID:from.upi,
    Receiver_Name:to.name, Receiver_UPI_ID:to.upi, Amount:String(amount),
    Transaction_Date:parts.year + '-' + parts.month + '-' + parts.day,
    Transaction_Time:parts.hour + ':' + parts.minute + ':' + parts.second,
    Transaction_Status:'Success', Description:description || ''
  };
}
export function classifySimulations(rows) {
  return analyzeCsv(toCsv(rows,columns)).records.sort((a,b) =>
    (b.Transaction_Date + b.Transaction_Time).localeCompare(a.Transaction_Date + a.Transaction_Time));
}
