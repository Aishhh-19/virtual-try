/**
 * TrueFit – Frontend Controller
 * Real DFRobot SEN0628 8x8 ToF Sensor Integration & AI Virtual Try-On
 */

const API_BASE = (window.location.protocol.startsWith('http') && window.location.port === '5000') 
  ? window.location.origin 
  : 'http://127.0.0.1:5000';

let currentSessionId = null;
let lastSensorMeasurements = null;
let capturedProfileGrid = null;
let selectedGarmentId = null;
let customGarmentFilename = null;
let activeTryonMode = 'catalog'; // 'catalog' or 'custom'
let sensorPollInterval = null;

// ============================================================================
// Navigation & Reveal Animations
// ============================================================================
const navToggle = document.getElementById('navToggle');
const navLinks = document.getElementById('navLinks');
if (navToggle) {
  navToggle.addEventListener('click', () => navLinks.classList.toggle('open'));
}
if (navLinks) {
  navLinks.querySelectorAll('a').forEach(a => a.addEventListener('click', () => navLinks.classList.remove('open')));
}

const revealEls = document.querySelectorAll('.reveal');
if ('IntersectionObserver' in window) {
  const io = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('in');
        io.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  revealEls.forEach(el => io.observe(el));
} else {
  revealEls.forEach(el => el.classList.add('in'));
}

// ============================================================================
// SECTION 1: DFRobot SEN0628 8x8 ToF Hardware Controller
// ============================================================================
const sensorConnectionBadge = document.getElementById('sensorConnectionBadge');
const sensorStatusText = document.getElementById('sensorStatusText');
const sensorAgeText = document.getElementById('sensorAgeText');
const comPortSelect = document.getElementById('comPortSelect');
const refreshPortsBtn = document.getElementById('refreshPortsBtn');
const connectSerialBtn = document.getElementById('connectSerialBtn');
const disconnectSerialBtn = document.getElementById('disconnectSerialBtn');
const matrixCanvas = document.getElementById('matrixCanvas');
const matrixCtx = matrixCanvas ? matrixCanvas.getContext('2d') : null;

const measureSensorBtn = document.getElementById('measureSensorBtn');
const profileScanBtn = document.getElementById('profileScanBtn');
const profileScanStatus = document.getElementById('profileScanStatus');
const sensorErrorBanner = document.getElementById('sensorErrorBanner');
const sensorErrorMessage = document.getElementById('sensorErrorMessage');

const measurementsGrid = document.getElementById('measurementsGrid');
const statDistance = document.getElementById('statDistance');
const statChestBreadth = document.getElementById('statChestBreadth');
const statWaistBreadth = document.getElementById('statWaistBreadth');
const statShoulderBreadth = document.getElementById('statShoulderBreadth');
const statProfileRow = document.getElementById('statProfileRow');
const statProfileDepth = document.getElementById('statProfileDepth');
const statChestCirc = document.getElementById('statChestCirc');
const statWaistCirc = document.getElementById('statWaistCirc');
const statMethodText = document.getElementById('statMethodText');
const statExplanationText = document.getElementById('statExplanationText');

const recommendSizeBtn = document.getElementById('recommendSizeBtn');
const recommendationResultBox = document.getElementById('recommendationResultBox');
const recSizePill = document.getElementById('recSizePill');
const recSizeLabel = document.getElementById('recSizeLabel');
const recReasonText = document.getElementById('recReasonText');
const recFitNotes = document.getElementById('recFitNotes');
const recConfidence = document.getElementById('recConfidence');

const hudShoulder = document.getElementById('hudShoulder');
const hudChest = document.getElementById('hudChest');
const hudWaist = document.getElementById('hudWaist');
const hudDist = document.getElementById('hudDist');

function showSensorError(msg) {
  if (sensorErrorBanner && sensorErrorMessage) {
    sensorErrorMessage.textContent = msg;
    sensorErrorBanner.style.display = 'flex';
  }
}

function clearSensorError() {
  if (sensorErrorBanner) {
    sensorErrorBanner.style.display = 'none';
  }
}

