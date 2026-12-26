// ==================== FOTO BARENG IDOL (idol.html) ====================
// Strip foto 3-4 shot. Tiap shot bisa diisi member + pose berbeda.
// Pratinjau di kiri digambar ulang terus, jadi kamera langsung terlihat di shot yang aktif.

const $ = id => document.getElementById(id);

// Tandai sesi ini supaya popup awal di Photobooth Gesture tidak muncul lagi.
try { sessionStorage.setItem('onboardingSeen', '1'); } catch (e) { /* sessionStorage tidak tersedia */ }

// ---------- Pilihan ----------
const STRIP_STYLES = [
    { id: 'green', name: 'Hijau', bg: '#2f8a55', text: '#ffffff', outline: '#123d26', sub: '#d7f5e2', deco: 'squiggle' },
    { id: 'blue', name: 'Biru', bg: '#2459e0', text: '#ffffff', outline: '#0b2a7a', sub: '#dbe7ff', deco: 'sparkle' },
    { id: 'black', name: 'Hitam', bg: '#151515', text: '#ffffff', outline: '#000000', sub: '#bdbdbd', deco: 'stars' },
    { id: 'film', name: 'Film', bg: '#111111', text: '#f5a524', outline: '#000000', sub: '#f5a524', deco: 'film' },
    { id: 'pink', name: 'Pink', bg: '#f7a1cb', text: '#ffffff', outline: '#9d174d', sub: '#831843', deco: 'hearts' },
    { id: 'cream', name: 'Krem', bg: '#efe6d2', text: '#1a1a1a', outline: null, sub: '#5c5345', deco: 'dots' },
    // gaya dengan "kind" memakai desain sendiri (lihat STRIP_KINDS)
    { id: 'film35', name: 'Film 35mm', kind: 'film35', bg: '#121212', accent: '#ff8a1f' },
    { id: 'magazine', name: 'Majalah', kind: 'magazine', bg: '#f3efe7' },
    { id: 'blush', name: 'Blush', kind: 'blush', bg: '#ef9a8c' },
    { id: 'crumpled', name: 'Kertas Kusut', kind: 'crumpled', bg: '#d9d9dc' },
    { id: 'lavender', name: 'Lavender', kind: 'lavender', bg: '#d8c7ef' },
    { id: 'magic', name: 'Magic School', kind: 'magic', bg: '#5a4aa4' },
    { id: 'galaxy', name: 'Galaxy', kind: 'galaxy', bg: '#24213a' },
    { id: 'fanweek', name: 'Fan Week', kind: 'fanweek', bg: '#3d5fae' },
    { id: 'littlehouse', name: 'Little House', kind: 'littlehouse', bg: '#a9b6ee' },
    { id: 'nightdiary', name: 'Night Diary', kind: 'nightdiary', bg: '#141416' }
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

const SIDES = [
    { id: 'left', name: 'Kiri' },
    { id: 'right', name: 'Kanan' },
    { id: 'both', name: 'Dua sisi' }
];

const COUNTS = [
    { id: '3', name: '3 foto' },
    { id: '4', name: '4 foto' }
];

// grup yang sedang dipakai (dipilih di layar pertama)
let GROUP = IDOL_GROUPS[0];

// ---------- Ukuran strip ----------
const STRIP = { w: 600, slotX: 40, slotW: 520, slotH: 390, top: 64, gap: 28, bottom: 210, border: 10, radius: 22 };
const SLOT_TILT = [-1.2, 1, -0.8, 1.2];

function stripHeight(count) {
    return STRIP.top + count * STRIP.slotH + (count - 1) * STRIP.gap + STRIP.bottom;
}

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

const state = {
    style: findById(STRIP_STYLES, readSetting('ibStyle', 'green'), STRIP_STYLES[0]).id,
    count: readSetting('ibCount', '4') === '3' ? 3 : 4,
    title: readSetting('ibTitle', ''),
    filter: findById(FILTERS, readSetting('ibFilter', 'natural'), FILTERS[0]).id,
    side: findById(SIDES, readSetting('ibSide', 'right'), SIDES[1]).id,
    // ukuran terakhir jadi nilai awal untuk shot baru (tiap shot menyimpan ukuran & gesernya sendiri)
    size: Number(readSetting('ibSize', '95')) || 95,
    mirror: readSetting('ibMirror', '1') === '1',
    camera: true,
    current: 0,
    busy: false,
    // { member: id | 'custom' | null, pose: angka, custom: Image | null, photo: canvas | null,
    //   size: % tinggi kotak, shift: % geser ke samping }
    shots: []
};

function randomPose() {
    return Math.floor(Math.random() * 1000);
}

function resetShots() {
    state.shots = Array.from({ length: 4 }, (_, i) => ({
        member: GROUP.members[i % GROUP.members.length].id,
        pose: randomPose(),
        custom: null,
        photo: null,
        size: state.size,
        shift: 0
    }));
    state.current = 0;
}
resetShots();

// ---------- Gambar member ----------
let renderQueued = false;
function onImagesChanged() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
        renderQueued = false;
        buildWhoCard();
        markDirty();
    });
}

function memberById(id) {
    return GROUP.members.find(m => m.id === id) || null;
}

function readyPoses(memberId) {
    const member = memberById(memberId);
    // member tanpa "poses" belum punya foto; tidak perlu dicoba dimuat
    if (!member || !member.poses) return [];
    return idolSrcs(GROUP, member).map(src => loadIdolImage(src, onImagesChanged)).filter(idolReady);
}

// Logo grup yang sedang dipilih (null kalau grup belum punya logo)
function groupLogoImage() {
    const src = groupLogoSrc(GROUP);
    return src ? loadIdolImage(src, onImagesChanged) : null;
}

// Gambar member untuk satu shot; offset dipakai untuk sisi kedua di mode "Dua sisi"
function shotMemberImage(shot, offset = 0) {
    if (shot.member === 'custom') return shot.custom;
    if (!shot.member) return null;
    const poses = readyPoses(shot.member);
    if (!poses.length) return null;
    return poses[(shot.pose + offset) % poses.length];
}

// ---------- Kamera ----------
const video = $('ibVideo');
const cameraStatus = $('ibCameraStatus');
let stream = null;

function cameraReady() {
    return Boolean(stream && video.readyState >= 2 && video.videoWidth);
}

async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        cameraStatus.innerText = 'Browser ini tidak mendukung kamera.';
        return;
    }
    cameraStatus.innerText = 'Menyalakan kamera...';
    try {
        stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } },
            audio: false
        });
        video.srcObject = stream;
        await video.play();
        cameraStatus.innerText = 'Kamera siap. Pose di sebelah member!';
    } catch (err) {
        console.error('Kamera gagal:', err);
        stream = null;
        state.camera = false;
        updateToggles();
        cameraStatus.innerText = 'Kamera tidak bisa dibuka. Izinkan akses kamera di browser, lalu tekan "Kamera nyala".';
    }
    markDirty();
}

function stopCamera() {
    if (stream) stream.getTracks().forEach(t => t.stop());
    stream = null;
    video.srcObject = null;
    cameraStatus.innerText = 'Kamera mati.';
    markDirty();
}

// Foto dari kamera, sudah di-mirror sesuai pengaturan
function snapshot() {
    const c = document.createElement('canvas');
    c.width = video.videoWidth || 1280;
    c.height = video.videoHeight || 960;
    const ctx = c.getContext('2d');
    if (state.mirror) {
        ctx.translate(c.width, 0);
        ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, c.width, c.height);
    return c;
}

