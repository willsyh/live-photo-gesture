// ==================== FOTO LDR (ldr.html) ====================
// Dua orang di tempat berbeda foto bareng dalam satu strip; tiap kotak dibagi dua.
// Koneksi WebRTC lewat PeerJS (server penghubung gratis, tanpa backend sendiri).
// Pembuat room (host) selalu di kiri, yang gabung (guest) di kanan.
// Saat foto diambil, tiap orang memotret kameranya sendiri lalu mengirim hasilnya
// ke pasangan, jadi strip di dua layar sama dan tajam (bukan tangkapan video call).

const $ = id => document.getElementById(id);

// Popup awal di Photobooth Gesture tidak perlu muncul lagi di sesi ini.
try { sessionStorage.setItem('onboardingSeen', '1'); } catch (e) { /* sessionStorage tidak tersedia */ }

// ---------- Pilihan ----------
const STRIP_STYLES = [
    { id: 'cream', name: 'Krem', bg: '#efe6d2', text: '#1a1a1a', outline: null, sub: '#5c5345', deco: 'dots' },
    { id: 'pink', name: 'Pink', bg: '#f7a1cb', text: '#ffffff', outline: '#9d174d', sub: '#831843', deco: 'hearts' },
    { id: 'blue', name: 'Biru', bg: '#2459e0', text: '#ffffff', outline: '#0b2a7a', sub: '#dbe7ff', deco: 'sparkle' },
    { id: 'green', name: 'Hijau', bg: '#2f8a55', text: '#ffffff', outline: '#123d26', sub: '#d7f5e2', deco: 'dots' },
    { id: 'black', name: 'Hitam', bg: '#151515', text: '#ffffff', outline: '#000000', sub: '#bdbdbd', deco: 'sparkle' },
    { id: 'film', name: 'Film', bg: '#111111', text: '#f5a524', outline: '#000000', sub: '#f5a524', deco: 'film' }
];

// css = filter canvas; tint = lapisan warna tipis di atas foto (opsional)
const FILTERS = [
    { id: 'natural', name: 'Natural', css: 'none' },
    { id: 'bw', name: 'B&W', css: 'grayscale(1) contrast(1.12)' },
    { id: 'film', name: 'Film', css: 'contrast(1.12) saturate(1.15) brightness(0.97)', tint: 'rgba(255, 214, 140, 0.14)' },
    { id: 'warm', name: 'Warm', css: 'saturate(1.15) brightness(1.03)', tint: 'rgba(255, 150, 60, 0.16)' },
    { id: 'cool', name: 'Cool', css: 'saturate(0.92) brightness(1.04)', tint: 'rgba(70, 130, 255, 0.16)' },
    { id: 'soft', name: 'Soft', css: 'brightness(1.08) contrast(0.88) saturate(0.9)', tint: 'rgba(255, 230, 240, 0.12)' }
];

const COUNTS = [
    { id: '3', name: '3 foto' },
    { id: '4', name: '4 foto' }
];

const MAX_SHOTS = 4;
const SITE_DOMAIN = 'LIVE-PHOTO-GESTURE.VERCEL.APP';

// ---------- Ukuran strip ----------
// Tiap kotak: bingkai putih, lalu dua foto (kiri host, kanan guest) dipisah garis putih.
const STRIP = { w: 600, slotX: 40, slotW: 520, slotH: 390, top: 70, gap: 26, bottom: 196, border: 10, divider: 8, radius: 16 };
const HALF_W = (STRIP.slotW - STRIP.border * 2 - STRIP.divider) / 2;
const HALF_H = STRIP.slotH - STRIP.border * 2;
const PHOTO_SCALE = 2; // foto disimpan 2x supaya tajam di hasil akhir (1200px)

// ---------- Koneksi ----------
const PEER_PREFIX = 'lpg-ldr-';
const CODE_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // tanpa 0/O, 1/I/L supaya tidak tertukar
const CODE_LENGTH = 6;
const JOIN_TIMEOUT_MS = 20000;
const VIDEO_WAIT_MS = 12000;
const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
// Tab yang ditutup mendadak tidak selalu memutus WebRTC dengan rapi,
// jadi dua browser saling kirim tanda "masih di sini".
const PING_EVERY_MS = 3000;
const PARTNER_TIMEOUT_MS = 15000;

// ---------- Simpan pengaturan ----------
function readSetting(key, fallback) {
    try {
        return localStorage.getItem(key) ?? fallback;
    } catch (e) {
        return fallback;
    }
}

function saveSetting(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (e) { /* localStorage tidak tersedia */ }
}

const findById = (list, id, fallback) => list.find(x => x.id === id) || fallback;

function cleanName(value, max = 12) {
    return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max);
}

function emptyShot() {
    return { take: null, photos: { host: null, guest: null }, partnerReal: false };
}

const state = {
    role: null, // 'host' | 'guest'
    code: '',
    connected: false,
    style: readSetting('ldrStyle', 'cream'),
    count: readSetting('ldrCount', '4') === '3' ? 3 : 4,
    filter: readSetting('ldrFilter', 'natural'),
    title: '',
    myName: cleanName(readSetting('ldrName', '')),
    partnerName: '',
    shots: Array.from({ length: MAX_SHOTS }, emptyShot),
    current: 0,
    shooting: false,
    auto: false,
    mic: true
};

if (!STRIP_STYLES.some(s => s.id === state.style)) state.style = 'cream';
if (!FILTERS.some(f => f.id === state.filter)) state.filter = 'natural';

const mySide = () => state.role || 'host';
const partnerSide = () => (mySide() === 'host' ? 'guest' : 'host');

// ---------- Kamera ----------
const localVideo = $('ldrLocalVideo');
const remoteVideo = $('ldrRemoteVideo');
let localStream = null;

