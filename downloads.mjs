import { toCsv } from './core.mjs';
export function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function downloadCsv(name, rows, headers) {
  download(name, toCsv(rows, headers), 'text/csv;charset=utf-8');
}