// Fetch list of available COM ports
async function loadSerialPorts() {
  try {
    const res = await fetch(`${API_BASE}/api/sensor/ports`);
    const data = await res.json();
    if (data.success && comPortSelect) {
      comPortSelect.innerHTML = '';
      if (data.ports.length === 0) {
        comPortSelect.innerHTML = '<option value="">No COM ports found</option>';
      } else {
        data.ports.forEach(p => {
          const opt = document.createElement('option');
          opt.value = p.port;
          opt.textContent = `${p.port} (${p.description || 'Serial Device'})`;
          comPortSelect.appendChild(opt);
        });
      }
    }
  } catch (err) {
    console.warn('Could not fetch serial ports:', err);
  }
}

// Connect to selected USB Serial COM Port
async function connectSerial() {
  const selectedPort = comPortSelect.value;
  if (!selectedPort) {
    showSensorError('Please select a valid COM port, or verify USB connection.');
    return;
  }

  clearSensorError();
  sensorStatusText.textContent = `Connecting to ${selectedPort}…`;

  try {
    const res = await fetch(`${API_BASE}/api/sensor/connect`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ port: selectedPort, baud: 115200 })
    });
    const data = await res.json();
    if (data.success) {
      sensorStatusText.textContent = `Connected: ${selectedPort}`;
      sensorConnectionBadge.classList.add('connected');
      connectSerialBtn.style.display = 'none';
      disconnectSerialBtn.style.display = 'inline-flex';
    } else {
      showSensorError(`Failed to connect to ${selectedPort}: ${data.error}`);
    }
  } catch (err) {
    showSensorError('Could not reach backend to connect serial.');
  }
}

// Disconnect Serial
async function disconnectSerial() {
  try {
    await fetch(`${API_BASE}/api/sensor/disconnect`, { method: 'POST' });
    sensorStatusText.textContent = 'Disconnected';
    sensorConnectionBadge.classList.remove('connected');
    connectSerialBtn.style.display = 'inline-flex';
    disconnectSerialBtn.style.display = 'none';
  } catch (err) {
    console.warn(err);
  }
}

// Draw the 8x8 depth matrix onto canvas with color coding
function renderMatrixHeatmap(grid_mm) {
  if (!matrixCtx || !grid_mm || grid_mm.length !== 8) return;

  const w = matrixCanvas.width;
  const h = matrixCanvas.height;
  const cellW = w / 8;
  const cellH = h / 8;

  matrixCtx.clearRect(0, 0, w, h);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const d = grid_mm[r][c];
      // Color ramp: Near (500mm - 1300mm) = Teal, Mid = Purple, Far/Background (>2000mm) = Dark Navy
      let fillColor;
      if (d <= 0 || d > 3200) {
        fillColor = '#120E22'; // Out of range
      } else if (d >= 500 && d <= 1400) {
        // Foreground body zone
        const norm = (d - 500) / 900;
        const rColor = Math.floor(60 + norm * 40);
        const gColor = Math.floor(224 - norm * 60);
        const bColor = Math.floor(199 - norm * 40);
        fillColor = `rgb(${rColor}, ${gColor}, ${bColor})`;
      } else {
        fillColor = '#241B42'; // Background / Wall
      }

      matrixCtx.fillStyle = fillColor;
      matrixCtx.fillRect(c * cellW, r * cellH, cellW - 1, cellH - 1);

      // Render numeric distance in mm
      matrixCtx.fillStyle = (d >= 500 && d <= 1400) ? '#0E0B1B' : '#7A7398';
      matrixCtx.font = '8px "IBM Plex Mono", monospace';
      matrixCtx.textAlign = 'center';
      matrixCtx.textBaseline = 'middle';
      const textVal = d > 0 ? (d < 1000 ? `${d}` : `${(d/1000).toFixed(1)}m`) : '0';
      matrixCtx.fillText(textVal, c * cellW + cellW / 2, r * cellH + cellH / 2);
    }
  }
}