function localReady() {
    return Boolean(localStream && localVideo.readyState >= 2 && localVideo.videoWidth);
}

function remoteReady() {
    return Boolean(remoteVideo.srcObject && remoteVideo.readyState >= 2 && remoteVideo.videoWidth);
}

async function ensureCamera() {
    if (localStream) return true;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setLobbyStatus('Browser ini tidak mendukung kamera. Coba Chrome atau Safari terbaru.', true);
        return false;
    }
    setLobbyStatus('Meminta izin kamera dan mic...');
    const video = { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } };
    try {
        localStream = await navigator.mediaDevices.getUserMedia({
            video,
            audio: { echoCancellation: true, noiseSuppression: true }
        });
    } catch (err) {
        // mic ditolak atau tidak ada: tetap jalan dengan video saja
        try {
            localStream = await navigator.mediaDevices.getUserMedia({ video, audio: false });
        } catch (err2) {
            console.error('Kamera gagal:', err2);
            localStream = null;
            setLobbyStatus('Kamera tidak bisa dibuka. Izinkan akses kamera di browser, lalu coba lagi.', true);
            return false;
        }
    }
    localVideo.srcObject = localStream;
    try { await localVideo.play(); } catch (e) { /* diputar ulang saat siap */ }
    state.mic = true;
    updateMicButton();
    markDirty();
    return true;
}

function stopCamera() {
    if (localStream) localStream.getTracks().forEach(t => t.stop());
    localStream = null;
    localVideo.srcObject = null;
}

function hasMic() {
    return Boolean(localStream && localStream.getAudioTracks().length);
}

function setMic(on) {
    state.mic = on;
    if (localStream) localStream.getAudioTracks().forEach(t => { t.enabled = on; });
    updateMicButton();
}

// Potong gambar video seukuran setengah kotak (cover), di-mirror ala kamera selfie
function snapshotHalf(source) {
    const c = document.createElement('canvas');
    c.width = Math.round(HALF_W * PHOTO_SCALE);
    c.height = Math.round(HALF_H * PHOTO_SCALE);
    drawCover(c.getContext('2d'), source, 0, 0, c.width, c.height, true);
    return c;
}

function canvasToBlob(canvas, type = 'image/jpeg', quality = 0.88) {
    return new Promise((resolve, reject) => {
        try {
            canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Gagal membuat gambar'))), type, quality);
        } catch (err) {
            reject(err);
        }
    });
}

async function bytesToImage(data) {
    const blob = new Blob([data], { type: 'image/jpeg' });
    if (window.createImageBitmap) return createImageBitmap(blob);
    const url = URL.createObjectURL(blob);
    try {
        const img = new Image();
        img.src = url;
        await img.decode();
        return img;
    } finally {
        URL.revokeObjectURL(url);
    }
}

// ---------- Menggambar strip ----------
function drawCover(ctx, src, x, y, w, h, flip) {
    const sw0 = src.videoWidth || src.naturalWidth || src.width;
    const sh0 = src.videoHeight || src.naturalHeight || src.height;
    if (!sw0 || !sh0) return;
    const scale = Math.max(w / sw0, h / sh0);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (sw0 - sw) / 2;
    const sy = (sh0 - sh) / 2;
    ctx.save();
    if (flip) {
        ctx.translate(x + w, y);
        ctx.scale(-1, 1);
        ctx.drawImage(src, sx, sy, sw, sh, 0, 0, w, h);
    } else {
        ctx.drawImage(src, sx, sy, sw, sh, x, y, w, h);
    }
    ctx.restore();
}

function seededRandom(seed) {
    let s = seed >>> 0;
    return () => {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function heartPath(ctx, cx, cy, size) {
    const s = size / 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy + s * 0.9);
    ctx.bezierCurveTo(cx - s * 1.3, cy - s * 0.1, cx - s * 0.6, cy - s * 1.1, cx, cy - s * 0.4);
    ctx.bezierCurveTo(cx + s * 0.6, cy - s * 1.1, cx + s * 1.3, cy - s * 0.1, cx, cy + s * 0.9);
    ctx.closePath();
}

function sparklePath(ctx, cx, cy, size) {
    const s = size / 2;
    const k = s * 0.22;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s);
    ctx.quadraticCurveTo(cx + k, cy - k, cx + s, cy);
    ctx.quadraticCurveTo(cx + k, cy + k, cx, cy + s);
    ctx.quadraticCurveTo(cx - k, cy + k, cx - s, cy);
    ctx.quadraticCurveTo(cx - k, cy - k, cx, cy - s);
    ctx.closePath();
}

function stripSize(count) {
    return { W: STRIP.w, H: STRIP.top + count * STRIP.slotH + (count - 1) * STRIP.gap + STRIP.bottom };
}

function slotRect(i) {
    return { x: STRIP.slotX, y: STRIP.top + i * (STRIP.slotH + STRIP.gap), w: STRIP.slotW, h: STRIP.slotH };
}

function halfRect(slot, side) {
    const x = slot.x + STRIP.border + (side === 'guest' ? HALF_W + STRIP.divider : 0);
    return { x, y: slot.y + STRIP.border, w: HALF_W, h: HALF_H };
}

function currentStyle() {
    return findById(STRIP_STYLES, state.style, STRIP_STYLES[0]);
}

function currentFilter() {
    return findById(FILTERS, state.filter, FILTERS[0]);
}

function nameOf(side) {
    return side === mySide() ? state.myName : state.partnerName;
}

function stripTitle() {
    const custom = state.title.trim();
    if (custom) return custom.toUpperCase();
    const host = nameOf('host');
    const guest = nameOf('guest');
    if (host && guest) return `${host} & ${guest}`.toUpperCase();
    return 'KAMU & AKU';
}