// ---------- Menggambar strip ----------
function drawCover(ctx, src, x, y, w, h, flip) {
    const sw0 = src.videoWidth || src.width;
    const sh0 = src.videoHeight || src.height;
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

// Member berdiri di bawah kotak; tinggi = size% kotak, lebar maks 62% kotak.
// Ukuran & geser diambil dari shot itu sendiri, jadi tiap foto bisa diatur terpisah.
function drawMember(ctx, img, x, y, w, h, side, shot) {
    if (!img || !(img.naturalWidth || img.width)) return;
    const nw = img.naturalWidth || img.width;
    const nh = img.naturalHeight || img.height;
    let ih = h * (shot.size / 100);
    let iw = ih * (nw / nh);
    const maxW = w * 0.62;
    if (iw > maxW) {
        iw = maxW;
        ih = iw * (nh / nw);
    }
    const margin = w * 0.02;
    const shift = (shot.shift / 100) * w;
    const ix = (side === 'left' ? x + margin : x + w - iw - margin) + shift;
    ctx.drawImage(img, ix, y + h - ih, iw, ih);
}

function drawDecor(ctx, style, W, H) {
    const rand = seededRandom(11);
    ctx.save();
    if (style.deco === 'film') {
        ctx.fillStyle = '#f4efe4';
        for (let y = 18; y < H - 20; y += 40) {
            roundRect(ctx, 9, y, 18, 24, 4);
            ctx.fill();
            roundRect(ctx, W - 27, y, 18, 24, 4);
            ctx.fill();
        }
    } else if (style.deco === 'squiggle') {
        ctx.strokeStyle = 'rgba(255,255,255,0.28)';
        ctx.lineWidth = 3;
        ctx.lineCap = 'round';
        for (let i = 0; i < 14; i++) {
            const x = rand() * W;
            const y = rand() * H;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.bezierCurveTo(x + 8, y - 10, x + 14, y + 10, x + 22, y);
            ctx.stroke();
        }
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        for (let i = 0; i < 26; i++) {
            ctx.beginPath();
            ctx.arc(rand() * W, rand() * H, 2 + rand() * 3, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (style.deco === 'sparkle') {
        ctx.fillStyle = 'rgba(255,255,255,0.55)';
        for (let i = 0; i < 18; i++) {
            sparkle(ctx, rand() * W, rand() * H, 5 + rand() * 9);
            ctx.fill();
        }
    } else if (style.deco === 'stars') {
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        for (let i = 0; i < 40; i++) {
            ctx.beginPath();
            ctx.arc(rand() * W, rand() * H, 0.8 + rand() * 1.8, 0, Math.PI * 2);
            ctx.fill();
        }
    } else if (style.deco === 'hearts') {
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let i = 0; i < 20; i++) {
            heartPath(ctx, rand() * W, rand() * H, 12 + rand() * 18);
            ctx.fill();
        }
    } else if (style.deco === 'dots') {
        ctx.fillStyle = 'rgba(26,26,26,0.1)';
        for (let x = 11; x < W; x += 22) {
            for (let y = 11; y < H; y += 22) {
                ctx.beginPath();
                ctx.arc(x, y, 1.3, 0, Math.PI * 2);
                ctx.fill();
            }
        }
    }
    ctx.restore();
}

function stripTitle() {
    const custom = state.title.trim();
    if (custom) return custom.toUpperCase();
    const used = new Set(state.shots.slice(0, state.count).map(s => s.member).filter(m => m && m !== 'custom'));
    if (used.size === 1) {
        const m = memberById([...used][0]);
        if (m) return m.name.toUpperCase();
    }
    return GROUP.name.toUpperCase();
}

// ---------- Jenis desain strip ----------
// Setiap jenis (kind) punya susunan kotak sendiri (geometry), latar (background),
// hiasan di dalam kotak foto (slotExtra, opsional) dan tulisan/stiker di atas semuanya (overlay).
// Kotak: { x, y, w, h, rot, border (bingkai putih), radius, outline (garis tipis, opsional) }

const SITE_DOMAIN = 'LIVE-PHOTO-GESTURE.VERCEL.APP';

function currentStyle() {
    return findById(STRIP_STYLES, state.style, STRIP_STYLES[0]);
}

// Cap tanggal oranye ala kamera analog, contoh: '26 11 02
function dateStamp() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `'${String(d.getFullYear()).slice(-2)} ${pad(d.getMonth() + 1)} ${pad(d.getDate())}`;
}

function glowText(ctx, text, x, y, color, blur = 6) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.fillText(text, x, y);
    ctx.restore();
}

// Teks dengan garis tepi (stiker)
function stickerText(ctx, text, x, y, font, fill, stroke, strokeWidth) {
    ctx.font = font;
    ctx.lineJoin = 'round';
    if (stroke) {
        ctx.lineWidth = strokeWidth;
        ctx.strokeStyle = stroke;
        ctx.strokeText(text, x, y);
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, x, y);
}

function stackSlots(count, { x, w, h, top, gap }, extra = () => ({})) {
    return Array.from({ length: count }, (_, i) => ({
        x, y: top + i * (h + gap), w, h, rot: 0, border: 0, radius: 0, ...extra(i)
    }));
}

// Elips sebagai sub-path terpisah (tanpa garis penghubung ke path sebelumnya)
function addEllipse(ctx, cx, cy, rx, ry, rot) {
    ctx.moveTo(cx + rx * Math.cos(rot), cy + rx * Math.sin(rot));
    ctx.ellipse(cx, cy, rx, ry, rot, 0, Math.PI * 2);
    ctx.closePath();
}

// Path bentuk kotak foto. shape: 'house' (atap), 'cloud' (tepi bergelombang),
// 'bunny' (telinga kelinci di atas); selain itu kotak bersudut bulat.
function slotShapePath(ctx, shape, x, y, w, h, r) {
    if (shape === 'house') {
        const roof = Math.min(40, h * 0.12);
        ctx.beginPath();
        ctx.moveTo(x, y + roof);
        ctx.lineTo(x + w / 2, y);
        ctx.lineTo(x + w, y + roof);
        ctx.lineTo(x + w, y + h);
        ctx.lineTo(x, y + h);
        ctx.closePath();
    } else if (shape === 'cloud') {
        const br = 24;
        roundRect(ctx, x + br, y + br, w - br * 2, h - br * 2, 20);
        const bump = (cx, cy) => {
            ctx.moveTo(cx + br, cy);
            ctx.arc(cx, cy, br, 0, Math.PI * 2);
            ctx.closePath();
        };
        const nx = Math.round((w - br * 2) / (br * 1.6));
        const ny = Math.round((h - br * 2) / (br * 1.6));
        for (let k = 0; k <= nx; k++) {
            const cx = x + br + ((w - br * 2) * k) / nx;
            bump(cx, y + br);
            bump(cx, y + h - br);
        }
        for (let k = 1; k < ny; k++) {
            const cy = y + br + ((h - br * 2) * k) / ny;
            bump(x + br, cy);
            bump(x + w - br, cy);
        }
    } else if (shape === 'bunny') {
        const ear = h * 0.24;
        roundRect(ctx, x, y + ear, w, h - ear, 46);
        addEllipse(ctx, x + w * 0.3, y + ear, w * 0.1, ear * 0.95, -0.22);
        addEllipse(ctx, x + w * 0.7, y + ear, w * 0.1, ear * 0.95, 0.22);
    } else if (r > 0) {
        roundRect(ctx, x, y, w, h, r);
    } else {
        ctx.beginPath();
        ctx.rect(x, y, w, h);
    }
}

function slotsBottom(geo) {
    const last = geo.slots[geo.slots.length - 1];
    return last.y + last.h;
}

const MAGAZINE_CAPTIONS = ['bias wrecker', 'main character energy', 'core memory', 'too cute to handle'];

function magazineCaption(i) {
    if (i === 0) {
        const shot = state.shots[0];
        const m = shot && shot.member && shot.member !== 'custom' ? memberById(shot.member) : null;
        return m ? `with ${m.name}` : 'with my bias';
    }
    return MAGAZINE_CAPTIONS[(i - 1) % MAGAZINE_CAPTIONS.length];
}

function englishDate() {
    return new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();
}

function shortDate() {
    const d = new Date();
    const pad = n => String(n).padStart(2, '0');
    return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}.${String(d.getFullYear()).slice(-2)}`;
}

// Kertas kusut: segitiga-segitiga abu dengan terang-gelap acak
function drawCrumpledPaper(ctx, W, H) {
    const rand = seededRandom(5);
    ctx.fillStyle = '#e7e7e9';
    ctx.fillRect(0, 0, W, H);
    const step = 90;
    const cols = Math.ceil(W / step) + 1;
    const rows = Math.ceil(H / step) + 1;
    const pts = [];
    for (let r = 0; r <= rows; r++) {
        pts.push([]);
        for (let c = 0; c <= cols; c++) {
            pts[r].push([c * step + (rand() - 0.5) * step * 0.8, r * step + (rand() - 0.5) * step * 0.8]);
        }
    }
    const tri = (a, b, c) => {
        const shade = Math.floor(205 + rand() * 45);
        ctx.fillStyle = `rgb(${shade},${shade},${shade + 2})`;
        ctx.beginPath();
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
        ctx.lineTo(c[0], c[1]);
        ctx.closePath();
        ctx.fill();
    };
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            tri(pts[r][c], pts[r][c + 1], pts[r + 1][c]);
            tri(pts[r][c + 1], pts[r + 1][c + 1], pts[r + 1][c]);
        }
    }
    // lipatan tipis
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 18; i++) {
        ctx.beginPath();
        ctx.moveTo(rand() * W, rand() * H);
        ctx.lineTo(rand() * W, rand() * H);
        ctx.stroke();
    }
}

function drawBarcode(ctx, x, y, w, h) {
    const rand = seededRandom(3);
    let cx = x;
    ctx.fillStyle = '#1a1a1a';
    while (cx < x + w) {
        const bw = 1 + Math.floor(rand() * 4);
        if (rand() > 0.35) ctx.fillRect(cx, y, bw, h);
        cx += bw + 1 + Math.floor(rand() * 3);
    }
}

const STRIP_KINDS = {
    // strip warna dengan kotak miring berbingkai putih + nama besar di bawah
    classic: {
        placeholder: ['#ece8e0', '#e2ddd3'],
        geometry(count) {
            const slots = Array.from({ length: count }, (_, i) => ({
                x: STRIP.slotX,
                y: STRIP.top + i * (STRIP.slotH + STRIP.gap),
                w: STRIP.slotW,
                h: STRIP.slotH,
                rot: SLOT_TILT[i],
                border: STRIP.border,
                radius: STRIP.radius
            }));
            return { W: STRIP.w, H: stripHeight(count), slots };
        },
        background(ctx, geo, style) {
            ctx.fillStyle = style.bg;
            ctx.fillRect(0, 0, geo.W, geo.H);
            drawDecor(ctx, style, geo.W, geo.H);
        },
        overlay(ctx, geo, style, title) {
            const base = slotsBottom(geo);
            const W = geo.W;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';
            ctx.font = fitFont(ctx, title, 400, '"Archivo Black", "Oswald", sans-serif', 104, 500);
            if (style.outline) {
                ctx.lineJoin = 'round';
                ctx.lineWidth = 12;
                ctx.strokeStyle = style.outline;
                ctx.strokeText(title, W / 2, base + 128);
            }
            ctx.fillStyle = style.text;
            ctx.fillText(title, W / 2, base + 128);

            ctx.font = '500 20px "Oswald", sans-serif';
            setSpacing(ctx, 5);
            ctx.fillStyle = style.sub;
            ctx.fillText(`${GROUP.name} · ${todayText('.')}`, W / 2, base + 172);
            setSpacing(ctx, 0);
        }
    },

    // film 35mm: lubang film, nomor frame, cap tanggal oranye
    film35: {
        placeholder: ['#ece8e0', '#e2ddd3'],
        geometry(count) {
            const slots = stackSlots(count, { x: 66, w: 468, h: 392, top: 84, gap: 38 }, () => ({ radius: 3 }));
            return { W: 600, H: 84 + count * 392 + (count - 1) * 38 + 80, slots };
        },
        background(ctx, geo, style) {
            ctx.fillStyle = style.bg;
            ctx.fillRect(0, 0, geo.W, geo.H);
            ctx.fillStyle = '#f2ede2';
            for (let y = 14; y < geo.H - 18; y += 34) {
                roundRect(ctx, 14, y, 24, 16, 4);
                ctx.fill();
                roundRect(ctx, geo.W - 38, y, 24, 16, 4);
                ctx.fill();
            }
        },
        slotExtra(ctx, ix, iy, iw, ih, i, style) {
            ctx.font = '700 26px "VT323", "Courier New", monospace';
            ctx.textAlign = 'right';
            ctx.textBaseline = 'alphabetic';
            setSpacing(ctx, 2);
            glowText(ctx, dateStamp(), ix + iw - 14, iy + ih - 14, style.accent);
            setSpacing(ctx, 0);
        },
        overlay(ctx, geo, style, title) {
            const accent = style.accent;
            const W = geo.W;
            ctx.textBaseline = 'alphabetic';

            ctx.font = '600 17px "Oswald", sans-serif';
            ctx.textAlign = 'center';
            setSpacing(ctx, 5);
            glowText(ctx, `LIVE 400 · ${title}`, W / 2, 50, accent);

            ctx.font = '700 15px "Oswald", sans-serif';
            ctx.textAlign = 'left';
            setSpacing(ctx, 1);
            geo.slots.forEach((slot, i) => {
                const ty = slot.y - 10;
                ctx.fillStyle = accent;
                ctx.beginPath();
                ctx.moveTo(slot.x - 14, ty - 11);
                ctx.lineTo(slot.x - 5, ty - 6);
                ctx.lineTo(slot.x - 14, ty - 1);
                ctx.closePath();
                ctx.fill();
                glowText(ctx, `${24 + i}A`, slot.x + 2, ty, accent);
            });

            ctx.font = '600 16px "Oswald", sans-serif';
            ctx.textAlign = 'center';
            setSpacing(ctx, 5);
            glowText(ctx, 'LIVE PHOTO GESTURE', W / 2, slotsBottom(geo) + 50, accent);
            setSpacing(ctx, 0);
        }
    },

    // gaya majalah: judul besar, nomor halaman & keterangan miring, barcode
    magazine: {
        placeholder: ['#e7e3da', '#dcd7cc'],
        geometry(count) {
            const step = 320 + 62;
            const slots = stackSlots(count, { x: 40, w: 520, h: 320, top: 210, gap: 62 }, () => ({ outline: '#1a1a1a' }));
            return { W: 600, H: 210 + count * step - 62 + 50 + 110, slots };
        },
        background(ctx, geo, style) {
            ctx.fillStyle = style.bg;
            ctx.fillRect(0, 0, geo.W, geo.H);
        },
        overlay(ctx, geo, style, title) {
            const W = geo.W;
            const ink = '#141414';
            ctx.textBaseline = 'alphabetic';

            // judul
            ctx.textAlign = 'center';
            ctx.font = fitFont(ctx, title, 400, '"Archivo Black", sans-serif', 124, 520);
            ctx.fillStyle = ink;
            ctx.fillText(title, W / 2, 140);

            ctx.fillStyle = ink;
            ctx.fillRect(40, 162, 520, 2);

            ctx.font = '700 13px "Space Mono", monospace';
            setSpacing(ctx, 2);
            ctx.textAlign = 'left';
            ctx.fillText('ISSUE 01', 40, 190);
            ctx.textAlign = 'center';
            ctx.fillText(GROUP.name, W / 2 - 20, 190);
            ctx.textAlign = 'right';
            ctx.fillText(englishDate(), 560, 190);
            setSpacing(ctx, 0);

            // nomor & keterangan di bawah tiap foto
            const total = geo.slots.length;
            geo.slots.forEach((slot, i) => {
                const y = slot.y + slot.h + 30;
                ctx.textAlign = 'left';
                ctx.font = '700 14px "Space Mono", monospace';
                ctx.fillStyle = ink;
                ctx.fillText(`${String(i + 1).padStart(2, '0')} / ${String(total).padStart(2, '0')}`, slot.x, y);
                ctx.textAlign = 'right';
                ctx.font = 'italic 22px "Playfair Display", Georgia, serif';
                ctx.fillText(magazineCaption(i), slot.x + slot.w, y + 2);
            });

            // barcode & alamat situs
            const by = slotsBottom(geo) + 80;
            drawBarcode(ctx, 40, by - 34, 120, 40);
            ctx.textAlign = 'right';
            ctx.font = '700 14px "Oswald", sans-serif';
            setSpacing(ctx, 1);
            ctx.fillStyle = ink;
            ctx.fillText(SITE_DOMAIN, 560, by);
            setSpacing(ctx, 0);
        }
    },

    // gradasi pink-koral, kotak bulat berbingkai putih, nama di kotak transparan
    blush: {
        placeholder: ['#ece8e0', '#e2ddd3'],
        geometry(count) {
            const slots = stackSlots(count, { x: 34, w: 532, h: 340, top: 82, gap: 20 }, () => ({ border: 5, radius: 18 }));
            const pillY = 82 + count * 340 + (count - 1) * 20 + 22;
            return { W: 600, H: pillY + 130 + 34, slots, pillY };
        },
        background(ctx, geo) {
            const g = ctx.createLinearGradient(0, 0, 0, geo.H);
            g.addColorStop(0, '#e8897c');
            g.addColorStop(0.5, '#f8d9d5');
            g.addColorStop(1, '#e67f72');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, geo.W, geo.H);
            const glow = ctx.createRadialGradient(geo.W / 2, geo.H / 2, 40, geo.W / 2, geo.H / 2, geo.H * 0.45);
            glow.addColorStop(0, 'rgba(255,255,255,0.45)');
            glow.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = glow;
            ctx.fillRect(0, 0, geo.W, geo.H);
            // butiran halus
            const rand = seededRandom(9);
            ctx.fillStyle = 'rgba(255,255,255,0.18)';
            for (let i = 0; i < 900; i++) ctx.fillRect(rand() * geo.W, rand() * geo.H, 1.5, 1.5);
        },
        overlay(ctx, geo, style, title) {
            const W = geo.W;
            const red = '#6b1414';
            ctx.textBaseline = 'alphabetic';
            ctx.font = '700 15px "Oswald", sans-serif';
            setSpacing(ctx, 3);
            ctx.fillStyle = red;
            ctx.textAlign = 'left';
            ctx.fillText(`${GROUP.name} PHOTOBOOTH`, 34, 52);
            ctx.textAlign = 'right';
            ctx.fillText(shortDate(), 566, 52);
            setSpacing(ctx, 0);

            const y = geo.pillY;
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            roundRect(ctx, 34, y, 532, 130, 22);
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.9)';
            ctx.lineWidth = 3;
            ctx.stroke();

            ctx.textAlign = 'center';
            ctx.fillStyle = red;
            ctx.font = fitFont(ctx, title, 400, '"Archivo Black", sans-serif', 78, 480);
            ctx.fillText(title, W / 2, y + 78);
            ctx.font = '700 14px "Oswald", sans-serif';
            setSpacing(ctx, 4);
            ctx.fillText(SITE_DOMAIN, W / 2, y + 108);
            setSpacing(ctx, 0);
        }
    },

    // strip hitam di atas kertas kusut, dengan stiker-stiker
    crumpled: {
        placeholder: ['#ece8e0', '#e2ddd3'],
        geometry(count) {
            const slots = stackSlots(count, { x: 166, w: 388, h: 290, top: 112, gap: 14 });
            const stripTop = 96;
            const stripBottom = 112 + count * 290 + (count - 1) * 14 + 72;
            return { W: 720, H: stripBottom + 150, slots, strip: { x: 150, y: stripTop, w: 420, h: stripBottom - stripTop } };
        },
        background(ctx, geo) {
            drawCrumpledPaper(ctx, geo.W, geo.H);
            const s = geo.strip;
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.35)';
            ctx.shadowBlur = 18;
            ctx.shadowOffsetY = 6;
            ctx.fillStyle = '#1b1b1d';
            ctx.fillRect(s.x, s.y, s.w, s.h);
            ctx.restore();
        },
        overlay(ctx, geo, style, title) {
            const s = geo.strip;
            const slots = geo.slots;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'alphabetic';

            // logo di bawah strip
            ctx.font = '400 30px "Archivo Black", sans-serif';
            setSpacing(ctx, 4);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(GROUP.name, s.x + s.w / 2, s.y + s.h - 24);
            setSpacing(ctx, 0);

            // stiker "Best DAY ever!"
            ctx.save();
            ctx.translate(geo.W - 108, 96);
            ctx.rotate(-0.28);
            stickerText(ctx, 'Best', 0, -6, '54px "Patrick Hand", cursive', '#2bb3b1', '#ffffff', 12);
            stickerText(ctx, 'DAY', 6, 44, '400 46px "Archivo Black", sans-serif', '#ffd02a', '#ffffff', 12);
            stickerText(ctx, 'ever!', 10, 92, '54px "Patrick Hand", cursive', '#2bb3b1', '#ffffff', 12);
            ctx.restore();

            // tulisan "friends" di foto kedua
            if (slots[1]) {
                ctx.save();
                ctx.translate(slots[1].x + 120, slots[1].y + slots[1].h - 70);
                ctx.rotate(-0.06);
                stickerText(ctx, 'friends', 0, 0, '76px "Patrick Hand", cursive', '#ffd84d', 'rgba(60,40,0,0.35)', 4);
                ctx.restore();
            }

            // medali di foto ketiga
            if (slots[2]) {
                const mx = slots[2].x + slots[2].w * 0.6;
                const my = slots[2].y + slots[2].h * 0.62;
                ctx.fillStyle = '#d62828';
                ctx.beginPath();
                ctx.moveTo(mx - 22, my - 46);
                ctx.lineTo(mx - 6, my - 46);
                ctx.lineTo(mx + 4, my - 14);
                ctx.lineTo(mx - 12, my - 14);
                ctx.closePath();
                ctx.fill();
                ctx.beginPath();
                ctx.moveTo(mx + 22, my - 46);
                ctx.lineTo(mx + 6, my - 46);
                ctx.lineTo(mx - 4, my - 14);
                ctx.lineTo(mx + 12, my - 14);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = '#f2b51d';
                ctx.beginPath();
                ctx.arc(mx, my, 20, 0, Math.PI * 2);
                ctx.fill();
                ctx.strokeStyle = '#c98a0c';
                ctx.lineWidth = 3;
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                ctx.font = '700 20px "Oswald", sans-serif';
                ctx.textBaseline = 'middle';
                ctx.fillText('1', mx, my + 1);
                ctx.textBaseline = 'alphabetic';
            }

            // stiker bulat "LOVE LOVE"
            const cx = 120;
            const cy = geo.H - 130;
            ctx.fillStyle = '#f6b81c';
            ctx.beginPath();
            ctx.arc(cx, cy, 96, 0, Math.PI * 2);
            ctx.fill();
            stickerText(ctx, 'LOVE', cx, cy - 6, '400 46px "Archivo Black", sans-serif', '#ffffff', '#5a5a5a', 6);
            stickerText(ctx, 'LOVE', cx, cy + 48, '400 46px "Archivo Black", sans-serif', '#ffffff', '#5a5a5a', 6);
        }
    },

    // ungu "magic school": kotak-kotak di atas, foto bulat rapat, bintang & tulisan vertikal
    magic: {
        placeholder: ['#cbc7da', '#b7b2cb'],
        geometry(count) {
            const slots = stackSlots(count, { x: 110, w: 400, h: 330, top: 92, gap: 8 }, () => ({ radius: 22 }));
            return { W: 600, H: 92 + count * 330 + (count - 1) * 8 + 74, slots };
        },
        background(ctx, geo) {
            const { W, H } = geo;
            const g = ctx.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, '#4b3c8c');
            g.addColorStop(0.5, '#6656b0');
            g.addColorStop(1, '#4a3b88');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);

            // pola kotak-kotak di tepi atas
            const sq = 10;
            for (let x = 0; x < W; x += sq) {
                for (let row = 0; row < 2; row++) {
                    ctx.fillStyle = ((x / sq + row) % 2 === 0) ? '#ffffff' : '#b9aef0';
                    ctx.fillRect(x, row * sq, sq, sq);
                }
            }

            // panel gelap di belakang foto
            const first = geo.slots[0];
            const last = geo.slots[geo.slots.length - 1];
            ctx.fillStyle = 'rgba(25, 18, 60, 0.35)';
            roundRect(ctx, first.x - 12, first.y - 12, first.w + 24, last.y + last.h - first.y + 24, 28);
            ctx.fill();

            // bintang kecil di pinggir
            const rand = seededRandom(17);
            ctx.strokeStyle = 'rgba(255,255,255,0.85)';
            ctx.lineWidth = 1.6;
            // diletakkan di antara tulisan vertikal dan foto supaya tidak menimpa tulisan
            for (let i = 0; i < 12; i++) {
                const side = i % 2 === 0 ? 80 + rand() * 6 : W - 76 + rand() * 6;
                sparkle(ctx, side, 120 + rand() * (H - 240), 5 + rand() * 4);
                ctx.stroke();
            }
        },
        overlay(ctx, geo, style, title) {
            const { W, H, slots } = geo;
            ctx.textBaseline = 'alphabetic';

            // label kiri atas
            ctx.font = '600 14px "Oswald", sans-serif';
            const label = 'live photo';
            const lw = ctx.measureText(label).width + 26;
            ctx.fillStyle = '#d9d1ff';
            roundRect(ctx, 34, 32, lw, 26, 13);
            ctx.fill();
            ctx.fillStyle = '#2b2160';
            ctx.textAlign = 'center';
            ctx.fillText(label, 34 + lw / 2, 50);

            // judul
            ctx.textAlign = 'center';
            ctx.font = '700 12px "Oswald", sans-serif';
            setSpacing(ctx, 3);
            ctx.fillStyle = '#e9e4ff';
            ctx.fillText(`${GROUP.name}'s`, W / 2 + 40, 40);
            setSpacing(ctx, 0);
            ctx.font = '700 30px "Cinzel Decorative", "Playfair Display", serif';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 6;
            ctx.strokeStyle = '#2b2160';
            ctx.strokeText('MAGIC SCHOOL', W / 2 + 40, 72);
            glowText(ctx, 'MAGIC SCHOOL', W / 2 + 40, 72, '#ffffff', 10);

            // bintang jatuh di dekat beberapa foto
            const shooting = (x, y, flip) => {
                ctx.save();
                ctx.translate(x, y);
                if (flip) ctx.scale(-1, 1);
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.arc(-26, -22, 34, 0.15 * Math.PI, 0.65 * Math.PI);
                ctx.stroke();
                ctx.fillStyle = '#ffffff';
                starPath(ctx, 0, 0, 14);
                ctx.fill();
                ctx.fillStyle = '#7e6cd0';
                starPath(ctx, 0, 0, 7);
                ctx.fill();
                ctx.restore();
            };
            if (slots[0]) shooting(slots[0].x + slots[0].w + 26, slots[0].y + slots[0].h - 40, false);
            if (slots[2]) shooting(slots[2].x - 26, slots[2].y + slots[2].h - 40, true);

            // tulisan vertikal
            ctx.font = '700 14px "Oswald", sans-serif';
            setSpacing(ctx, 3);
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.save();
            ctx.translate(W - 46, slots[0].y + 150);
            ctx.rotate(-Math.PI / 2);
            ctx.fillText('ALL AROUND THE WORLD', 0, 0);
            ctx.restore();
            ctx.save();
            ctx.translate(58, slots[slots.length - 1].y + slots[slots.length - 1].h - 150);
            ctx.rotate(-Math.PI / 2);
            ctx.fillText(`${GROUP.name.toUpperCase()} EVERYWHERE`, 0, 0);
            ctx.restore();
            setSpacing(ctx, 0);

            // baris bawah
            ctx.textAlign = 'center';
            ctx.font = '500 13px "Oswald", sans-serif';
            ctx.fillStyle = '#cfc6ff';
            ctx.fillText('keep the magic alive at', W / 2 - 34, H - 26);
            ctx.font = '700 16px "Oswald", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('live photo', W / 2 + 70, H - 26);
        }
    },

    // langit malam berkilau: 4 foto di kiri, polaroid besar (shot 1) di kanan, rasi bintang
    galaxy: {
        placeholder: ['#c9cad3', '#b3b5c2'],
        geometry(count) {
            const slots = stackSlots(count, { x: 70, w: 360, h: 236, top: 78, gap: 12 }, () => ({ border: 4, radius: 16 }));
            // polaroid besar menampilkan ulang shot 1
            slots.push({ x: 500, y: 268, w: 300, h: 380, rot: 0, border: 0, radius: 6, shot: 0 });
            const H = Math.max(1130, 78 + count * 236 + (count - 1) * 12 + 70);
            return { W: 900, H, slots, polaroid: { x: 484, y: 252, w: 332, h: 470 } };
        },
        background(ctx, geo) {
            const { W, H } = geo;
            const g = ctx.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, '#1b1a2b');
            g.addColorStop(0.5, '#2a2640');
            g.addColorStop(1, '#16151f');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);

            // garis cahaya bima sakti
            ctx.save();
            ctx.translate(W * 0.5, H * 0.42);
            ctx.rotate(-0.35);
            const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 380);
            glow.addColorStop(0, 'rgba(255,255,255,0.35)');
            glow.addColorStop(0.4, 'rgba(190,180,255,0.12)');
            glow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.scale(2.2, 0.35);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(0, 0, 380, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();

            // kilau / bintang kecil
            const rand = seededRandom(23);
            for (let i = 0; i < 900; i++) {
                ctx.fillStyle = `rgba(255,255,255,${0.15 + rand() * 0.6})`;
                const r = rand() < 0.95 ? 0.7 : 1.6;
                ctx.beginPath();
                ctx.arc(rand() * W, rand() * H, r, 0, Math.PI * 2);
                ctx.fill();
            }

            // kartu polaroid
            const p = geo.polaroid;
            ctx.save();
            ctx.shadowColor = 'rgba(0,0,0,0.5)';
            ctx.shadowBlur = 20;
            ctx.fillStyle = '#d9d9de';
            roundRect(ctx, p.x, p.y, p.w, p.h, 8);
            ctx.fill();
            ctx.restore();
        },
        slotExtra(ctx, ix, iy, iw, ih, i, style) {
            // logo grup di pojok kanan bawah foto terakhir
            if (i !== state.count - 1) return;
            const logo = groupLogoImage();
            if (!idolReady(logo)) return;
            const lw = iw * 0.32;
            const lh = lw * (logo.naturalHeight / logo.naturalWidth);
            ctx.drawImage(logo, ix + iw - lw - 10, iy + ih - lh - 8, lw, lh);
        },
        overlay(ctx, geo, style, title) {
            const { W, H } = geo;
            ctx.textBaseline = 'alphabetic';

            ctx.font = '400 30px "Archivo Black", sans-serif';
            ctx.textAlign = 'left';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('LIVE PHOTO', 70, 58);

            // judul
            ctx.textAlign = 'center';
            ctx.font = '700 20px "Cinzel Decorative", serif';
            ctx.fillStyle = '#e9e7f5';
            ctx.fillText(String(new Date().getFullYear()), 650, 70);
            ctx.font = '700 64px "Cinzel Decorative", "Playfair Display", serif';
            glowText(ctx, 'FAN', 650, 138, '#ffffff', 8);
            glowText(ctx, 'WEEK', 650, 204, '#ffffff', 8);

            // tulisan vertikal kecil di samping strip
            ctx.font = '700 12px "Oswald", sans-serif';
            setSpacing(ctx, 2);
            ctx.fillStyle = '#ffffff';
            [[446, 300], [52, H - 220]].forEach(([x, y]) => {
                ctx.save();
                ctx.translate(x, y);
                ctx.rotate(-Math.PI / 2);
                ctx.fillText('LIVE PHOTO', 0, 0);
                ctx.restore();
            });
            setSpacing(ctx, 0);

            // rasi bintang
            const pts = [[560, 860], [610, 830], [660, 845], [700, 800], [760, 790], [790, 830], [740, 880], [690, 900]];
            ctx.strokeStyle = 'rgba(255,255,255,0.75)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            pts.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
            ctx.stroke();
            pts.forEach(([x, y]) => {
                ctx.fillStyle = '#ffffff';
                sparkle(ctx, x, y, 9);
                ctx.fill();
            });

            ctx.textAlign = 'center';
            ctx.font = '400 22px "Archivo Black", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(`${title} · LIVE PHOTO`, 650, H - 34);
        }
    },

    // strip biru dengan cipratan oranye-merah & tulisan vertikal
    fanweek: {
        placeholder: ['#e1e4ec', '#cdd2de'],
        geometry(count) {
            const slots = stackSlots(count, { x: 48, w: 466, h: 360, top: 96, gap: 8 }, i => ({
                radius: i === 0 ? 26 : 6
            }));
            return { W: 600, H: 96 + count * 360 + (count - 1) * 8 + 52, slots };
        },
        background(ctx, geo) {
            const { W, H } = geo;
            ctx.fillStyle = '#3d5fae';
            ctx.fillRect(0, 0, W, H);
            // cipratan warna
            const rand = seededRandom(31);
            const blobs = [['rgba(232,88,40,0.75)', 0.3], ['rgba(210,50,40,0.6)', 0.55], ['rgba(240,140,60,0.6)', 0.8], ['rgba(110,150,230,0.5)', 0.15]];
            blobs.forEach(([color, fy], k) => {
                const cx = k % 2 === 0 ? -20 + rand() * 120 : W - 100 + rand() * 120;
                const cy = H * fy;
                const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 220);
                g.addColorStop(0, color);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.ellipse(cx, cy, 160, 260, 0.4, 0, Math.PI * 2);
                ctx.fill();
            });
            // titik putih kecil
            ctx.fillStyle = 'rgba(255,255,255,0.8)';
            for (let i = 0; i < 10; i++) {
                ctx.beginPath();
                ctx.arc(14 + rand() * 20, 140 + rand() * (H - 260), 2, 0, Math.PI * 2);
                ctx.fill();
            }
        },
        overlay(ctx, geo, style, title) {
            const { W, H, slots } = geo;
            ctx.textBaseline = 'alphabetic';

            // label & judul
            ctx.font = '600 14px "Oswald", sans-serif';
            const label = 'live photo';
            const lw = ctx.measureText(label).width + 26;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.5;
            roundRect(ctx, 40, 30, lw, 24, 12);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.fillText(label, 40 + lw / 2, 47);

            ctx.font = '700 30px "Cinzel Decorative", "Playfair Display", serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('FAN', W / 2 + 10, 50);
            ctx.fillText('WEEK', W / 2 + 10, 82);

            // tulisan vertikal bergantian di kanan tiap foto
            ctx.font = '600 13px "Oswald", sans-serif';
            setSpacing(ctx, 3);
            slots.forEach((slot, i) => {
                ctx.save();
                ctx.translate(W - 38, slot.y + slot.h / 2);
                ctx.rotate(Math.PI / 2);
                ctx.fillStyle = '#ffffff';
                ctx.fillText(i % 2 === 0 ? `${GROUP.name.toUpperCase()} week` : 'LIVE PHOTO', 0, 0);
                ctx.restore();
            });
            setSpacing(ctx, 0);

            // baris bawah
            ctx.textAlign = 'right';
            ctx.font = '500 12px "Oswald", sans-serif';
            ctx.fillStyle = '#e8eeff';
            ctx.fillText('keep the moment at', W - 120, H - 20);
            ctx.font = '700 16px "Oswald", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('live photo', W - 40, H - 20);
            ctx.textAlign = 'left';
            ctx.font = '700 13px "Oswald", sans-serif';
            ctx.fillText(title, 48, H - 20);
        }
    },

    // strip biru lavender: foto pertama beratap rumah, segitiga di kiri, stiker bintang
    littlehouse: {
        placeholder: ['#f1f1f4', '#e3e4ea'],
        geometry(count) {
            const slots = stackSlots(count, { x: 64, w: 440, h: 352, top: 104, gap: 14 }, i => (i === 0 ? { shape: 'house' } : {}));
            return { W: 600, H: 104 + count * 352 + (count - 1) * 14 + 54, slots };
        },
        background(ctx, geo) {
            ctx.fillStyle = '#a9b6ee';
            ctx.fillRect(0, 0, geo.W, geo.H);
        },
        overlay(ctx, geo, style, title) {
            const { W, H, slots } = geo;
            ctx.textBaseline = 'alphabetic';

            // judul lucu
            ctx.save();
            ctx.translate(48, 52);
            ctx.rotate(-0.06);
            stickerText(ctx, 'Our Little', 0, 0, '38px "Patrick Hand", cursive', '#fff6a8', '#6a62c9', 7);
            stickerText(ctx, 'House', 70, 38, '44px "Patrick Hand", cursive', '#ffd1e8', '#6a62c9', 7);
            ctx.restore();

            // label kanan atas
            ctx.font = '600 14px "Oswald", sans-serif';
            const label = 'live photo';
            const lw = ctx.measureText(label).width + 26;
            ctx.fillStyle = '#f7e9ff';
            roundRect(ctx, W - 60 - lw, 34, lw, 26, 13);
            ctx.fill();
            ctx.fillStyle = '#6a62c9';
            ctx.textAlign = 'center';
            ctx.fillText(label, W - 60 - lw / 2, 52);

            // segitiga kecil di kiri tiap foto
            ctx.fillStyle = '#ffffff';
            slots.forEach(slot => {
                const cx = 34;
                const cy = slot.y + slot.h / 2;
                ctx.beginPath();
                ctx.moveTo(cx, cy - 8);
                ctx.lineTo(cx + 8, cy + 6);
                ctx.lineTo(cx - 8, cy + 6);
                ctx.closePath();
                ctx.fill();
            });

            // tulisan vertikal bergantian
            ctx.font = '700 14px "Oswald", sans-serif';
            setSpacing(ctx, 3);
            ctx.fillStyle = '#ffffff';
            slots.forEach((slot, i) => {
                ctx.save();
                ctx.translate(W - 50, slot.y + slot.h / 2);
                ctx.rotate(Math.PI / 2);
                ctx.textAlign = 'center';
                ctx.fillText(i % 2 === 0 ? GROUP.name.toUpperCase() : 'FANMEETING', 0, 0);
                ctx.restore();
            });
            setSpacing(ctx, 0);

            // stiker bintang lucu di pojok foto pertama
            const s0 = slots[0];
            const sx = s0.x + s0.w + 6;
            const sy = s0.y + s0.h - 10;
            ctx.save();
            ctx.translate(sx, sy);
            ctx.rotate(0.2);
            ctx.fillStyle = '#ff9ec7';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            starPath(ctx, 0, 0, 26, 14);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#5b3b6e';
            ctx.beginPath();
            ctx.arc(-6, -2, 2.4, 0, Math.PI * 2);
            ctx.arc(6, -2, 2.4, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#5b3b6e';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 3, 4, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();
            ctx.restore();

            // hati putih di dekat foto ketiga
            if (slots[2]) {
                ctx.fillStyle = '#ffffff';
                heartPath(ctx, slots[2].x - 4, slots[2].y + slots[2].h - 20, 30);
                ctx.fill();
            }

            // baris bawah
            ctx.textAlign = 'left';
            ctx.font = '700 12px "Oswald", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText(title, 64, H - 22);
            ctx.textAlign = 'right';
            ctx.font = '500 12px "Oswald", sans-serif';
            ctx.fillText('keep the moment at', W - 150, H - 22);
            ctx.font = '700 16px "Oswald", sans-serif';
            ctx.fillText('live photo', W - 64, H - 22);
        }
    },

    // diary malam: latar hitam berjaring bintang, foto awan, jendela pemutar musik,
    // perangko dengan label nama, dan bingkai kelinci
    nightdiary: {
        placeholder: ['#f4f4f6', '#e4e4ea'],
        geometry(count) {
            const all = [
                { x: 80, y: 100, w: 440, h: 300, shape: 'cloud' },
                { x: 76, y: 482, w: 448, h: 272, radius: 3, outline: '#1a1a1a' },
                { x: 92, y: 914, w: 416, h: 280, outline: '#1a1a1a' },
                { x: 110, y: 1276, w: 380, h: 390, shape: 'bunny' }
            ];
            const slots = all.slice(0, count).map(s => ({ rot: 0, border: 0, radius: 0, ...s }));
            const H = count === 4 ? 1750 : 1310;
            return {
                W: 600, H, slots,
                win: { x: 56, y: 448, w: 488, h: 372 },
                stamp: { x: 64, y: 888, w: 472, h: 332 }
            };
        },
        background(ctx, geo) {
            const { W, H, slots } = geo;
            const g = ctx.createLinearGradient(0, 0, W, H);
            g.addColorStop(0, '#1d1d22');
            g.addColorStop(0.5, '#111114');
            g.addColorStop(1, '#1b1b20');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);

            // cincin abu-abu besar
            ctx.strokeStyle = 'rgba(255,255,255,0.09)';
            [[300, 260, 330, 46], [300, H - 260, 330, 46], [-40, H * 0.5, 260, 30], [W + 40, H * 0.55, 240, 30]].forEach(([cx, cy, r, lw]) => {
                ctx.lineWidth = lw;
                ctx.beginPath();
                ctx.arc(cx, cy, r, 0, Math.PI * 2);
                ctx.stroke();
            });

            // jaring rasi bintang
            const rand = seededRandom(57);
            const pts = Array.from({ length: 46 }, () => [rand() * W, rand() * H]);
            ctx.strokeStyle = 'rgba(255,255,255,0.22)';
            ctx.lineWidth = 1;
            pts.forEach(([x, y], k) => {
                const [x2, y2] = pts[(k * 7 + 3) % pts.length];
                if (Math.hypot(x2 - x, y2 - y) > 420) return;
                ctx.beginPath();
                ctx.moveTo(x, y);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            });
            pts.forEach(([x, y], k) => {
                ctx.fillStyle = 'rgba(255,255,255,0.85)';
                sparkle(ctx, x, y, k % 5 === 0 ? 9 : 4);
                ctx.fill();
            });
            for (let i = 0; i < 260; i++) {
                ctx.fillStyle = `rgba(255,255,255,${0.15 + rand() * 0.5})`;
                ctx.fillRect(rand() * W, rand() * H, 1.4, 1.4);
            }

            // tepi putih foto awan (bagian dalam tertutup foto)
            const s0 = slots[0];
            ctx.lineJoin = 'round';
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 16;
            slotShapePath(ctx, 'cloud', s0.x, s0.y, s0.w, s0.h, 0);
            ctx.stroke();

            // jendela pemutar musik
            const win = geo.win;
            ctx.fillStyle = '#f9dbe5';
            ctx.strokeStyle = '#1a1a1a';
            ctx.lineWidth = 3;
            roundRect(ctx, win.x, win.y, win.w, win.h, 8);
            ctx.fill();
            ctx.stroke();
            // tiga tombol kecil di bar judul
            for (let k = 0; k < 3; k++) {
                ctx.beginPath();
                ctx.arc(win.x + win.w - 26 - k * 18, win.y + 17, 5, 0, Math.PI * 2);
                ctx.fillStyle = k === 0 ? '#ff8fb3' : '#ffffff';
                ctx.fill();
                ctx.strokeStyle = '#1a1a1a';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            }
            // bar kontrol
            const by = win.y + win.h - 34;
            ctx.fillStyle = '#1a1a1a';
            ctx.font = '700 15px "Space Mono", monospace';
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            const label = GROUP.name;
            const lw = Math.min(ctx.measureText(label).width + 20, 150);
            roundRect(ctx, win.x + 20, by - 14, lw, 28, 4);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.fillText(label, win.x + 30, by + 1, lw - 20);
            ctx.fillStyle = '#1a1a1a';
            const mid = win.x + win.w / 2 + 50;
            const tri = (x, dir, s) => {
                ctx.beginPath();
                ctx.moveTo(x, by - s);
                ctx.lineTo(x + dir * s * 1.4, by);
                ctx.lineTo(x, by + s);
                ctx.closePath();
                ctx.fill();
            };
            tri(mid - 56, -1, 7); tri(mid - 46, -1, 7);
            tri(mid - 10, 1, 13);
            tri(mid + 46, 1, 7); tri(mid + 56, 1, 7);
            heartPath(ctx, win.x + win.w - 36, by + 1, 24);
            ctx.fill();

            // perangko putih bertepi lubang-lubang
            const st = geo.stamp;
            if (slots[2]) {
                ctx.save();
                ctx.beginPath();
                ctx.rect(st.x, st.y, st.w, st.h);
                ctx.clip();
                ctx.beginPath();
                ctx.rect(st.x, st.y, st.w, st.h);
                const hole = 9;
                const step = 26;
                for (let x = st.x; x <= st.x + st.w + 1; x += st.w / Math.round(st.w / step)) {
                    [st.y, st.y + st.h].forEach(y => { ctx.moveTo(x + hole, y); ctx.arc(x, y, hole, 0, Math.PI * 2); });
                }
                for (let y = st.y; y <= st.y + st.h + 1; y += st.h / Math.round(st.h / step)) {
                    [st.x, st.x + st.w].forEach(x => { ctx.moveTo(x + hole, y); ctx.arc(x, y, hole, 0, Math.PI * 2); });
                }
                ctx.fillStyle = '#ffffff';
                ctx.fill('evenodd');
                ctx.restore();
            }

            // tepi pink foto kelinci
            if (slots[3]) {
                const s3 = slots[3];
                ctx.strokeStyle = '#f6a5c3';
                ctx.lineWidth = 18;
                slotShapePath(ctx, 'bunny', s3.x, s3.y, s3.w, s3.h, 0);
                ctx.stroke();
            }
        },
        overlay(ctx, geo, style, title) {
            const { W, H, slots } = geo;
            ctx.textBaseline = 'alphabetic';
            ctx.lineJoin = 'round';

            // logo grup (dibuat putih) atau nama grup di kanan atas
            const logo = groupLogoImage();
            if (idolReady(logo)) {
                const lh = 54;
                const lw = Math.min(lh * (logo.naturalWidth / logo.naturalHeight), 180);
                ctx.save();
                ctx.filter = 'brightness(0) invert(1)';
                ctx.drawImage(logo, W - 30 - lw, 22, lw, lw * (logo.naturalHeight / logo.naturalWidth));
                ctx.restore();
            } else {
                ctx.textAlign = 'right';
                ctx.font = '400 30px "Archivo Black", sans-serif';
                ctx.fillStyle = '#ffffff';
                ctx.fillText(GROUP.name, W - 30, 62);
            }
            ctx.textAlign = 'left';
            ctx.font = '700 14px "Oswald", sans-serif';
            setSpacing(ctx, 3);
            ctx.fillStyle = '#ffffff';
            ctx.fillText('LIVE PHOTO · DIARY', 30, 50);
            setSpacing(ctx, 0);

            // bunga kecil berisi bulan & tanggal di foto awan
            const d = new Date();
            const flower = (cx, cy, text) => {
                ctx.fillStyle = '#fde3ec';
                ctx.strokeStyle = '#1a1a1a';
                ctx.lineWidth = 2;
                ctx.beginPath();
                for (let k = 0; k < 6; k++) {
                    const a = (Math.PI / 3) * k;
                    const px = cx + Math.cos(a) * 15;
                    const py = cy + Math.sin(a) * 15;
                    ctx.moveTo(px + 15, py);
                    ctx.arc(px, py, 15, 0, Math.PI * 2);
                }
                ctx.stroke();
                ctx.fill();
                ctx.fillStyle = '#1a1a1a';
                ctx.font = '400 20px "Archivo Black", sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(text, cx, cy + 1);
                ctx.textBaseline = 'alphabetic';
            };
            const s0 = slots[0];
            flower(s0.x + 18, s0.y + 22, String(d.getMonth() + 1));
            flower(s0.x + s0.w - 22, s0.y + s0.h - 20, String(d.getDate()));

            // smiley di pojok jendela
            const win = geo.win;
            const smx = win.x + 6;
            const smy = win.y + 2;
            ctx.fillStyle = '#f9c9d9';
            ctx.strokeStyle = '#1a1a1a';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(smx, smy, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = '#1a1a1a';
            ctx.beginPath();
            ctx.ellipse(smx - 7, smy - 5, 2.6, 4, 0, 0, Math.PI * 2);
            ctx.ellipse(smx + 7, smy - 5, 2.6, 4, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.beginPath();
            ctx.arc(smx, smy + 2, 11, 0.15 * Math.PI, 0.85 * Math.PI);
            ctx.stroke();

            // headphone di pojok kanan atas jendela
            const hx = win.x + win.w - 8;
            const hy = win.y - 4;
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.arc(hx, hy, 22, Math.PI * 1.05, Math.PI * 1.95);
            ctx.stroke();
            ctx.fillStyle = '#1a1a1a';
            [-1, 1].forEach(side => {
                roundRect(ctx, hx + side * 22 - 7, hy - 6, 14, 22, 5);
                ctx.fill();
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2.5;
                ctx.stroke();
            });

            // label nama di atas perangko + klip + mahkota
            if (slots[2]) {
                const st = geo.stamp;
                const shot = state.shots[2];
                const member = shot && memberById(shot.member);
                const name = member ? member.name : GROUP.name;
                ctx.font = '400 24px "Patrick Hand", cursive';
                const pw = ctx.measureText(name).width + 40;
                const px = W / 2 - pw / 2;
                const py = st.y - 18;
                ctx.fillStyle = '#f9c9d9';
                ctx.strokeStyle = '#1a1a1a';
                ctx.lineWidth = 2.5;
                roundRect(ctx, px, py, pw, 36, 18);
                ctx.fill();
                ctx.stroke();
                ctx.fillStyle = '#1a1a1a';
                ctx.textAlign = 'center';
                ctx.fillText(name, W / 2, py + 26);

                // klip kertas hitam
                const cx = st.x + st.w - 46;
                const cy = st.y - 6;
                ctx.save();
                ctx.translate(cx, cy);
                ctx.rotate(0.35);
                ctx.fillStyle = '#2a2a2e';
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 2;
                roundRect(ctx, -26, -6, 52, 22, 4);
                ctx.fill();
                ctx.stroke();
                ctx.beginPath();
                ctx.moveTo(-16, -6);
                ctx.lineTo(-10, -26);
                ctx.lineTo(10, -26);
                ctx.lineTo(16, -6);
                ctx.stroke();
                ctx.restore();

                // hati kecil di kiri atas
                ctx.strokeStyle = '#ffffff';
                ctx.lineWidth = 3;
                heartPath(ctx, st.x - 2, st.y + 6, 34);
                ctx.fillStyle = '#f6a5c3';
                ctx.fill();
                ctx.stroke();

                // mahkota garis di kanan bawah
                const kx = st.x + st.w - 30;
                const ky = st.y + st.h - 6;
                ctx.strokeStyle = '#1a1a1a';
                ctx.fillStyle = '#ffffff';
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(kx - 22, ky);
                ctx.lineTo(kx - 24, ky - 24);
                ctx.lineTo(kx - 10, ky - 12);
                ctx.lineTo(kx, ky - 30);
                ctx.lineTo(kx + 10, ky - 12);
                ctx.lineTo(kx + 24, ky - 24);
                ctx.lineTo(kx + 22, ky);
                ctx.closePath();
                ctx.fill();
                ctx.stroke();
            }

            // hati kecil di samping kelinci
            if (slots[3]) {
                const s3 = slots[3];
                ctx.fillStyle = '#ffffff';
                heartPath(ctx, s3.x + s3.w + 30, s3.y + s3.h * 0.55, 26);
                ctx.fill();
                ctx.fillStyle = '#f6a5c3';
                heartPath(ctx, s3.x - 34, s3.y + s3.h * 0.4, 20);
                ctx.fill();
            }

            // baris bawah
            const by = H - 30;
            ctx.textAlign = 'left';
            ctx.font = '700 13px "Oswald", sans-serif';
            setSpacing(ctx, 2);
            ctx.fillStyle = '#ffffff';
            ctx.fillText(title, 40, by);
            setSpacing(ctx, 0);
            ctx.textAlign = 'right';
            ctx.font = '500 12px "Oswald", sans-serif';
            ctx.fillStyle = '#cfcfd6';
            ctx.fillText('keep the moment at', W - 120, by);
            ctx.font = '700 16px "Oswald", sans-serif';
            ctx.fillStyle = '#ffffff';
            ctx.fillText('live photo', W - 40, by);
        }
    },

    // strip lavender bergaya photo studio, tulisan vertikal di samping
    lavender: {
        placeholder: ['#ffffff', '#f7f4fb'],
        geometry(count) {
            const slots = stackSlots(count, { x: 70, w: 500, h: 330, top: 96, gap: 10 });
            return { W: 600, H: 96 + count * 330 + (count - 1) * 10 + 58, slots };
        },
        background(ctx, geo, style) {
            ctx.fillStyle = style.bg;
            ctx.fillRect(0, 0, geo.W, geo.H);
        },
        overlay(ctx, geo, style, title) {
            const W = geo.W;
            const ink = '#141414';
            ctx.textBaseline = 'alphabetic';

            // logo kiri atas
            ctx.textAlign = 'left';
            ctx.fillStyle = ink;
            ctx.font = '400 34px "Archivo Black", sans-serif';
            ctx.fillText(GROUP.name, 70, 58);
            ctx.font = '700 10px "Oswald", sans-serif';
            setSpacing(ctx, 2);
            ctx.fillText('LIVE PHOTO GESTURE', 72, 76);
            setSpacing(ctx, 0);

            // label kanan atas
            ctx.font = '600 17px "Oswald", sans-serif';
            const label = 'live photo';
            const lw = ctx.measureText(label).width + 30;
            ctx.fillStyle = ink;
            roundRect(ctx, 570 - lw, 32, lw, 32, 16);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.textAlign = 'center';
            ctx.fillText(label, 570 - lw / 2, 54);

            // tulisan vertikal di sisi kiri
            ctx.save();
            ctx.translate(40, geo.H / 2);
            ctx.rotate(Math.PI / 2);
            ctx.font = '700 15px "Oswald", sans-serif';
            setSpacing(ctx, 3);
            ctx.fillStyle = ink;
            ctx.textAlign = 'center';
            ctx.fillText(`${GROUP.name} · ${title} · LIVE PHOTO GESTURE`, 0, 0);
            setSpacing(ctx, 0);
            ctx.restore();

            // baris bawah
            const by = geo.H - 22;
            ctx.font = '600 11px "Oswald", sans-serif';
            ctx.fillStyle = ink;
            ctx.textAlign = 'left';
            ctx.fillText('© LIVE PHOTO GESTURE', 70, by);
            ctx.textAlign = 'right';
            ctx.font = '500 12px "Oswald", sans-serif';
            ctx.fillText('keep the moment at', 470, by);
            ctx.font = '700 14px "Oswald", sans-serif';
            ctx.fillText('live photo', 570, by);
        }
    }
};

function stripKind(style) {
    return STRIP_KINDS[style.kind] || STRIP_KINDS.classic;
}

function stripGeometry(style, count) {
    return stripKind(style).geometry(count);
}

// slot.shot (opsional): kotak ini menampilkan ulang foto dari shot lain (misalnya polaroid besar)
// slot.shape === 'house': sisi atas kotak berbentuk atap rumah
function drawSlot(ctx, slot, slotIndex, live, style, kind, filter) {
    const i = slot.shot ?? slotIndex;
    const shot = state.shots[i];
    const { x, y, w, h, border: b, radius: r } = slot;

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    if (slot.rot) ctx.rotate((slot.rot * Math.PI) / 180);

    // bayangan + bingkai putih
    if (b > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        roundRect(ctx, -w / 2 + 4, -h / 2 + 6, w, h, r);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        roundRect(ctx, -w / 2, -h / 2, w, h, r);
        ctx.fill();
    }

    // isi kotak
    const ix = -w / 2 + b;
    const iy = -h / 2 + b;
    const iw = w - b * 2;
    const ih = h - b * 2;
    const ir = Math.max(r - b, 0);
    ctx.save();
    slotShapePath(ctx, slot.shape, ix, iy, iw, ih, ir);
    ctx.clip();

    const showLive = live && i === state.current && !shot.photo && state.camera && cameraReady();
    const source = shot.photo || (showLive ? video : null);

    if (filter.css !== 'none') ctx.filter = filter.css;
    if (source) {
        drawCover(ctx, source, ix, iy, iw, ih, showLive && state.mirror);
    } else {
        const [c1, c2] = kind.placeholder;
        const g = ctx.createLinearGradient(ix, iy, ix + iw, iy + ih);
        g.addColorStop(0, c1);
        g.addColorStop(1, c2);
        ctx.fillStyle = g;
        ctx.fillRect(ix, iy, iw, ih);
        // nomor shot di sisi yang kosong
        const hasMember = Boolean(shotMemberImage(shot));
        let nx = ix + iw / 2;
        if (hasMember && state.side === 'right') nx = ix + iw * 0.3;
        if (hasMember && state.side === 'left') nx = ix + iw * 0.7;
        ctx.font = '700 110px "Archivo Black", "Oswald", sans-serif';
        ctx.fillStyle = '#b9b2a4';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(i + 1), nx, iy + ih / 2 + 6);
    }

    const main = shotMemberImage(shot);
    if (state.side === 'both') {
        drawMember(ctx, main, ix, iy, iw, ih, 'right', shot);
        drawMember(ctx, shotMemberImage(shot, 1), ix, iy, iw, ih, 'left', shot);
    } else {
        drawMember(ctx, main, ix, iy, iw, ih, state.side, shot);
    }
    ctx.filter = 'none';

    if (filter.tint && source) {
        ctx.fillStyle = filter.tint;
        ctx.fillRect(ix, iy, iw, ih);
    }
    if (kind.slotExtra) kind.slotExtra(ctx, ix, iy, iw, ih, i, style);
    ctx.restore();

    if (slot.outline) {
        ctx.strokeStyle = slot.outline;
        ctx.lineWidth = 2;
        ctx.strokeRect(ix, iy, iw, ih);
    }

    // tanda shot aktif di pratinjau (tidak untuk kotak salinan)
    if (live && i === state.current && slot.shot === undefined) {
        ctx.strokeStyle = '#fde68a';
        ctx.lineWidth = 6;
        if (slot.shape) slotShapePath(ctx, slot.shape, ix + 3, iy + 3, iw - 6, ih - 6, ir);
        else roundRect(ctx, ix + 3, iy + 3, iw - 6, ih - 6, ir);
        ctx.stroke();
    }
    ctx.restore();
}