// Poll real-time sensor status and live 8x8 frame
async function pollSensor() {
  try {
    const res = await fetch(`${API_BASE}/api/sensor/live`);
    const data = await res.json();

    if (data.success && data.grid) {
      clearSensorError();
      sensorConnectionBadge.classList.add('connected');
      sensorStatusText.textContent = `Streaming (${data.source || 'Active'})`;
      if (sensorAgeText) {
        sensorAgeText.textContent = `${data.age_seconds ? data.age_seconds.toFixed(1) + 's ago' : 'Live'}`;
      }
      renderMatrixHeatmap(data.grid);
    } else {
      sensorConnectionBadge.classList.remove('connected');
      sensorStatusText.textContent = 'Sensor offline / disconnected';
      if (sensorAgeText) sensorAgeText.textContent = '';
    }
  } catch (err) {
    sensorConnectionBadge.classList.remove('connected');
    sensorStatusText.textContent = 'Backend offline';
  }
}

// Trigger physical sensor body measurement
async function captureSensorMeasurement() {
  clearSensorError();
  measureSensorBtn.disabled = true;
  measureSensorBtn.textContent = 'Sampling 8×8 ToF rays…';

  try {
    const payload = { use_current_stream: true };
    if (capturedProfileGrid) {
      payload.profile_grid = capturedProfileGrid;
    }

    const res = await fetch(`${API_BASE}/api/sensor/measure`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const data = await res.json();

    if (!data.success) {
      showSensorError(data.error + (data.hint ? ` (${data.hint})` : ''));
      measurementsGrid.style.display = 'none';
      recommendSizeBtn.disabled = true;
      return;
    }

    lastSensorMeasurements = data.measurements;
    const m = data.measurements.measured_dimensions;
    const e = data.measurements.estimated_dimensions;

    // Populate Physical Measured
    statDistance.textContent = `${m.sensor_distance_cm} cm`;
    statChestBreadth.textContent = `${m.chest_breadth_cm || '--'} cm`;
    statWaistBreadth.textContent = `${m.waist_breadth_cm || '--'} cm`;
    statShoulderBreadth.textContent = `${m.shoulder_breadth_cm || '--'} cm`;

    if (m.profile_depth_cm) {
      statProfileRow.style.display = 'flex';
      statProfileDepth.textContent = `${m.profile_depth_cm} cm`;
    }

    // Populate Estimated Circumferences
    statChestCirc.textContent = `${e.chest_circumference_cm || '--'} cm`;
    statWaistCirc.textContent = `${e.waist_circumference_cm || '--'} cm`;
    statMethodText.textContent = e.method || 'Ramanujan Elliptical Model';
    statExplanationText.textContent = e.explanation;

    // Update HUD Mirror
    if (hudChest) hudChest.textContent = `${m.chest_breadth_cm} cm`;
    if (hudWaist) hudWaist.textContent = `${m.waist_breadth_cm} cm`;
    if (hudShoulder) hudShoulder.textContent = `${m.shoulder_breadth_cm} cm`;
    if (hudDist) hudDist.textContent = `${m.sensor_distance_cm} cm`;

    measurementsGrid.style.display = 'grid';
    recommendSizeBtn.disabled = false;
    // Automatically calculate recommended size so results are always in sync
    await calculateSizeRecommendation();
    measurementsGrid.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    showSensorError('Could not reach backend to process sensor measurement.');
  } finally {
    measureSensorBtn.disabled = false;
    measureSensorBtn.textContent = 'Capture Sensor Measurement →';
  }
}

// Optional: Capture 2nd Orthogonal Profile Scan
async function captureProfileScan() {
  clearSensorError();
  profileScanBtn.disabled = true;
  profileScanBtn.textContent = 'Reading profile…';

  try {
    const res = await fetch(`${API_BASE}/api/sensor/live`);
    const data = await res.json();
    if (data.success && data.grid) {
      capturedProfileGrid = data.grid;
      profileScanStatus.style.display = 'block';
      profileScanBtn.textContent = '✓ Profile Scan Saved';
    } else {
      showSensorError('Could not read sensor for profile scan. Please ensure hardware is streaming.');
      profileScanBtn.textContent = '+ Capture Profile (Side Scan)';
    }
  } catch (err) {
    showSensorError('Error capturing profile scan.');
    profileScanBtn.textContent = '+ Capture Profile (Side Scan)';
  } finally {
    profileScanBtn.disabled = false;
  }
}

// Calculate Clothing Size Recommendation (S, M, L, XL, XXL)
async function calculateSizeRecommendation() {
  if (!lastSensorMeasurements) {
    showSensorError('A valid physical sensor measurement must be captured first.');
    return;
  }

  recommendSizeBtn.disabled = true;
  recommendSizeBtn.textContent = 'Calculating size…';

  try {
    const res = await fetch(`${API_BASE}/api/recommend-size`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        measurements: lastSensorMeasurements,
        category: 'shirt'
      })
    });
    const data = await res.json();

    if (!data.success) {
      showSensorError(data.error);
      recommendationResultBox.style.display = 'none';
      return;
    }

    recSizePill.textContent = data.recommended_size;
    recSizeLabel.textContent = data.size_label || `Size ${data.recommended_size}`;
    recReasonText.textContent = data.reason;
    recFitNotes.textContent = data.fit_notes ? `Fit Guidance: ${data.fit_notes}` : '';
    recConfidence.textContent = `Confidence ${data.confidence_score}% (Hardware-Verified)`;

    recommendationResultBox.style.display = 'flex';
    recommendationResultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    showSensorError('Could not reach size recommendation engine.');
  } finally {
    recommendSizeBtn.disabled = false;
    recommendSizeBtn.textContent = 'Calculate Recommended Size →';
  }
}