function dateText() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${String(d.getFullYear()).slice(-2)}`;
}

function fitFont(ctx, text, weightFamily, maxSize, maxWidth) {
    let size = maxSize;
    ctx.font = `${size}px ${weightFamily}`;
    while (size > 16 && ctx.measureText(text).width > maxWidth) {
        size -= 2;
        ctx.font = `${size}px ${weightFamily}`;
    }
    return size;
}

function drawDecor(ctx, style, W, H) {
    const rand = seededRandom(23);
    ctx.save();
    if (style.deco === 'film') {
        ctx.fillStyle = '#f7f4ec';
        for (let y = 14; y < H - 20; y += 38) {
            roundRect(ctx, 10, y, 16, 22, 4);
            ctx.fill();
            roundRect(ctx, W - 26, y, 16, 22, 4);
            ctx.fill();
        }
    } else if (style.deco === 'hearts') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        for (let i = 0; i < 26; i++) {
            heartPath(ctx, rand() * W, rand() * H, 10 + rand() * 16);
            ctx.fill();
        }
    } else if (style.deco === 'sparkle') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        for (let i = 0; i < 30; i++) {
            sparklePath(ctx, rand() * W, rand() * H, 6 + rand() * 14);
            ctx.fill();
        }
    } else {
        ctx.fillStyle = style.text === '#ffffff' ? 'rgba(255, 255, 255, 0.28)' : 'rgba(26, 26, 26, 0.16)';
        for (let i = 0; i < 70; i++) {
            ctx.beginPath();
            ctx.arc(rand() * W, rand() * H, 1.5 + rand() * 2.5, 0, Math.PI * 2);
            ctx.fill();
        }
    }
    ctx.restore();
}

function drawPlaceholder(ctx, r, lines) {
    ctx.save();
    ctx.fillStyle = '#2b2b2b';
    ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = '22px "Patrick Hand", cursive';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const mid = r.y + r.h / 2 - ((lines.length - 1) * 26) / 2;
    lines.forEach((line, i) => ctx.fillText(line, r.x + r.w / 2, mid + i * 26));
    ctx.restore();
}

function drawNameTag(ctx, r, text) {
    if (!text) return;
    ctx.save();
    ctx.font = '600 15px Oswald, sans-serif';
    const label = text.toUpperCase();
    const w = Math.min(ctx.measureText(label).width + 18, r.w - 16);
    const x = r.x + 8;
    const y = r.y + r.h - 34;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
    roundRect(ctx, x, y, w, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#1a1a1a';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 9, y + 12.5, w - 18);
    ctx.restore();
}

// Sumber gambar satu sisi: foto yang sudah diambil, atau video langsung (pratinjau)
function halfSource(shot, side, live) {
    if (shot.photos[side]) return { img: shot.photos[side], flip: false };
    if (!live) return null;
    if (side === mySide()) return localReady() ? { img: localVideo, flip: true } : null;
    return remoteReady() ? { img: remoteVideo, flip: true } : null;
}

function placeholderLines(side, live) {
    if (!live) return ['(kosong)'];
    if (side === mySide()) return ['kamera kamu', 'belum siap'];
    if (!state.connected) return ['menunggu', 'pasangan...'];
    return ['video pasangan', 'belum masuk'];
}

function drawSlot(ctx, i, live, filter) {
    const slot = slotRect(i);
    const shot = state.shots[i];
    const isLive = live && i === state.current;

    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.18)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 4;
    ctx.fillStyle = '#ffffff';
    roundRect(ctx, slot.x, slot.y, slot.w, slot.h, STRIP.radius);
    ctx.fill();
    ctx.restore();

    ['host', 'guest'].forEach(side => {
        const r = halfRect(slot, side);
        const src = halfSource(shot, side, isLive);
        ctx.save();
        roundRect(ctx, r.x, r.y, r.w, r.h, 8);
        ctx.clip();
        if (src) {
            ctx.filter = filter.css;
            drawCover(ctx, src.img, r.x, r.y, r.w, r.h, src.flip);
            ctx.filter = 'none';
            if (filter.tint) {
                ctx.fillStyle = filter.tint;
                ctx.fillRect(r.x, r.y, r.w, r.h);
            }
        } else {
            drawPlaceholder(ctx, r, placeholderLines(side, isLive));
        }
        ctx.restore();

        // di pratinjau tanpa nama tetap ada label supaya tahu sisi mana punya siapa
        const name = nameOf(side) || (live ? (side === mySide() ? 'kamu' : 'dia') : '');
        drawNameTag(ctx, r, name);
    });

    if (isLive && !shot.photos.host && !shot.photos.guest) {
        ctx.save();
        ctx.strokeStyle = '#ef4444';
        ctx.lineWidth = 4;
        ctx.setLineDash([12, 8]);
        roundRect(ctx, slot.x - 5, slot.y - 5, slot.w + 10, slot.h + 10, STRIP.radius + 4);
        ctx.stroke();
        ctx.restore();
    }
}

function renderStrip(ctx, live) {
    const style = currentStyle();
    const filter = currentFilter();
    const { W, H } = stripSize(state.count);

    ctx.save();
    ctx.fillStyle = style.bg;
    ctx.fillRect(0, 0, W, H);
    drawDecor(ctx, style, W, H);

    // judul atas
    ctx.fillStyle = style.sub;
    ctx.font = '600 22px Oswald, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const top = 'LONG DISTANCE · SAME FRAME';
    ctx.fillText(top, W / 2, STRIP.top / 2 + 2);
    const tw = ctx.measureText(top).width;
    heartPath(ctx, W / 2 - tw / 2 - 18, STRIP.top / 2 + 2, 16);
    ctx.fill();
    heartPath(ctx, W / 2 + tw / 2 + 18, STRIP.top / 2 + 2, 16);
    ctx.fill();

    for (let i = 0; i < state.count; i++) drawSlot(ctx, i, live, filter);

    // tulisan bawah
    const base = STRIP.top + state.count * STRIP.slotH + (state.count - 1) * STRIP.gap;
    const title = stripTitle();
    const family = '"Archivo Black", Impact, sans-serif';
    const size = fitFont(ctx, title, family, 50, STRIP.slotW);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const ty = base + 50 + size * 0.7;
    if (style.outline) {
        ctx.lineJoin = 'round';
        ctx.lineWidth = 8;
        ctx.strokeStyle = style.outline;
        ctx.strokeText(title, W / 2, ty);
    }
    ctx.fillStyle = style.text;
    ctx.fillText(title, W / 2, ty);

    ctx.fillStyle = style.sub;
    ctx.font = '700 18px "Space Mono", monospace';
    ctx.fillText(`BEDA KOTA, SATU FRAME · ${dateText()}`, W / 2, ty + 40);
    ctx.font = '400 13px "Space Mono", monospace';
    ctx.fillText(SITE_DOMAIN, W / 2, H - 22);
    ctx.restore();
}

// ---------- Pratinjau ----------
const preview = $('ldrPreview');
const previewCtx = preview.getContext('2d');
let dirty = true;

function markDirty() {
    dirty = true;
}

function drawPreview() {
    const { W, H } = stripSize(state.count);
    if (preview.width !== W || preview.height !== H) {
        preview.width = W;
        preview.height = H;
    }
    renderStrip(previewCtx, true);
}

let lastFrame = 0;
function loop(t) {
    const shot = state.shots[state.current];
    const liveNeeded = !$('ldrMain').hidden && (!shot.photos.host || !shot.photos.guest) && (localReady() || remoteReady());
    // video digambar ~24 kali per detik; selain itu hanya saat ada perubahan
    if (dirty || (liveNeeded && t - lastFrame > 40)) {
        drawPreview();
        dirty = false;
        lastFrame = t;
    }
    requestAnimationFrame(loop);
}

// ---------- Koneksi (PeerJS) ----------
let peer = null;
let conn = null;
let call = null;
let joinTimer = null;
let videoTimer = null;
let lastSeen = 0;

function makeCode() {
    const bytes = new Uint8Array(CODE_LENGTH);
    crypto.getRandomValues(bytes);
    return Array.from(bytes, b => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

function normalizeCode(value) {
    return String(value || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, CODE_LENGTH);
}

function peerIdFor(code) {
    return PEER_PREFIX + code.toLowerCase();
}

function inviteLink() {
    return `${location.origin}${location.pathname}?room=${state.code}`;
}

function send(msg) {
    if (conn && conn.open) conn.send(msg);
}

function peerAvailable() {
    if (typeof Peer === 'function') return true;
    setLobbyStatus('Layanan koneksi gagal dimuat. Cek internet, lalu muat ulang halaman.', true);
    return false;
}

async function createRoom() {
    if (!peerAvailable()) return;
    setLobbyBusy(true);
    if (!(await ensureCamera())) {
        setLobbyBusy(false);
        return;
    }
    state.role = 'host';
    setLobbyStatus('Membuat room...');
    openHostPeer(makeCode());
}

function openHostPeer(code) {
    const p = new Peer(peerIdFor(code));
    peer = p;
    p.on('open', () => {
        if (peer !== p) return;
        state.code = code;
        // 'open' muncul lagi setiap tersambung ulang ke server; booth cukup dibuka sekali
        if ($('ldrMain').hidden) showBooth();
    });
    p.on('connection', c => {
        if (peer !== p) return;
        // room cuma untuk dua orang; yang sama boleh masuk lagi (sambung ulang)
        if (conn && conn.open && conn.peer !== c.peer) {
            c.on('open', () => {
                c.send({ type: 'full' });
                setTimeout(() => c.close(), 800);
            });
            return;
        }
        attachConn(c);
    });
    p.on('call', c => {
        if (peer !== p) return;
        if (conn && c.peer !== conn.peer) {
            c.close();
            return;
        }
        c.answer(localStream);
        attachCall(c);
    });
    p.on('disconnected', () => {
        if (peer === p && !p.destroyed) p.reconnect();
    });
    p.on('error', err => {
        if (peer !== p) return;
        if (err.type === 'unavailable-id') {
            p.destroy();
            openHostPeer(makeCode()); // kode sudah dipakai orang lain
            return;
        }
        handlePeerError(err);
    });
}

async function joinRoom() {
    const code = normalizeCode($('ldrCodeInput').value);
    $('ldrCodeInput').value = code;
    if (code.length !== CODE_LENGTH) {
        setLobbyStatus(`Kode room terdiri dari ${CODE_LENGTH} huruf/angka.`, true);
        $('ldrCodeInput').focus();
        return;
    }
    if (!peerAvailable()) return;
    setLobbyBusy(true);
    if (!(await ensureCamera())) {
        setLobbyBusy(false);
        return;
    }
    state.role = 'guest';
    state.code = code;
    setLobbyStatus(`Menghubungkan ke room ${code}...`);

    const p = new Peer();
    peer = p;
    p.on('open', () => {
        if (peer === p) connectToHost();
    });
    p.on('disconnected', () => {
        if (peer === p && !p.destroyed) p.reconnect();
    });
    p.on('error', err => {
        if (peer === p) handlePeerError(err);
    });
}

function connectToHost() {
    const hostId = peerIdFor(state.code);
    clearTimeout(joinTimer);
    joinTimer = setTimeout(() => {
        if (state.connected) return;
        if ($('ldrMain').hidden) {
            leaveRoom(false);
            setLobbyStatus(`Room ${state.code || ''} tidak merespons. Pastikan pasanganmu masih membuka halaman room-nya, lalu coba lagi.`, true);
        } else {
            setRoomHint('Belum bisa tersambung lagi. Coba tekan "Sambung lagi" sebentar lagi.');
            refreshRoomUI();
        }
    }, JOIN_TIMEOUT_MS);
    attachConn(peer.connect(hostId, { reliable: true }));
    attachCall(peer.call(hostId, localStream));
}

function attachConn(c) {
    const old = conn;
    conn = c;
    if (old && old !== c) old.close();
    c.on('open', () => {
        if (conn === c) onConnected();
    });
    c.on('data', msg => {
        if (conn !== c) return;
        lastSeen = Date.now();
        handleMessage(msg);
    });
    c.on('close', () => {
        if (conn === c) onPartnerLeft();
    });
    c.on('error', err => console.warn('Koneksi data:', err));
}

function attachCall(c) {
    const old = call;
    call = c;
    if (old && old !== c) old.close();
    c.on('stream', s => {
        if (call !== c) return;
        remoteVideo.srcObject = s;
        playRemote();
        markDirty();
    });
    c.on('close', () => {
        if (call !== c) return;
        remoteVideo.srcObject = null;
        markDirty();
    });
    c.on('error', err => console.warn('Video call:', err));
}

// Suara pasangan butuh izin putar dari browser; kalau ditolak, putar di klik berikutnya
function playRemote() {
    remoteVideo.muted = false;
    remoteVideo.play().catch(() => {
        const retry = () => {
            remoteVideo.play().catch(() => {});
            document.removeEventListener('pointerdown', retry);
            document.removeEventListener('keydown', retry);
        };
        document.addEventListener('pointerdown', retry);
        document.addEventListener('keydown', retry);
        setRoomHint('Ketuk di mana saja untuk mendengar suara pasangan.');
    });
}

function onConnected() {
    clearTimeout(joinTimer);
    state.connected = true;
    lastSeen = Date.now();
    send({ type: 'hello', name: state.myName });
    if (state.role === 'host') sendSettings();
    resendMyPhotos();
    if ($('ldrMain').hidden) showBooth();
    setRoomHint('');
    refreshRoomUI();
    refreshShootUI();

    clearTimeout(videoTimer);
    videoTimer = setTimeout(() => {
        if (state.connected && !remoteReady()) {
            setRoomHint('Video pasangan belum masuk. Biasanya karena jaringan (Wi-Fi kantor/kampus, atau VPN). Coba ganti jaringan, lalu tekan "Keluar room" dan masuk lagi.');
        }
    }, VIDEO_WAIT_MS);
}

function onPartnerLeft() {
    if (!state.connected) return;
    state.connected = false;
    state.auto = false;
    state.partnerName = '';
    remoteVideo.srcObject = null;
    clearTimeout(videoTimer);
    setRoomHint(state.role === 'host'
        ? 'Pasanganmu keluar. Room masih terbuka; kirim link-nya lagi kalau mau lanjut.'
        : 'Koneksi ke pasangan terputus. Tekan "Sambung lagi" untuk masuk ke room yang sama.');
    refreshRoomUI();
    refreshShootUI();
}

function handlePeerError(err) {
    console.warn('PeerJS:', err.type, err);
    let text;
    switch (err.type) {
        case 'peer-unavailable':
            text = `Room ${state.code} tidak ditemukan. Cek lagi kodenya, atau minta pasanganmu buka room-nya dulu.`;
            break;
        case 'browser-incompatible':
            text = 'Browser ini belum mendukung video call. Coba Chrome atau Safari versi terbaru.';
            break;
        case 'network':
        case 'server-error':
        case 'socket-error':
        case 'socket-closed':
            text = 'Tidak bisa terhubung ke server penghubung. Cek internet, lalu coba lagi.';
            break;
        default:
            text = `Koneksi bermasalah (${err.type || 'tidak diketahui'}). Coba lagi sebentar.`;
    }
    if ($('ldrMain').hidden) {
        leaveRoom(false);
        setLobbyStatus(text, true);
    } else if (!state.connected) {
        // di dalam room: tampilkan pesannya, room tetap terbuka
        clearTimeout(joinTimer);
        setRoomHint(text);
        refreshRoomUI();
    }
}

function leaveRoom(toLobby = true) {
    clearTimeout(joinTimer);
    clearTimeout(videoTimer);
    state.auto = false;
    send({ type: 'bye' });
    const p = peer;
    peer = null;
    conn = null;
    call = null;
    if (p && !p.destroyed) p.destroy();
    remoteVideo.srcObject = null;
    state.connected = false;
    state.partnerName = '';
    state.role = null;
    state.code = '';
    state.title = '';
    $('ldrTitleInput').value = '';
    resetShots(false);
    setLobbyBusy(false);
    stopCamera();
    if (toLobby) {
        history.replaceState(null, '', location.pathname);
        showLobby();
    }
}

function reconnect() {
    if (state.role !== 'guest' || !peer || state.connected) return;
    setRoomHint('Menyambung lagi...');
    if (peer.disconnected) peer.reconnect();
    connectToHost();
}

// ---------- Pesan antar-browser ----------
function validIndex(i) {
    return Number.isInteger(i) && i >= 0 && i < MAX_SHOTS;
}

function handleMessage(msg) {
    if (!msg || typeof msg !== 'object') return;
    switch (msg.type) {
        case 'hello':
        case 'name':
            state.partnerName = cleanName(msg.name);
            refreshRoomUI();
            markDirty();
            break;
        case 'settings':
            applySettings(msg);
            break;
        case 'shoot':
            if (validIndex(msg.index) && !state.shooting) captureShot(msg.index, String(msg.take));
            break;
        case 'photo':
            receivePhoto(msg);
            break;
        case 'reset':
            resetShots(false);
            break;
        case 'bye': {
            const c = conn;
            onPartnerLeft();
            if (c) c.close();
            break;
        }
        case 'full':
            leaveRoom();
            setLobbyStatus('Room ini sudah penuh (maksimal 2 orang).', true);
            break;
    }
}

function sendSettings() {
    send({ type: 'settings', style: state.style, count: state.count, filter: state.filter, title: state.title });
}

function applySettings(msg) {
    if (STRIP_STYLES.some(s => s.id === msg.style)) state.style = msg.style;
    if (msg.count === 3 || msg.count === 4) state.count = msg.count;
    if (FILTERS.some(f => f.id === msg.filter)) state.filter = msg.filter;
    if (typeof msg.title === 'string') {
        state.title = cleanName(msg.title, 18);
        if (document.activeElement !== $('ldrTitleInput')) $('ldrTitleInput').value = state.title;
    }
    if (state.current >= state.count) state.current = 0;
    buildChoiceLists();
    refreshShootUI();
}

async function sendPhoto(index, take, canvas) {
    if (!canvas) return;
    try {
        const blob = await canvasToBlob(canvas);
        send({ type: 'photo', index, take, data: await blob.arrayBuffer() });
    } catch (err) {
        console.warn('Gagal kirim foto:', err);
    }
}

// Setelah sambung ulang, kirim lagi semua foto milik sendiri supaya strip pasangan lengkap
function resendMyPhotos() {
    state.shots.forEach((shot, i) => {
        const mine = shot.photos[mySide()];
        if (mine) sendPhoto(i, shot.take, mine);
    });
}

async function receivePhoto(msg) {
    if (!validIndex(msg.index) || !msg.data) return;
    const size = msg.data.byteLength ?? msg.data.size ?? 0;
    if (!size || size > MAX_PHOTO_BYTES) return;
    try {
        const img = await bytesToImage(msg.data);
        const shot = state.shots[msg.index];
        if (msg.take && shot.take !== msg.take && !state.shooting) shot.take = String(msg.take);
        shot.photos[partnerSide()] = img;
        shot.partnerReal = true;
        refreshShootUI();
    } catch (err) {
        console.warn('Foto pasangan rusak:', err);
    }
}

// ---------- Ambil foto ----------
const countdownOverlay = $('countdownOverlay');
const countdownNumber = $('countdownNumber');
const countdownLabel = $('countdownLabel');
const sleep = ms => new Promise(r => setTimeout(r, ms));

function flashEffect() {
    const flash = document.createElement('div');
    flash.className = 'ib-flash';
    document.body.appendChild(flash);
    setTimeout(() => {
        flash.style.opacity = '0';
        setTimeout(() => flash.remove(), 300);
    }, 80);
}

function nextEmptyShot() {
    return state.shots.slice(0, state.count).findIndex(s => !s.photos.host || !s.photos.guest);
}

function allShotsDone() {
    return nextEmptyShot() === -1;
}

function makeTake() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// Dipanggil di dua browser (yang menekan tombol & pasangannya) dengan take yang sama
async function captureShot(index, take) {
    state.shooting = true;
    const shot = state.shots[index];
    shot.take = take;
    shot.photos = { host: null, guest: null };
    shot.partnerReal = false;
    state.current = index;
    refreshShootUI();

    // di layar kecil pratinjau ada di atas; gulung ke sana supaya bisa lihat pose sendiri
    if (window.matchMedia('(max-width: 820px)').matches) {
        preview.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    countdownLabel.innerText = `Shot ${index + 1}`;
    countdownOverlay.style.display = 'flex';
    for (let i = 3; i >= 1; i--) {
        countdownNumber.innerText = i;
        countdownNumber.style.animation = 'none';
        countdownNumber.offsetHeight; // ulang animasi
        countdownNumber.style.animation = 'pulse 0.5s ease-in-out';
        await sleep(1000);
    }
    countdownOverlay.style.display = 'none';

    const mine = localReady() ? snapshotHalf(localVideo) : null;
    shot.photos[mySide()] = mine;
    // sementara pakai tangkapan video pasangan; diganti foto aslinya begitu sampai
    if (!shot.partnerReal) shot.photos[partnerSide()] = remoteReady() ? snapshotHalf(remoteVideo) : null;
    flashEffect();
    sendPhoto(index, take, mine);

    const next = nextEmptyShot();
    if (next !== -1) state.current = next;
    state.shooting = false;
    refreshShootUI();
}

async function startShot(index) {
    if (state.shooting || !state.connected) return false;
    const take = makeTake();
    send({ type: 'shoot', index, take });
    await captureShot(index, take);
    return true;
}

async function waitUntilIdle() {
    while (state.shooting) await sleep(150);
}

async function shootAll() {
    if (state.auto) {
        state.auto = false; // tombol berubah jadi "Berhenti"
        refreshShootUI();
        return;
    }
    state.auto = true;
    refreshShootUI();
    while (state.auto && state.connected) {
        await waitUntilIdle(); // pasangan mungkin sedang memotret
        const next = nextEmptyShot();
        if (next === -1 || !state.auto) break;
        await startShot(next);
        await sleep(1200); // jeda ganti pose
    }
    state.auto = false;
    refreshShootUI();
}

function resetShots(broadcast = true) {
    state.shots = Array.from({ length: MAX_SHOTS }, emptyShot);
    state.current = 0;
    if (broadcast) send({ type: 'reset' });
    refreshShootUI();
}

// ---------- Simpan ----------
function renderFinal() {
    const c = document.createElement('canvas');
    const { W, H } = stripSize(state.count);
    c.width = W * PHOTO_SCALE;
    c.height = H * PHOTO_SCALE;
    const ctx = c.getContext('2d');
    ctx.scale(PHOTO_SCALE, PHOTO_SCALE);
    renderStrip(ctx, false);
    return c;
}

function fileName() {
    const slug = stripTitle().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'kita';
    return `foto-ldr-${slug}-${Date.now()}.jpg`;
}

async function downloadStrip() {
    try {
        const blob = await canvasToBlob(renderFinal(), 'image/jpeg', 0.92);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName();
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
        console.error(err);
        alert('Strip gagal disimpan. Coba lagi.');
    }
}

async function shareStrip() {
    try {
        const blob = await canvasToBlob(renderFinal(), 'image/jpeg', 0.92);
        const file = new File([blob], fileName(), { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: 'Foto LDR' });
        } else {
            alert('Share tidak didukung di browser ini, jadi stripnya di-download saja.');
            downloadStrip();
        }
    } catch (err) {
        if (err && err.name === 'AbortError') return; // share dibatalkan
        console.error(err);
        alert('Strip gagal dibagikan. Coba Download saja.');
    }
}

// ---------- Tampilan ----------
function setLobbyStatus(text, isError = false) {
    const el = $('ldrLobbyStatus');
    el.innerText = text;
    el.classList.toggle('is-error', isError);
}

function setLobbyBusy(busy) {
    $('ldrCreateBtn').disabled = busy;
    $('ldrJoinBtn').disabled = busy;
}

function setRoomHint(text) {
    $('ldrRoomHint').innerText = text;
}

function showLobby() {
    $('ldrMain').hidden = true;
    $('ldrLobby').hidden = false;
    setLobbyBusy(false);
}

function showBooth() {
    clearTimeout(joinTimer);
    if (state.role === 'guest' && !state.connected) {
        // guest baru masuk setelah tersambung; sampai saat itu tetap di lobby
        return;
    }
    setLobbyStatus('');
    $('ldrLobby').hidden = true;
    $('ldrMain').hidden = false;
    $('ldrBoothNameInput').value = state.myName;
    if (state.role === 'host') {
        setRoomHint('Kirim link atau kode ini ke pasanganmu. Begitu dia masuk, video kalian langsung tersambung.');
    }
    refreshRoomUI();
    refreshShootUI();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function refreshRoomUI() {
    $('ldrRoomCode').innerText = state.code || '------';
    $('ldrLinkInput').value = state.code ? inviteLink() : '';
    const isHost = state.role === 'host';
    $('ldrInviteBox').hidden = !isHost;
    $('ldrCopyBtn').hidden = !isHost;
    $('ldrShareLinkBtn').hidden = !isHost || !navigator.share;
    $('ldrReconnectBtn').hidden = isHost || state.connected;

    const pill = $('ldrStatusPill');
    if (state.connected) {
        pill.dataset.state = 'connected';
        pill.innerText = state.partnerName ? `Tersambung · ${state.partnerName}` : 'Tersambung';
    } else if (isHost) {
        pill.dataset.state = 'waiting';
        pill.innerText = 'Menunggu pasangan';
    } else {
        pill.dataset.state = 'lost';
        pill.innerText = 'Terputus';
    }
    $('ldrCameraStatus').innerText = isHost
        ? 'Kamu di kiri, pasanganmu di kanan.'
        : 'Pasanganmu di kiri, kamu di kanan.';
}

function updateMicButton() {
    const btn = $('ldrMicBtn');
    btn.hidden = !hasMic();
    btn.setAttribute('aria-pressed', state.mic);
    btn.innerText = state.mic ? 'Mic nyala' : 'Mic mati';
}

function makeChip(label, checked, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ib-chip';
    btn.innerText = label;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', checked);
    btn.addEventListener('click', onClick);
    return btn;
}

function buildChoiceList(container, items, current, onPick) {
    container.innerHTML = '';
    items.forEach(item => container.appendChild(makeChip(item.name, item.id === current, () => onPick(item.id))));
}

function buildChoiceLists() {
    buildChoiceList($('ldrStyleList'), STRIP_STYLES, state.style, id => {
        state.style = id;
        saveSetting('ldrStyle', id);
        settingsChanged();
    });
    buildChoiceList($('ldrCountList'), COUNTS, String(state.count), id => {
        state.count = Number(id);
        saveSetting('ldrCount', id);
        if (state.current >= state.count) state.current = 0;
        settingsChanged();
    });
    buildChoiceList($('ldrFilterList'), FILTERS, state.filter, id => {
        state.filter = id;
        saveSetting('ldrFilter', id);
        settingsChanged();
    });
}

function settingsChanged() {
    sendSettings();
    buildChoiceLists();
    refreshShootUI();
}

function buildShotTabs() {
    const tabs = $('ldrShotTabs');
    tabs.innerHTML = '';
    for (let i = 0; i < state.count; i++) {
        const shot = state.shots[i];
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ib-shot-tab' + (shot.photos.host && shot.photos.guest ? ' is-done' : '');
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', i === state.current);
        btn.innerText = `Shot ${i + 1}`;
        btn.disabled = state.shooting;
        btn.addEventListener('click', () => {
            state.current = i;
            refreshShootUI();
        });
        tabs.appendChild(btn);
    }
}

function refreshShootUI() {
    buildShotTabs();
    const shot = state.shots[state.current];
    const n = state.current + 1;
    const taken = shot.photos.host || shot.photos.guest;
    const canShoot = state.connected && !state.shooting && !state.auto;

    $('ldrShootBtn').innerText = taken ? `Ulangi shot ${n}` : `Ambil shot ${n}`;
    $('ldrShootBtn').disabled = !canShoot;

    const done = allShotsDone();
    $('ldrAutoBtn').innerText = state.auto ? 'Berhenti' : 'Foto semua otomatis';
    $('ldrAutoBtn').disabled = !state.connected || (!state.auto && (done || state.shooting));

    const next = nextEmptyShot();
    if (!state.connected) {
        $('ldrNextUp').innerText = state.role === 'host'
            ? 'Tombol foto aktif setelah pasanganmu masuk ke room.'
            : 'Tombol foto aktif lagi setelah tersambung.';
    } else {
        $('ldrNextUp').innerText = next === -1
            ? 'Semua shot sudah diambil. Simpan stripnya di langkah 03.'
            : `Berikutnya: shot ${next + 1}.`;
    }

    $('ldrDownloadBtn').disabled = !done;
    $('ldrShareBtn').disabled = !done;
    $('ldrSaveHint').innerText = done
        ? 'Strip siap! Download atau share sekarang. Pasanganmu juga bisa menyimpan dari layarnya.'
        : 'Ambil semua shot dulu, lalu simpan stripnya.';
    markDirty();
}

async function copyInvite() {
    const link = inviteLink();
    const btn = $('ldrCopyBtn');
    try {
        await navigator.clipboard.writeText(link);
        btn.innerText = 'Tersalin!';
    } catch (err) {
        const input = $('ldrLinkInput');
        input.focus();
        input.select();
        btn.innerText = 'Salin manual';
    }
    setTimeout(() => { btn.innerText = 'Salin link'; }, 1800);
}

async function shareInvite() {
    try {
        await navigator.share({
            title: 'Foto LDR bareng, yuk!',
            text: `Yuk foto bareng di Foto LDR. Kode room: ${state.code}`,
            url: inviteLink()
        });
    } catch (err) {
        if (!err || err.name !== 'AbortError') copyInvite();
    }
}

function setMyName(value) {
    state.myName = cleanName(value);
    saveSetting('ldrName', state.myName);
    send({ type: 'name', name: state.myName });
    markDirty();
}

// ---------- Event ----------
$('ldrNameInput').value = state.myName;
$('ldrNameInput').addEventListener('input', e => setMyName(e.target.value));
$('ldrBoothNameInput').addEventListener('input', e => setMyName(e.target.value));
$('ldrBoothNameInput').addEventListener('change', () => { $('ldrNameInput').value = state.myName; });

$('ldrCodeInput').addEventListener('input', e => {
    const pos = e.target.selectionStart;
    e.target.value = normalizeCode(e.target.value);
    e.target.setSelectionRange(pos, pos);
});
$('ldrCodeInput').addEventListener('keydown', e => {
    if (e.key === 'Enter') joinRoom();
});
$('ldrJoinBtn').addEventListener('click', joinRoom);
$('ldrCreateBtn').addEventListener('click', createRoom);

$('ldrCopyBtn').addEventListener('click', copyInvite);
$('ldrShareLinkBtn').addEventListener('click', shareInvite);
$('ldrLinkInput').addEventListener('focus', e => e.target.select());
$('ldrReconnectBtn').addEventListener('click', reconnect);
$('ldrMicBtn').addEventListener('click', () => setMic(!state.mic));
$('ldrLeaveBtn').addEventListener('click', () => {
    if (confirm('Keluar dari room? Foto yang belum disimpan akan hilang.')) leaveRoom();
});

$('ldrTitleInput').addEventListener('input', e => {
    state.title = cleanName(e.target.value, 18);
    sendSettings();
    markDirty();
});

$('ldrShootBtn').addEventListener('click', () => startShot(state.current));
$('ldrAutoBtn').addEventListener('click', shootAll);
$('ldrDownloadBtn').addEventListener('click', downloadStrip);
$('ldrShareBtn').addEventListener('click', shareStrip);
$('ldrResetBtn').addEventListener('click', () => {
    if (state.shooting) return;
    if (confirm('Hapus semua foto di strip ini? Strip di layar pasanganmu juga ikut kosong.')) resetShots();
});

document.addEventListener('keydown', e => {
    if (e.code !== 'Space' || $('ldrMain').hidden) return;
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'BUTTON') return;
    e.preventDefault();
    if (!$('ldrShootBtn').disabled) startShot(state.current);
});

setInterval(() => {
    if (!state.connected) return;
    if (Date.now() - lastSeen > PARTNER_TIMEOUT_MS) {
        const c = conn;
        onPartnerLeft();
        if (c) c.close();
        return;
    }
    send({ type: 'ping' });
}, PING_EVERY_MS);

// beri tahu pasangan secepatnya kalau halaman ditutup
window.addEventListener('pagehide', () => {
    send({ type: 'bye' });
    if (peer && !peer.destroyed) peer.destroy();
});

// ---------- Mulai ----------
function readInvite() {
    const code = normalizeCode(new URLSearchParams(location.search).get('room'));
    if (code.length !== CODE_LENGTH) return;
    $('ldrCodeInput').value = code;
    $('ldrJoinCard').classList.add('is-invited');
    $('ldrJoinTitle').innerText = 'Kamu diundang!';
    $('ldrJoinText').innerText = `Pasanganmu menunggu di room ${code}. Isi nama kalau mau, lalu tekan Gabung.`;
    $('ldrJoinBtn').classList.add('ib-btn-primary');
    $('ldrCreateBtn').classList.remove('ib-btn-primary');
}

buildChoiceLists();
readInvite();
refreshShootUI();
requestAnimationFrame(loop);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(markDirty);