// live = tampilkan kamera di shot aktif (untuk pratinjau)
function renderStrip(ctx, live) {
    const style = currentStyle();
    const kind = stripKind(style);
    const filter = findById(FILTERS, state.filter, FILTERS[0]);
    const geo = kind.geometry(state.count);

    ctx.save();
    kind.background(ctx, geo, style);
    ctx.restore();

    geo.slots.forEach((slot, i) => drawSlot(ctx, slot, i, live, style, kind, filter));

    ctx.save();
    kind.overlay(ctx, geo, style, stripTitle());
    ctx.restore();
}

// ---------- Pratinjau ----------
const preview = $('ibPreview');
const previewCtx = preview.getContext('2d');
let dirty = true;

function markDirty() {
    dirty = true;
}

function drawPreview() {
    const { W, H } = stripGeometry(currentStyle(), state.count);
    if (preview.width !== W || preview.height !== H) {
        preview.width = W;
        preview.height = H;
    }
    renderStrip(previewCtx, true);
}

let lastFrame = 0;
function loop(t) {
    const liveNeeded = state.camera && cameraReady() && !state.shots[state.current].photo;
    // kamera digambar ~24 kali per detik; selain itu hanya saat ada perubahan
    if (dirty || (liveNeeded && t - lastFrame > 40)) {
        drawPreview();
        dirty = false;
        lastFrame = t;
    }
    requestAnimationFrame(loop);
}

