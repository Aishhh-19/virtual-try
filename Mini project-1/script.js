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
  setTimeout(() => {
    revealEls.forEach(el => el.classList.add('in'));
  }, 500);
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

// ============================================================================
// Catalogue Controller: Girls' & Boys' Collections with Matching Bottom Logic
// ============================================================================
let allCatalogGarments = [];
let activeCollection = 'girls'; // 'girls' or 'boys'
let activeCategory = 'all';     // 'all' or specific category name
selectedGarmentId = null;
let selectedBottomId = null;
let activeOutfitType = 'full';  // 'full' or 'half'

const GIRLS_CATEGORIES = [
  { id: 'all', label: 'All Girls' },
  { id: 'Saree', label: 'Saree' },
  { id: 'Chudithar', label: 'Chudithar' },
  { id: 'Top & Skirt', label: 'Top & Skirt / Gowns' },
  { id: 'Crop Top', label: 'Crop Top & Blouse' },
  { id: 'T-Shirt', label: 'T-Shirt' },
  { id: 'Bottoms', label: 'Bottoms & Skirts' }
];

const BOYS_CATEGORIES = [
  { id: 'all', label: 'All Boys' },
  { id: 'Shirt & Pant', label: 'Shirts' },
  { id: 'T-Shirt', label: 'T-Shirts & Hoodies' },
  { id: 'Bottoms', label: 'Pants & Jeans' }
];

window.switchCollection = function(collection) {
  activeCollection = collection;
  activeCategory = 'all';
  
  const btnGirls = document.getElementById('btnGirlsCollection');
  const btnBoys = document.getElementById('btnBoysCollection');
  
  if (btnGirls && btnBoys) {
    if (collection === 'girls') {
      btnGirls.style.background = 'var(--teal)';
      btnGirls.style.color = '#0c0914';
      btnGirls.style.fontWeight = '700';
      btnBoys.style.background = 'transparent';
      btnBoys.style.color = 'var(--mist)';
      btnBoys.style.fontWeight = '600';
    } else {
      btnBoys.style.background = 'var(--teal)';
      btnBoys.style.color = '#0c0914';
      btnBoys.style.fontWeight = '700';
      btnGirls.style.background = 'transparent';
      btnGirls.style.color = 'var(--mist)';
      btnGirls.style.fontWeight = '600';
    }
  }
  
  renderCategoryPills();
  renderCatalog();
};

window.filterCategory = function(cat) {
  activeCategory = cat;
  renderCategoryPills();
  renderCatalog();
};

function renderCategoryPills() {
  const pillBar = document.getElementById('categoryPillBar');
  if (!pillBar) return;
  
  const categories = activeCollection === 'girls' ? GIRLS_CATEGORIES : BOYS_CATEGORIES;
  pillBar.innerHTML = categories.map(c => {
    const isActive = activeCategory.toLowerCase() === c.id.toLowerCase();
    const bg = isActive ? 'rgba(125, 224, 199, 0.2)' : 'rgba(255, 255, 255, 0.04)';
    const color = isActive ? 'var(--teal)' : 'var(--mist)';
    const border = isActive ? '1px solid var(--teal)' : '1px solid var(--panel-line)';
    return `
      <button type="button" onclick="filterCategory('${c.id}')" 
        style="padding:5px 12px; border-radius:20px; font-size:0.75rem; font-weight:600; white-space:nowrap; cursor:pointer; background:${bg}; color:${color}; border:${border}; transition:all 0.15s ease;">
        ${c.label}
      </button>
    `;
  }).join('');
}