// Event Listeners for Hardware Section
if (refreshPortsBtn) refreshPortsBtn.addEventListener('click', loadSerialPorts);
if (connectSerialBtn) connectSerialBtn.addEventListener('click', connectSerial);
if (disconnectSerialBtn) disconnectSerialBtn.addEventListener('click', disconnectSerial);
if (measureSensorBtn) measureSensorBtn.addEventListener('click', captureSensorMeasurement);
if (profileScanBtn) profileScanBtn.addEventListener('click', captureProfileScan);
if (recommendSizeBtn) recommendSizeBtn.addEventListener('click', calculateSizeRecommendation);


// ============================================================================
// SECTION 2: AI Virtual Try-On & Image Upload
// ============================================================================
const scanViewport = document.getElementById('scanViewport');
const scanVideo = document.getElementById('scanVideo');
const scanPhoto = document.getElementById('scanPhoto');
const scanCanvas = document.getElementById('scanCanvas');
const scanStatus = document.getElementById('scanStatus');
const startCameraBtn = document.getElementById('startCameraBtn');
const captureBtn = document.getElementById('captureBtn');
const retakeBtn = document.getElementById('retakeBtn');
const uploadBtn = document.getElementById('uploadBtn');
const uploadInput = document.getElementById('uploadInput');

const tabCatalogBtn = document.getElementById('tabCatalogBtn');
const tabCustomBtn = document.getElementById('tabCustomBtn');
const catalogTabContent = document.getElementById('catalogTabContent');
const customTabContent = document.getElementById('customTabContent');
const garmentCards = document.getElementById('garmentCards');
const uploadCustomDressBtn = document.getElementById('uploadCustomDressBtn');
const customDressInput = document.getElementById('customDressInput');
const customDressPreview = document.getElementById('customDressPreview');
const customDressPlaceholder = document.getElementById('customDressPlaceholder');

const runTryonActionBtn = document.getElementById('runTryonActionBtn');
const tryonResultBox = document.getElementById('tryonResultBox');
const originalPhotoView = document.getElementById('originalPhotoView');
const tryonResultView = document.getElementById('tryonResultView');

let scanStream = null;

function checkTryonReady() {
  const hasPerson = !!currentSessionId;
  const hasGarment = (activeTryonMode === 'catalog' && selectedGarmentId !== null) ||
                     (activeTryonMode === 'custom' && customGarmentFilename !== null);

  if (runTryonActionBtn) {
    runTryonActionBtn.disabled = !(hasPerson && hasGarment);
  }
}