// ---------- Tombol & pilihan ----------
function makeChip(label, checked, onClick, attrs = {}) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'ib-chip';
    btn.innerText = label;
    btn.setAttribute('role', 'radio');
    btn.setAttribute('aria-checked', checked);
    Object.entries(attrs).forEach(([k, v]) => btn.setAttribute(k, v));
    btn.addEventListener('click', onClick);
    return btn;
}

function buildChoiceList(container, items, current, onPick) {
    container.innerHTML = '';
    items.forEach(item => {
        container.appendChild(makeChip(item.name, item.id === current, () => onPick(item.id), { 'data-id': item.id }));
    });
}

function buildStyleList() {
    buildChoiceList($('ibStyleList'), STRIP_STYLES, state.style, id => {
        state.style = id;
        saveSetting('ibStyle', id);
        buildStyleList();
        markDirty();
    });
    // contoh warna di tiap tombol
    $('ibStyleList').querySelectorAll('.ib-chip').forEach(btn => {
        const s = findById(STRIP_STYLES, btn.dataset.id);
        const dot = document.createElement('span');
        dot.className = 'ib-swatch';
        dot.style.background = s.bg;
        btn.prepend(dot);
    });
}

function buildCountList() {
    buildChoiceList($('ibCountList'), COUNTS, String(state.count), id => {
        state.count = Number(id);
        saveSetting('ibCount', id);
        if (state.current >= state.count) state.current = state.count - 1;
        buildCountList();
        refreshShootUI();
    });
}