// Automatically find suitable matching bottom from Catalogue based on color, design, style and gender
function findMatchingBottom(topGarment) {
  if (!topGarment || topGarment.type !== 'top') return null;

  // 1. Direct designated match from catalogue
  if (topGarment.default_bottom_id) {
    const directMatch = allCatalogGarments.find(g => g.id === topGarment.default_bottom_id);
    if (directMatch) return directMatch;
  }

  // 2. Filter available bottoms in the same gender section
  const bottoms = allCatalogGarments.filter(g => 
    g.type === 'bottom' && 
    (g.section || '').toLowerCase() === (topGarment.section || '').toLowerCase()
  );
  if (bottoms.length === 0) return null;

  const topColor = (topGarment.color || '').toLowerCase();
  const topStyle = (topGarment.style || '').toLowerCase();

  let best = bottoms[0];
  let bestScore = -1;

  bottoms.forEach(bot => {
    let score = 0;
    const botColor = (bot.color || '').toLowerCase();
    const botStyle = (bot.style || '').toLowerCase();
    const botName = (bot.name || '').toLowerCase();

    // Style matching
    if (topStyle === botStyle) score += 3;
    if (topStyle === 'casual' && (botName.includes('jeans') || botName.includes('cargo'))) score += 3;
    if (topStyle === 'formal' && (botColor.includes('cream') || botColor.includes('brown') || botColor.includes('white'))) score += 4;
    if (topStyle === 'vintage' && botName.includes('skirt')) score += 4;
    if (topStyle === 'chic' && (botColor.includes('white') || botName.includes('wide-leg') || botName.includes('palazzo'))) score += 4;

    // Neutral base bonus
    if (['white', 'cream', 'black', 'grey'].some(c => botColor.includes(c))) score += 2;

    // Harmonious color matching
    if (topColor.includes('maroon') || topColor.includes('wine') || topColor.includes('burgundy')) {
      if (botColor.includes('white') || botColor.includes('cream') || botColor.includes('black')) score += 6;
    } else if (topColor.includes('yellow') || topColor.includes('gold')) {
      if (botColor.includes('white') || botColor.includes('cream') || botColor.includes('light blue')) score += 6;
    } else if (topColor.includes('pink') || topColor.includes('rose') || topColor.includes('lavender')) {
      if (botColor.includes('white') || botColor.includes('light blue') || botColor.includes('cream')) score += 6;
    } else if (topColor.includes('brown') || topColor.includes('camel') || topColor.includes('amber')) {
      if (botColor.includes('cream') || botColor.includes('brown') || botColor.includes('white')) score += 6;
    } else if (topColor.includes('blue') || topColor.includes('navy') || topColor.includes('cyan')) {
      if (botColor.includes('cream') || botColor.includes('beige') || botColor.includes('white')) score += 6;
    } else if (topColor.includes('green') || topColor.includes('olive') || topColor.includes('lime')) {
      if (botColor.includes('cream') || botColor.includes('beige') || botColor.includes('black')) score += 6;
    } else if (topColor.includes('black')) {
      if (botColor.includes('light blue') || botColor.includes('white') || botColor.includes('grey')) score += 5;
    }

    if (score > bestScore) {
      bestScore = score;
      best = bot;
    }
  });

  return best;
}