// Tab Switching
if (tabCatalogBtn && tabCustomBtn) {
  tabCatalogBtn.addEventListener('click', () => {
    tabCatalogBtn.classList.add('active');
    tabCustomBtn.classList.remove('active');
    catalogTabContent.style.display = 'block';
    customTabContent.style.display = 'none';
    activeTryonMode = 'catalog';
    checkTryonReady();
  });

  tabCustomBtn.addEventListener('click', () => {
    tabCustomBtn.classList.add('active');
    tabCatalogBtn.classList.remove('active');
    catalogTabContent.style.display = 'none';
    customTabContent.style.display = 'block';
    activeTryonMode = 'custom';
    checkTryonReady();
  });
}

// Camera Functions
async function startCamera() {
  try {
    scanStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false });
    scanVideo.srcObject = scanStream;
    scanViewport.classList.add('camera-on');
    scanViewport.classList.remove('captured');
    scanStatus.textContent = 'Camera live';
    scanStatus.classList.add('live');
    startCameraBtn.textContent = 'Camera on';
    startCameraBtn.disabled = true;
    captureBtn.disabled = false;
    retakeBtn.style.display = 'none';
  } catch (err) {
    scanStatus.textContent = 'Camera blocked';
    alert('Could not access camera. Please allow camera permissions.');
  }
}

function stopCamera() {
  if (scanStream) {
    scanStream.getTracks().forEach(t => t.stop());
    scanStream = null;
  }
}

async function uploadCapturedPhoto(fileOrBlob) {
  try {
    const formData = new FormData();
    formData.append('image', fileOrBlob, 'person_scan.jpg');
    const res = await fetch(`${API_BASE}/api/upload`, { method: 'POST', body: formData });
    const data = await res.json();

    if (data.success) {
      currentSessionId = data.session_id;
      scanStatus.textContent = 'Photo ready';
      checkTryonReady();
    } else {
      scanStatus.textContent = 'Upload failed';
      alert('Upload failed: ' + data.error);
    }
  } catch (err) {
    scanStatus.textContent = 'Backend unreachable';
  }
}

function capturePhoto() {
  const w = scanVideo.videoWidth || 480;
  const h = scanVideo.videoHeight || 640;
  scanCanvas.width = w;
  scanCanvas.height = h;
  const ctx = scanCanvas.getContext('2d');
  ctx.translate(w, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(scanVideo, 0, 0, w, h);

  scanViewport.classList.add('scanning');
  setTimeout(() => {
    scanPhoto.src = scanCanvas.toDataURL('image/jpeg', 0.92);
    scanViewport.classList.remove('camera-on');
    scanViewport.classList.remove('scanning');
    scanViewport.classList.add('captured');
    scanStatus.textContent = 'Processing photo…';
    captureBtn.disabled = true;
    retakeBtn.style.display = 'inline-flex';
    stopCamera();

    scanCanvas.toBlob(blob => {
      uploadCapturedPhoto(blob);
    }, 'image/jpeg', 0.92);
  }, 1000);
}

function retakePhoto() {
  scanViewport.classList.remove('captured');
  scanStatus.textContent = 'Camera off';
  startCameraBtn.textContent = 'Start Camera →';
  startCameraBtn.disabled = false;
  retakeBtn.style.display = 'none';
  currentSessionId = null;
  uploadInput.value = '';
  checkTryonReady();
}

if (startCameraBtn) startCameraBtn.addEventListener('click', startCamera);
if (captureBtn) captureBtn.addEventListener('click', capturePhoto);
if (retakeBtn) retakeBtn.addEventListener('click', retakePhoto);

if (uploadBtn && uploadInput) {
  uploadBtn.addEventListener('click', () => uploadInput.click());
  uploadInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      scanPhoto.src = event.target.result;
      scanViewport.classList.remove('camera-on');
      scanViewport.classList.add('captured');
      scanStatus.textContent = 'Processing photo…';
      captureBtn.disabled = true;
      retakeBtn.style.display = 'inline-flex';
      stopCamera();
      uploadCapturedPhoto(file);
    };
    reader.readAsDataURL(file);
  });
}

