import { analyzeCsv, toCsv } from './core.mjs';

const names = ['Asha Rao','Ravi Menon','Meera Shah','Arjun Nair','Neel Patel','Diya Sen','Kabir Das','Isha Jain','Dev Kumar','Ananya Roy','Vikram Iyer','Tara Bose','Rohan Mehta','Nisha Verma','Aditya Rao'];
export const accounts = names.map((name, i) => ({
  id: 'C' + String(i + 1).padStart(3, '0'), name,
  number: String(100001 + i), upi: name.toLowerCase().replace(' ', '.') + '@demo',
  type: i % 4 === 0 ? 'Current' : 'Savings',
  opened: '2026-12-' + String(i + 1).padStart(2, '0'),
  status: i === 11 ? 'Inactive' : i === 13 ? 'Frozen' : 'Active',
  balance: 25000 + ((i * 7919) % 85000)
}));
const raw = [];
for (let i = 0; i < 60; i++) {
  const sender = accounts[i % 15];
  const receiver = accounts[(i % 15 + 3) % 15];
  const cycle = Math.floor(i / 15);
  raw.push({
    Transaction_ID: 'TX' + String(i + 1).padStart(4, '0'),
    Sender_Name: sender.name, Sender_Account_Number: sender.number, Sender_UPI_ID: sender.upi,
    Receiver_Name: receiver.name, Receiver_UPI_ID: receiver.upi,
    Amount: String(i % 9 === 0 ? 12500 : 500 + ((i * 733) % 8500)),
    Transaction_Date: '2026-12-' + String(18 + cycle * 2 + (i % 3)).padStart(2, '0'),
    Transaction_Time: String(9 + (i % 7)).padStart(2, '0') + ':20:00',
    Transaction_Status: i % 17 === 0 ? 'Failed' : 'Success'
  });
}
// Include a consecutive same-recipient pair for demonstration.
Object.assign(raw[1], { Sender_Name: accounts[0].name, Sender_Account_Number: accounts[0].number,
  Sender_UPI_ID: accounts[0].upi, Amount: '8000', Transaction_Date: '2026-12-18', Transaction_Time: '10:00:00', Transaction_Status: 'Success' });
Object.assign(raw[2], { Sender_Name: accounts[0].name, Sender_Account_Number: accounts[0].number,
  Sender_UPI_ID: accounts[0].upi, Receiver_Name: raw[1].Receiver_Name, Receiver_UPI_ID: raw[1].Receiver_UPI_ID,
  Amount: '7000', Transaction_Date: '2026-12-18', Transaction_Time: '10:03:00', Transaction_Status: 'Success' });
export const transactions = analyzeCsv(toCsv(raw, Object.keys(raw[0]))).records
  .sort((a,b) => (b.Transaction_Date + b.Transaction_Time).localeCompare(a.Transaction_Date + a.Transaction_Time));