function buildFilterList() {
    buildChoiceList($('ibFilterList'), FILTERS, state.filter, id => {
        state.filter = id;
        saveSetting('ibFilter', id);
        buildFilterList();
        markDirty();
    });
}

function buildSideList() {
    buildChoiceList($('ibSideList'), SIDES, state.side, id => {
        state.side = id;
        saveSetting('ibSide', id);
        buildSideList();
        markDirty();
    });
}

function buildShotTabs() {
    const tabs = $('ibShotTabs');
    tabs.innerHTML = '';
    for (let i = 0; i < state.count; i++) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'ib-shot-tab' + (state.shots[i].photo ? ' is-done' : '');
        btn.setAttribute('role', 'tab');
        btn.setAttribute('aria-selected', i === state.current);
        btn.innerText = `Shot ${i + 1}`;
        btn.addEventListener('click', () => {
            state.current = i;
            refreshShootUI();
        });
        tabs.appendChild(btn);
    }
}

function buildWhoCard() {
    const shot = state.shots[state.current];
    $('ibWhoTitle').innerText = `Siapa di shot ${state.current + 1}`;

    const list = $('ibMemberList');
    list.innerHTML = '';
    GROUP.members.forEach(m => {
        const ready = readyPoses(m.id).length > 0;
        const chip = makeChip(m.name, shot.member === m.id, () => {
            shot.member = m.id;
            shot.custom = null;
            buildWhoCard();
            markDirty();
        });
        chip.disabled = !ready;
        list.appendChild(chip);
    });
    if (shot.custom) {
        list.appendChild(makeChip('Foto upload', shot.member === 'custom', () => {
            shot.member = 'custom';
            buildWhoCard();
            markDirty();
        }));
    }

    // pilihan pose member yang dipilih
    const grid = $('ibPoseGrid');
    grid.innerHTML = '';
    if (shot.member && shot.member !== 'custom') {
        const poses = readyPoses(shot.member);
        const active = poses.length ? shot.pose % poses.length : -1;
        poses.forEach((img, idx) => {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'ib-pose';
            btn.setAttribute('role', 'radio');
            btn.setAttribute('aria-checked', idx === active);
            btn.setAttribute('aria-label', `Pose ${idx + 1}`);
            const el = document.createElement('img');
            el.src = img.src;
            el.alt = '';
            btn.appendChild(el);
            btn.addEventListener('click', () => {
                shot.pose = idx;
                buildWhoCard();
                markDirty();
            });
            grid.appendChild(btn);
        });
    }
    grid.hidden = grid.children.length === 0;
    $('ibNobodyBtn').setAttribute('aria-pressed', shot.member === null);
}