// Load Catalog Garments
async function loadCatalogGarments() {
  try {
    const res = await fetch(`${API_BASE}/api/garments?category=shirt`);
    const data = await res.json();
    if (!data.success || !garmentCards) return;

    garmentCards.innerHTML = data.garments.map(g => `
      <div id="garmentCard_${g.id}" class="measure-card" style="cursor:pointer; text-align:center;" onclick="selectGarment(${g.id})">
        <img src="${API_BASE}${g.image}" alt="${g.name}" style="width:100%; border-radius:8px; margin-bottom:8px; max-height:100px; object-fit:contain; background:#181428;">
        <p style="font-weight:600; font-size:0.85rem; margin-bottom:4px;">${g.name}</p>
        <span style="font-family:var(--font-mono); font-size:0.65rem; color:var(--mist);">${g.sizes.join(' / ')}</span>
      </div>
    `).join('');

    // Pre-select first garment
    if (data.garments.length > 0) {
      selectGarment(data.garments[0].id);
    }
  } catch (err) {
    console.warn('Could not load garments catalog:', err);
  }
}

window.selectGarment = function(id) {
  selectedGarmentId = id;
  document.querySelectorAll('#garmentCards .measure-card').forEach(c => {
    c.style.border = '1px solid var(--panel-line)';
  });
  const el = document.getElementById(`garmentCard_${id}`);
  if (el) el.style.border = '2px solid var(--teal)';
  checkTryonReady();
};

// Upload Custom Dress
if (uploadCustomDressBtn && customDressInput) {
  uploadCustomDressBtn.addEventListener('click', () => customDressInput.click());
  customDressInput.addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append('image', file);

    try {
      uploadCustomDressBtn.textContent = 'Uploading dress…';
      const res = await fetch(`${API_BASE}/api/garments/upload-custom`, { method: 'POST', body: formData });
      const data = await res.json();

      if (data.success) {
        customGarmentFilename = data.garment_filename;
        customDressPreview.src = `${API_BASE}${data.garment_path}`;
        customDressPreview.style.display = 'block';
        customDressPlaceholder.textContent = '✓ Custom dress ready for virtual try-on.';
        uploadCustomDressBtn.textContent = 'Change Dress Image';
        checkTryonReady();
      } else {
        alert('Custom dress upload failed: ' + data.error);
        uploadCustomDressBtn.textContent = 'Choose Dress Image';
      }
    } catch (err) {
      alert('Could not upload dress image to backend.');
      uploadCustomDressBtn.textContent = 'Choose Dress Image';
    }
  });
}

// Execute AI Virtual Try-On
if (runTryonActionBtn) {
  runTryonActionBtn.addEventListener('click', async () => {
    if (!currentSessionId) {
      alert('Please capture or upload a person photo first.');
      return;
    }

    runTryonActionBtn.disabled = true;
    runTryonActionBtn.textContent = 'Running AI Virtual Fitting (Fitting body pose)…';

    const bodyPayload = { session_id: currentSessionId };
    if (activeTryonMode === 'catalog') {
      bodyPayload.garment_id = selectedGarmentId;
    } else {
      bodyPayload.custom_garment_filename = customGarmentFilename;
    }

    try {
      const res = await fetch(`${API_BASE}/api/try-on`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(bodyPayload)
      });
      const data = await res.json();

      if (!data.success) {
        alert('Virtual Try-On error: ' + data.error);
        return;
      }

      originalPhotoView.src = scanPhoto.src;
      tryonResultView.src = `${API_BASE}/static/${data.result_image}`;
      tryonResultBox.style.display = 'block';
      tryonResultBox.scrollIntoView({ behavior: 'smooth' });
    } catch (err) {
      alert('Could not reach backend for virtual try-on.');
    } finally {
      runTryonActionBtn.disabled = false;
      runTryonActionBtn.textContent = 'Run AI Virtual Try-On →';
    }
  });
}

// ============================================================================
// Initialization
// ============================================================================
window.addEventListener('DOMContentLoaded', () => {
  loadSerialPorts();
  loadCatalogGarments();
  // Poll sensor at 3.3 Hz
  sensorPollInterval = setInterval(pollSensor, 300);
});