export function mountProfileCamera(root, { transaction = false } = {}) {
  let stream = null, photo = null, capturedAt = null, generation = 0, currentMode = 'idle';
  let consentAt = null;
  root.innerHTML = `
    <h2 class="formheading">${transaction ? 'Transaction photograph' : 'Profile photograph'}</h2>
    <p class="sub">Optional. Capture a photo only with the participant’s consent. The photo stays in this browser tab’s session.</p>
    <label class="consent"><input type="checkbox" id="photoConsent"> ${transaction ? 'The participant consents to capturing and storing this photo with the flagged transaction for later review.' : 'I consent to capturing a profile photo.'}</label>
    <div class="camera-preview" id="cameraPreview" hidden>
      <video id="cameraVideo" autoplay muted playsinline hidden></video>
      <img id="cameraImage" alt="Captured profile photograph" hidden>
    </div>
    <div class="toolbar camera-actions">
      <button type="button" id="cameraStart" disabled>Open camera</button>
      <button type="button" id="cameraCapture" hidden>Capture</button>
      <button type="button" id="cameraRetake" hidden>Retake</button>
      <button type="button" id="cameraConfirm" class="primary" hidden>Confirm photo</button>
      <button type="button" id="cameraRemove" hidden>Remove photo</button>
      <button type="button" id="cameraCancel" hidden>Cancel camera</button>
    </div>
    <p id="cameraStatus" class="muted" role="status" aria-live="polite">No photo added.</p>`;
  const el = id => root.querySelector('#' + id);
  const video = el('cameraVideo'), image = el('cameraImage'), consent = el('photoConsent');
  function stop() {
    generation++;
    if (stream) stream.getTracks().forEach(track => track.stop());
    stream = null; video.srcObject = null;
  }
  function buttons(mode) {
    currentMode = mode;
    el('cameraStart').hidden = mode !== 'idle';
    el('cameraStart').disabled = !consent.checked;
    el('cameraCapture').hidden = mode !== 'live';
    el('cameraRetake').hidden = mode !== 'review' && mode !== 'confirmed';
    el('cameraConfirm').hidden = mode !== 'review';
    el('cameraRemove').hidden = mode !== 'confirmed';
    el('cameraCancel').hidden = mode !== 'live' && mode !== 'opening';
    el('cameraPreview').hidden = !['live','review','confirmed'].includes(mode);
    video.hidden = mode !== 'live';
    image.hidden = mode !== 'review' && mode !== 'confirmed';
  }
  function clear() {
    stop(); photo = null; capturedAt = null; image.removeAttribute('src');
    buttons('idle'); el('cameraStatus').textContent = 'No photo added.';
  }
  async function start() {
    if (!consent.checked) return;
    stop(); photo = null; capturedAt = null; image.removeAttribute('src');
    const request = generation;
    if (!navigator.mediaDevices?.getUserMedia) {
      buttons('idle'); el('cameraStatus').textContent = 'Camera access requires HTTPS or localhost and a supported browser.'; return;
    }
    buttons('opening'); el('cameraStatus').textContent = 'Waiting for camera permission…';
    try {
      const incoming = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:'user' }, audio:false });
      if (request !== generation || !root.isConnected || !consent.checked) { incoming.getTracks().forEach(track => track.stop()); return; }
      stream = incoming; video.srcObject = stream;
      buttons('live'); el('cameraStatus').textContent = 'Camera is on. Capture when ready.';
      await video.play();
    } catch (error) {
      if (request !== generation) return;
      stop(); buttons('idle');
      el('cameraStatus').textContent = error.name === 'NotAllowedError' ? 'Camera permission was denied. You can continue without a photo.' : 'Could not open the camera. Check your device and try again.';
    }
  }
  consent.addEventListener('change', () => {
    consentAt = consent.checked ? new Date().toISOString() : null;
    if (!consent.checked) clear(); else el('cameraStart').disabled = false;
  });
  el('cameraStart').onclick = start;
  el('cameraRetake').onclick = start;
  el('cameraCancel').onclick = clear;
  el('cameraRemove').onclick = clear;
  el('cameraCapture').onclick = () => {
    if (!video.videoWidth || !video.videoHeight) { el('cameraStatus').textContent = 'Camera is still starting. Try again.'; return; }
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 480 / Math.max(video.videoWidth,video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale); canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
    photo = canvas.toDataURL('image/jpeg',0.75); capturedAt = new Date().toISOString();
    image.src = photo; stop(); buttons('review');
    el('cameraStatus').textContent = 'Review the photo, then confirm or retake.';
  };
  el('cameraConfirm').onclick = () => { buttons('confirmed'); el('cameraStatus').textContent = transaction ? 'Photo confirmed. Save it with the transaction below.' : 'Photo confirmed. It will be attached to the profile.'; };
  buttons('idle');
  let confirmed = false;
  el('cameraConfirm').addEventListener('click', () => { confirmed = true; });
  for (const id of ['cameraStart','cameraRetake','cameraCancel','cameraRemove']) el(id).addEventListener('click', () => { confirmed = false; });
  consent.addEventListener('change', () => { if (!consent.checked) confirmed = false; });
  return {
    getPhoto: () => confirmed && consent.checked ? { photo, photoCapturedAt:capturedAt } : {},
    getConsentAt: () => consent.checked ? consentAt : null,
    pending: () => ['opening','live','review'].includes(currentMode),
    reset: () => { confirmed = false; consentAt = null; consent.checked = false; clear(); },
    dispose: stop
  };
}