function updateToggles() {
    $('ibMirrorBtn').setAttribute('aria-pressed', state.mirror);
    $('ibCameraBtn').setAttribute('aria-pressed', state.camera);
    $('ibCameraBtn').innerText = state.camera ? 'Kamera nyala' : 'Kamera mati';
}

function allShotsDone() {
    return state.shots.slice(0, state.count).every(s => s.photo);
}

function refreshShootUI() {
    buildShotTabs();
    buildWhoCard();
    syncSizeSliders();
    const shot = state.shots[state.current];
    const n = state.current + 1;
    $('ibShootBtn').innerText = shot.photo ? `Ulangi shot ${n}` : `Ambil shot ${n}`;

    const next = state.shots.slice(0, state.count).findIndex(s => !s.photo);
    $('ibNextUp').innerText = next === -1
        ? 'Semua shot sudah diambil. Simpan stripnya di langkah 03.'
        : `Berikutnya: shot ${next + 1}.`;

    const done = allShotsDone();
    $('ibDownloadBtn').disabled = !done;
    $('ibShareBtn').disabled = !done;
    $('ibSaveHint').innerText = done
        ? 'Strip siap! Download atau share sekarang.'
        : 'Ambil semua shot dulu, lalu simpan stripnya.';
    $('ibAutoBtn').disabled = done;
    markDirty();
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

async function captureShot(index) {
    if (!state.camera || !cameraReady()) {
        alert('Kamera belum siap. Pastikan kamera nyala dan izinnya sudah diberikan.');
        return false;
    }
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
    state.shots[index].photo = snapshot();
    flashEffect();

    const next = state.shots.slice(0, state.count).findIndex(s => !s.photo);
    if (next !== -1) state.current = next;
    refreshShootUI();
    return true;
}

async function shootCurrent() {
    if (state.busy) return;
    state.busy = true;
    try {
        await captureShot(state.current);
    } finally {
        state.busy = false;
    }
}

async function shootAll() {
    if (state.busy) return;
    state.busy = true;
    try {
        for (let i = 0; i < state.count; i++) {
            if (state.shots[i].photo) continue;
            const ok = await captureShot(i);
            if (!ok) break;
            await sleep(900); // jeda ganti pose
        }
    } finally {
        state.busy = false;
    }
}

// ---------- Simpan ----------
function renderFinal() {
    const scale = 2; // hasil 1200px lebar
    const c = document.createElement('canvas');
    const { W, H } = stripGeometry(currentStyle(), state.count);
    c.width = W * scale;
    c.height = H * scale;
    const ctx = c.getContext('2d');
    ctx.scale(scale, scale);
    renderStrip(ctx, false);
    return c;
}

function finalBlob() {
    return new Promise((resolve, reject) => {
        try {
            renderFinal().toBlob(b => (b ? resolve(b) : reject(new Error('Gagal membuat gambar'))), 'image/jpeg', 0.92);
        } catch (err) {
            reject(err);
        }
    });
}

function fileName() {
    return `foto-bareng-${stripTitle().toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}.jpg`;
}

function saveFailed(err) {
    console.error(err);
    alert('Strip tidak bisa disimpan kalau halaman dibuka langsung dari file. Buka lewat server (Live Server atau situs Vercel).');
}

async function downloadStrip() {
    try {
        const blob = await finalBlob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName();
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
        saveFailed(err);
    }
}

async function shareStrip() {
    try {
        const blob = await finalBlob();
        const file = new File([blob], fileName(), { type: 'image/jpeg' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], title: 'Foto bareng idol' });
        } else {
            alert('Share tidak didukung di browser ini, jadi stripnya di-download saja.');
            downloadStrip();
        }
    } catch (err) {
        if (err && err.name === 'AbortError') return; // share dibatalkan
        saveFailed(err);
    }
}