// Display selected top and matching bottom together with manual bottom switcher
function updateActiveOutfitPreview() {
  const box = document.getElementById('activeOutfitPreviewBox');
  if (!box) return;

  const selectedGarment = allCatalogGarments.find(g => g.id === selectedGarmentId);
  if (!selectedGarment) {
    box.style.display = 'none';
    return;
  }

  box.style.display = 'block';

  // CASE 1: Full-Length Dress
  if (selectedGarment.type === 'full') {
    activeOutfitType = 'full';
    selectedBottomId = null;
    let imgSrc = selectedGarment.image;
    if (!imgSrc.startsWith('http')) {
      if (!imgSrc.startsWith('/')) imgSrc = '/' + imgSrc;
      if (!imgSrc.startsWith('/static/')) imgSrc = '/static/' + imgSrc.replace(/^\//, '');
      imgSrc = `${API_BASE}${imgSrc}`;
    }

    box.innerHTML = `
      <div style="background:linear-gradient(135deg, rgba(125,224,199,0.08), rgba(255,255,255,0.02)); border:1px solid rgba(125,224,199,0.35); border-radius:12px; padding:14px; display:flex; align-items:center; gap:16px;">
        <img src="${imgSrc}" alt="${selectedGarment.name}" style="width:62px; height:80px; object-fit:contain; background:#130f20; border-radius:8px; padding:4px; border:1px solid rgba(255,255,255,0.1);">
        <div style="flex:1;">
          <div style="display:flex; align-items:center; gap:8px; margin-bottom:4px;">
            <span style="font-size:0.7rem; font-weight:700; color:var(--teal); background:rgba(125,224,199,0.15); padding:2px 8px; border-radius:4px; text-transform:uppercase;">👗 Full-Body Outfit</span>
            <span style="font-size:0.7rem; color:var(--mist); font-family:var(--font-mono);">${selectedGarment.category}</span>
          </div>
          <h4 style="font-size:0.95rem; font-weight:600; color:var(--white); margin:0 0 4px 0;">${selectedGarment.name}</h4>
          <p style="font-size:0.78rem; color:var(--mist); margin:0;">Complete full-length outfit will be fitted to your full body silhouette from shoulders down to ankles.</p>
        </div>
      </div>
    `;
    return;
  }

  // CASE 2: Half-Dress (Top + Automatically Matched Bottom)
  activeOutfitType = 'half';
  let bottomGarment = allCatalogGarments.find(g => g.id === selectedBottomId);
  if (!bottomGarment || bottomGarment.type !== 'bottom') {
    bottomGarment = findMatchingBottom(selectedGarment);
    if (bottomGarment) {
      selectedBottomId = bottomGarment.id;
    }
  }

  const availableBottoms = allCatalogGarments.filter(g => 
    g.type === 'bottom' && 
    (g.section || '').toLowerCase() === (selectedGarment.section || '').toLowerCase()
  );

  let topImg = selectedGarment.image;
  if (!topImg.startsWith('http')) {
    if (!topImg.startsWith('/')) topImg = '/' + topImg;
    if (!topImg.startsWith('/static/')) topImg = '/static/' + topImg.replace(/^\//, '');
    topImg = `${API_BASE}${topImg}`;
  }

  let botImg = bottomGarment ? bottomGarment.image : '';
  if (botImg && !botImg.startsWith('http')) {
    if (!botImg.startsWith('/')) botImg = '/' + botImg;
    if (!botImg.startsWith('/static/')) botImg = '/static/' + botImg.replace(/^\//, '');
    botImg = `${API_BASE}${botImg}`;
  }

  const bottomOptionsHtml = availableBottoms.map(b => {
    const isCur = bottomGarment && b.id === bottomGarment.id;
    return `<option value="${b.id}" ${isCur ? 'selected' : ''}>${b.name}</option>`;
  }).join('');

  box.innerHTML = `
    <div style="background:linear-gradient(135deg, rgba(125,224,199,0.08), rgba(255,255,255,0.02)); border:1px solid rgba(125,224,199,0.35); border-radius:12px; padding:14px;">
      <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:12px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:6px;">
        <span style="font-size:0.75rem; font-weight:700; color:var(--teal); display:flex; align-items:center; gap:6px;">
          <span>✨</span> Coordinated Full Look (Selected Top + Matching Bottom)
        </span>
        <span style="font-size:0.68rem; color:var(--mist); font-family:var(--font-mono);">Upper + Lower Body Try-On</span>
      </div>

      <div style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
        <!-- Left: Selected Top -->
        <div style="flex:1; display:flex; align-items:center; gap:10px; background:rgba(255,255,255,0.03); border:1px solid var(--panel-line); border-radius:10px; padding:8px 10px;">
          <img src="${topImg}" alt="${selectedGarment.name}" style="width:48px; height:58px; object-fit:contain; background:#130f20; border-radius:6px; padding:3px;">
          <div style="min-width:0;">
            <span style="font-size:0.65rem; color:var(--teal); font-weight:600; text-transform:uppercase;">Selected Top</span>
            <p style="font-size:0.82rem; font-weight:600; color:var(--white); margin:2px 0 0 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${selectedGarment.name}</p>
          </div>
        </div>

        <!-- Center Plus -->
        <div style="font-size:1.2rem; font-weight:700; color:var(--teal); padding:0 4px;">+</div>

        <!-- Right: Matching Bottom -->
        <div style="flex:1; display:flex; align-items:center; gap:10px; background:rgba(255,255,255,0.03); border:1px solid rgba(125,224,199,0.3); border-radius:10px; padding:8px 10px;">
          ${bottomGarment ? `
            <img src="${botImg}" alt="${bottomGarment.name}" style="width:48px; height:58px; object-fit:contain; background:#130f20; border-radius:6px; padding:3px;">
            <div style="min-width:0; flex:1;">
              <span style="font-size:0.65rem; color:var(--teal); font-weight:600; text-transform:uppercase;">Matching Bottom</span>
              <p style="font-size:0.82rem; font-weight:600; color:var(--white); margin:2px 0 0 0; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${bottomGarment.name}</p>
            </div>
          ` : `
            <p style="font-size:0.8rem; color:var(--mist); margin:0;">No bottom selected</p>
          `}
        </div>
      </div>

      <!-- Manual Bottom Switcher -->
      <div style="margin-top:10px; display:flex; align-items:center; justify-content:space-between; gap:10px; background:rgba(0,0,0,0.25); border-radius:8px; padding:6px 10px;">
        <label for="bottomGarmentSelect" style="font-size:0.72rem; color:var(--mist); white-space:nowrap; font-weight:500;">
          Switch Matching Bottom:
        </label>
        <select id="bottomGarmentSelect" onchange="changeBottomManually(this.value)" 
          style="flex:1; background:#141022; color:var(--white); border:1px solid rgba(125,224,199,0.4); border-radius:6px; padding:4px 8px; font-size:0.75rem; cursor:pointer; outline:none;">
          ${bottomOptionsHtml}
        </select>
      </div>
    </div>
  `;
}

window.changeBottomManually = function(botId) {
  selectedBottomId = parseInt(botId);
  document.querySelectorAll('#garmentCards .measure-card').forEach(c => {
    if (c.id !== `garmentCard_${selectedGarmentId}`) {
      c.style.border = '1px solid var(--panel-line)';
      c.style.background = 'rgba(255,255,255,0.02)';
    }
  });
  const bEl = document.getElementById(`garmentCard_${selectedBottomId}`);
  if (bEl && selectedBottomId !== selectedGarmentId) {
    bEl.style.border = '1px dashed var(--teal)';
    bEl.style.background = 'rgba(125,224,199,0.04)';
  }
  updateActiveOutfitPreview();
  checkTryonReady();
};

function renderGarmentCard(g) {
  let imgSrc = g.image;
  if (!imgSrc.startsWith('http')) {
    if (!imgSrc.startsWith('/')) imgSrc = '/' + imgSrc;
    if (!imgSrc.startsWith('/static/')) imgSrc = '/static/' + imgSrc.replace(/^\//, '');
    imgSrc = `${API_BASE}${imgSrc}`;
  }
  const isSelected = selectedGarmentId === g.id;
  const isBottomMatch = selectedBottomId === g.id && selectedGarmentId !== g.id;
  
  let borderStyle = '1px solid var(--panel-line)';
  let bgStyle = 'rgba(255,255,255,0.02)';
  if (isSelected) {
    borderStyle = '2px solid var(--teal)';
    bgStyle = 'rgba(125,224,199,0.1)';
  } else if (isBottomMatch) {
    borderStyle = '1px dashed var(--teal)';
    bgStyle = 'rgba(125,224,199,0.04)';
  }

  const typeBadge = g.type === 'full' 
    ? '<span style="font-size:0.62rem; color:#f0c674; background:rgba(240,198,116,0.12); padding:1px 6px; border-radius:3px; font-weight:600;">Full Outfit</span>'
    : (g.type === 'top' 
       ? '<span style="font-size:0.62rem; color:var(--teal); background:rgba(125,224,199,0.12); padding:1px 6px; border-radius:3px; font-weight:600;">Top</span>'
       : '<span style="font-size:0.62rem; color:#8abeb7; background:rgba(138,190,183,0.12); padding:1px 6px; border-radius:3px; font-weight:600;">Bottom</span>');

  return `
    <div id="garmentCard_${g.id}" class="measure-card garment-card-item" 
      style="cursor:pointer; text-align:center; padding:14px; border-radius:14px; border:${borderStyle}; background:${bgStyle}; transition:all 0.18s ease; display:flex; flex-direction:column; justify-content:space-between;" 
      onclick="selectGarment(${g.id})">
      <div style="width:100%; height:220px; border-radius:10px; overflow:hidden; background:#130f20; border:1px solid rgba(255,255,255,0.05); display:flex; align-items:center; justify-content:center; margin-bottom:12px; padding:10px;">
        <img src="${imgSrc}" alt="${g.name}" style="max-width:100%; max-height:100%; width:auto; height:auto; object-fit:contain; filter:drop-shadow(0 6px 12px rgba(0,0,0,0.5));">
      </div>
      <div>
        <p style="font-weight:600; font-size:0.92rem; line-height:1.4; margin-bottom:8px; color:var(--white);">${g.name}</p>
        <div style="display:flex; justify-content:center; gap:6px; align-items:center; flex-wrap:wrap;">
          <span style="font-size:0.7rem; color:var(--teal); background:rgba(125,224,199,0.12); padding:2px 8px; border-radius:4px; font-weight:600;">${g.category || 'Dress'}</span>
          ${typeBadge}
        </div>
      </div>
    </div>
  `;
}

function renderCatalog() {
  const garmentCards = document.getElementById('garmentCards');
  if (!garmentCards) return;

  // Filter garments by active collection (girls/boys)
  let items = allCatalogGarments.filter(g => (g.section || 'girls').toLowerCase() === activeCollection.toLowerCase());

  // Further filter by specific dress category if not 'all'
  if (activeCategory && activeCategory.toLowerCase() !== 'all') {
    items = items.filter(g => (g.category || '').toLowerCase() === activeCategory.toLowerCase());
  }

  if (items.length === 0) {
    garmentCards.innerHTML = `
      <div style="text-align:center; padding:36px 16px; color:var(--mist); font-size:0.88rem;">
        No garments found in this category.
      </div>
    `;
    return;
  }

  // If viewing "all", group by category headings for a clean, organized experience
  if (activeCategory.toLowerCase() === 'all') {
    const categoriesInCollection = activeCollection === 'girls' 
      ? ['Saree', 'Chudithar', 'Top & Skirt', 'Crop Top', 'T-Shirt', 'Bottoms']
      : ['Shirt & Pant', 'T-Shirt', 'Bottoms'];

    let html = '';
    categoriesInCollection.forEach(catName => {
      const catItems = items.filter(g => (g.category || '').toLowerCase() === catName.toLowerCase());
      if (catItems.length === 0) return;

      html += `
        <div style="margin-bottom:26px;">
          <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:14px; border-bottom:1px solid rgba(255,255,255,0.08); padding-bottom:8px;">
            <span style="font-family:var(--font-mono); font-size:0.82rem; color:var(--teal); text-transform:uppercase; letter-spacing:0.08em; font-weight:600;">
              ${catName} (${catItems.length})
            </span>
          </div>
          <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap:18px;">
            ${catItems.map(g => renderGarmentCard(g)).join('')}
          </div>
        </div>
      `;
    });
    garmentCards.innerHTML = html;
  } else {
    // Single category grid
    garmentCards.innerHTML = `
      <div style="display:grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap:18px;">
        ${items.map(g => renderGarmentCard(g)).join('')}
      </div>
    `;
  }

  // Ensure current selection is visibly styled
  if (selectedGarmentId) {
    const el = document.getElementById(`garmentCard_${selectedGarmentId}`);
    if (el) {
      el.style.border = '2px solid var(--teal)';
      el.style.background = 'rgba(125,224,199,0.1)';
    }
  } else if (items.length > 0) {
    selectGarment(items[0].id);
  }
}

// Load Catalog Garments
async function loadCatalogGarments() {
  try {
    const res = await fetch(`${API_BASE}/api/garments`);
    const data = await res.json();
    if (!data.success || !data.garments) return;

    allCatalogGarments = data.garments;
    renderCategoryPills();
    renderCatalog();

    if (allCatalogGarments.length > 0 && !selectedGarmentId) {
      selectGarment(allCatalogGarments[0].id);
    }
  } catch (err) {
    console.warn('Could not load garments catalog:', err);
  }
}

window.selectGarment = function(id) {
  const g = allCatalogGarments.find(item => item.id === id);
  if (!g) return;

  if (g.type === 'bottom') {
    // Bottom clicked directly
    selectedBottomId = id;
    const curTop = allCatalogGarments.find(item => item.id === selectedGarmentId);
    if (!curTop || curTop.type !== 'top') {
      const tops = allCatalogGarments.filter(item => 
        item.type === 'top' && 
        (item.section || '').toLowerCase() === (g.section || '').toLowerCase()
      );
      if (tops.length > 0) {
        selectedGarmentId = tops[0].id;
      }
    }
  } else {
    // Full dress or Top clicked
    selectedGarmentId = id;
    if (g.type === 'top') {
      const matchBot = findMatchingBottom(g);
      selectedBottomId = matchBot ? matchBot.id : null;
    } else {
      selectedBottomId = null;
    }
  }

  // Update visual card outlines
  document.querySelectorAll('#garmentCards .measure-card').forEach(c => {
    c.style.border = '1px solid var(--panel-line)';
    c.style.background = 'rgba(255,255,255,0.02)';
  });
  const el = document.getElementById(`garmentCard_${selectedGarmentId}`);
  if (el) {
    el.style.border = '2px solid var(--teal)';
    el.style.background = 'rgba(125,224,199,0.1)';
  }
  if (selectedBottomId && selectedBottomId !== selectedGarmentId) {
    const bEl = document.getElementById(`garmentCard_${selectedBottomId}`);
    if (bEl) {
      bEl.style.border = '1px dashed var(--teal)';
      bEl.style.background = 'rgba(125,224,199,0.04)';
    }
  }

  updateActiveOutfitPreview();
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
      if (selectedBottomId) {
        bodyPayload.bottom_id = selectedBottomId;
      }
      bodyPayload.outfit_type = activeOutfitType;
    } else {
      bodyPayload.custom_garment_filename = customGarmentFilename;
      bodyPayload.outfit_type = 'full';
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