export function mountQrReader(root, onCode) {
  root.innerHTML = `<div class="toolbar"><button type="button" id="scanStart">Open QR camera</button><button type="button" id="scanStop" hidden>Stop camera</button></div>
    <video id="scanVideo" playsinline muted hidden style="width:100%;max-width:360px;border-radius:12px"></video>
    <p id="scanMessage" class="muted" role="status">Camera opens only when you choose to scan.</p>
    <label>Or paste a UPI QR link <input id="qrText" placeholder="upi://pay?pa=recipient@bank"></label>
    <button type="button" id="readText">Read link</button>`;
  const el = id => root.querySelector('#' + id);
  let stream = null, frame = 0, generation = 0;
  function stop() {
    generation++; cancelAnimationFrame(frame);
    stream?.getTracks().forEach(t => t.stop()); stream = null;
    el('scanVideo').srcObject = null; el('scanVideo').hidden = true;
    el('scanStart').hidden = false; el('scanStop').hidden = true;
  }
  function read(value) {
    try { onCode(value); stop(); el('scanMessage').textContent = 'Recipient link read.'; }
    catch (error) { el('scanMessage').textContent = error.message; }
  }
  el('readText').onclick = () => read(el('qrText').value.trim());
  el('scanStop').onclick = stop;
  el('scanStart').onclick = async () => {
    if (!('BarcodeDetector' in globalThis) || !navigator.mediaDevices?.getUserMedia) {
      el('scanMessage').textContent = 'QR camera decoding is unavailable in this browser. Paste the UPI link instead.'; return;
    }
    stop(); const request = generation;
    el('scanMessage').textContent = 'Waiting for camera permission…';
    try {
      const detector = new BarcodeDetector({ formats:['qr_code'] });
      const incoming = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:'environment' }, audio:false });
      if (request !== generation || !root.isConnected) { incoming.getTracks().forEach(t => t.stop()); return; }
      stream = incoming; const video = el('scanVideo');
      video.srcObject = stream; video.hidden = false; el('scanStart').hidden = true; el('scanStop').hidden = false;
      await video.play(); el('scanMessage').textContent = 'Position the QR code in the camera view.';
      async function scan() {
        if (request !== generation) return;
        try {
          const codes = await detector.detect(video);
          if (request !== generation) return;
          if (codes.length) { read(codes[0].rawValue); if (request !== generation) return; }
          frame = requestAnimationFrame(scan);
        } catch { stop(); el('scanMessage').textContent = 'Could not decode the QR. Try pasting its link.'; }
      }
      frame = requestAnimationFrame(scan);
    } catch {
      if (request !== generation) return;
      stop(); el('scanMessage').textContent = 'Camera unavailable or permission denied. Paste the link instead.';
    }
  };
  return { dispose:stop };
}