// ---------- Event ----------
$('ibTitleInput').value = state.title;
$('ibTitleInput').addEventListener('input', e => {
    state.title = e.target.value;
    saveSetting('ibTitle', state.title);
    markDirty();
});

// Slider ukuran & geser hanya mengubah shot yang sedang dipilih
function syncSizeSliders() {
    const shot = state.shots[state.current];
    $('ibSize').value = shot.size;
    $('ibShift').value = shot.shift;
    $('ibSizeLabel').innerText = `Ukuran & posisi member di shot ${state.current + 1}`;
}

['size', 'shift'].forEach(key => {
    const input = $(key === 'size' ? 'ibSize' : 'ibShift');
    input.addEventListener('input', e => {
        const value = Number(e.target.value);
        state.shots[state.current][key] = value;
        // ukuran diingat untuk kunjungan berikutnya; geser selalu mulai dari tengah
        if (key === 'size') {
            state.size = value;
            saveSetting('ibSize', String(value));
        }
        markDirty();
    });
});

$('ibNobodyBtn').addEventListener('click', () => {
    state.shots[state.current].member = null;
    buildWhoCard();
    markDirty();
});

$('ibUploadBtn').addEventListener('click', () => $('ibUploadInput').click());
$('ibUploadInput').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const img = new Image();
    img.onload = () => {
        const shot = state.shots[state.current];
        shot.custom = img;
        shot.member = 'custom';
        buildWhoCard();
        markDirty();
    };
    img.src = URL.createObjectURL(file);
    e.target.value = '';
});

// member & pose shot ini dipakai di semua shot (posenya dibuat berbeda-beda)
$('ibApplyAllBtn').addEventListener('click', () => {
    const src = state.shots[state.current];
    state.shots.forEach((s, i) => {
        s.member = src.member;
        s.custom = src.custom;
        s.size = src.size;
        s.shift = src.shift;
        s.pose = src.pose + (i - state.current) + 1000;
    });
    buildWhoCard();
    markDirty();
});

$('ibShuffleBtn').addEventListener('click', () => {
    state.shots.forEach(s => { s.pose = randomPose(); });
    buildWhoCard();
    markDirty();
});

$('ibMirrorBtn').addEventListener('click', () => {
    state.mirror = !state.mirror;
    saveSetting('ibMirror', state.mirror ? '1' : '0');
    updateToggles();
    markDirty();
});

$('ibCameraBtn').addEventListener('click', () => {
    state.camera = !state.camera;
    updateToggles();
    if (state.camera) startCamera();
    else stopCamera();
});

$('ibShootBtn').addEventListener('click', shootCurrent);
$('ibAutoBtn').addEventListener('click', shootAll);
$('ibDownloadBtn').addEventListener('click', downloadStrip);
$('ibShareBtn').addEventListener('click', shareStrip);

$('ibChangeFrameBtn').addEventListener('click', () => {
    $('stepFrame').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

$('ibResetBtn').addEventListener('click', () => {
    if (state.busy) return;
    resetShots();
    refreshShootUI();
});

document.addEventListener('keydown', e => {
    if (e.code !== 'Space') return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'button') return;
    e.preventDefault();
    shootCurrent();
});

// ---------- Pilih grup ----------
const groupPicker = $('ibGroupPicker');
const mainLayout = $('ibMain');

// genre yang sedang dibuka di layar pilih grup (K-Pop / J-Pop)
let currentGenre = IDOL_GENRES.some(g => g.id === readSetting('ibGenre', 'kpop'))
    ? readSetting('ibGenre', 'kpop')
    : IDOL_GENRES[0].id;

function buildGenreTabs() {
    const tabs = $('ibGenreTabs');
    tabs.innerHTML = '';
    IDOL_GENRES.forEach(genre => {
        const count = IDOL_GROUPS.filter(g => g.genre === genre.id).length;
        const tab = document.createElement('button');
        tab.type = 'button';
        tab.className = 'ib-genre-tab';
        tab.setAttribute('role', 'tab');
        tab.setAttribute('aria-selected', genre.id === currentGenre);
        tab.append(genre.name);
        const badge = document.createElement('span');
        badge.className = 'ib-genre-count';
        badge.innerText = count;
        tab.appendChild(badge);
        tab.addEventListener('click', () => {
            currentGenre = genre.id;
            saveSetting('ibGenre', genre.id);
            buildGroupPicker();
        });
        tabs.appendChild(tab);
    });
}

function buildGroupPicker() {
    buildGenreTabs();
    const inGenre = IDOL_GROUPS.filter(g => g.genre === currentGenre);
    groupPicker.querySelectorAll('.ib-category-block').forEach(block => {
        block.hidden = !inGenre.some(g => g.type === block.dataset.type);
    });
    const empty = $('ibGenreEmpty');
    empty.hidden = inGenre.length > 0;
    if (!inGenre.length) {
        const genre = IDOL_GENRES.find(g => g.id === currentGenre);
        empty.innerText = `Grup ${genre ? genre.name : ''} segera hadir! Nantikan ya.`;
    }

    groupPicker.querySelectorAll('.ib-group-grid').forEach(grid => {
        grid.innerHTML = '';
        inGenre.filter(g => g.type === grid.dataset.type).forEach(group => {
            const available = groupAvailable(group);
            const card = document.createElement('button');
            card.type = 'button';
            card.className = 'ib-group-card';
            card.disabled = !available;

            // foto beberapa member (atau inisial kalau belum ada foto)
            const faces = document.createElement('span');
            faces.className = 'ib-group-faces';
            group.members.slice(0, 4).forEach(m => {
                const face = document.createElement('span');
                face.className = 'ib-group-face';
                if (m.poses) {
                    const img = document.createElement('img');
                    img.src = idolSrcs(group, m)[0];
                    img.alt = '';
                    face.appendChild(img);
                } else {
                    face.innerText = m.name.charAt(0).toUpperCase();
                }
                faces.appendChild(face);
            });

            const name = document.createElement('span');
            name.className = 'ib-group-name';
            name.innerText = group.name;
            showGroupLogo(group, name);

            const meta = document.createElement('span');
            meta.className = 'ib-group-meta';
            meta.innerText = `${group.members.length} member`;

            card.append(faces, name, meta);
            if (!available) {
                const badge = document.createElement('span');
                badge.className = 'ib-group-badge';
                badge.innerText = 'Segera hadir';
                card.appendChild(badge);
                card.title = 'Foto member belum tersedia';
            }
            card.addEventListener('click', () => selectGroup(group.id));
            grid.appendChild(card);
        });
    });
}

// Ganti teks nama grup dengan logonya (kalau file logo ada dan berhasil dimuat)
function showGroupLogo(group, textEl) {
    const src = groupLogoSrc(group);
    if (!src) return;
    const logo = new Image();
    logo.className = textEl.className.replace('name', 'logo');
    if (textEl.id) logo.id = textEl.id;
    logo.alt = group.name;
    logo.onload = () => textEl.replaceWith(logo);
    logo.src = src;
}

function selectGroup(id) {
    const group = getIdolGroup(id);
    if (!group || !groupAvailable(group)) return;
    GROUP = group;
    saveSetting('ibGroup', id);
    const nameEl = document.createElement('strong');
    nameEl.id = 'ibGroupName';
    nameEl.className = 'ib-group-bar-name';
    nameEl.innerText = group.name;
    const oldName = $('ibGroupName');
    oldName.replaceWith(nameEl);
    showGroupLogo(group, nameEl);
    resetShots();
    groupPicker.hidden = true;
    mainLayout.hidden = false;
    refreshShootUI();
    window.scrollTo({ top: 0 });
    if (state.camera && !stream) startCamera();
}

function showGroupPicker() {
    if (state.busy) return;
    mainLayout.hidden = true;
    groupPicker.hidden = false;
    stopCamera();
    window.scrollTo({ top: 0 });
}

$('ibChangeGroupBtn').addEventListener('click', showGroupPicker);

// ---------- Mulai ----------
buildStyleList();
buildCountList();
buildFilterList();
buildSideList();
updateToggles();
refreshShootUI();
requestAnimationFrame(loop);
buildGroupPicker(); // kamera baru dinyalakan setelah grup dipilih
if (document.fonts && document.fonts.ready) document.fonts.ready.then(markDirty);
