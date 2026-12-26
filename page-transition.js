// ==================== TRANSISI ANTAR HALAMAN ====================
// Tirai photobooth menutup saat menu diklik, lalu terbuka di halaman tujuan.
// Dimuat tepat setelah <body> supaya tirai sudah tertutup sebelum isi halaman tampil.
(() => {
    const STORAGE_KEY = 'pageTransition';
    const CLOSE_MS = 800;
    const OPEN_MS = 850;
    const HOLD_MS = 180;
    const MAX_WAIT_MS = 1500; // tirai tetap dibuka walau script halaman lambat
    const FLAG_MAX_AGE_MS = 30000;
    const STUCK_MS = 10000;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const curtain = document.createElement('div');
    curtain.className = 'page-curtain';
    curtain.setAttribute('aria-hidden', 'true');
    curtain.innerHTML = `
        <canvas class="page-curtain-cloth"></canvas>
        <div class="page-curtain-sign"></div>`;
    const sign = curtain.querySelector('.page-curtain-sign');

    const cloth = curtain.querySelector('.page-curtain-cloth');
    const ctx = cloth.getContext('2d');

    // ---------- Gambar kain ----------
    const FOLD_TONES = ['#a82121', '#bb2a2a', '#c62f2f', '#dc4a45', '#c62f2f', '#b52727'];
    const FOLD_WIDTH = 64;
    const EDGE_STEPS = 28;
    const BOTTOM_LAG = 0.7; // makin besar, bagian bawah makin tertinggal dan melengkung
    const HEM_LIFT = 0.2;   // tinggi lengkungan ujung bawah, relatif ke tinggi layar

    let progress = 0; // 0 = terbuka penuh, 1 = tertutup rapat
    let frame = 0;

    const clamp01 = n => Math.min(1, Math.max(0, n));
    const easeInOut = n => (1 - Math.cos(Math.PI * n)) / 2;

    // Seberapa jauh tepi kain sudah menutup pada ketinggian v (0 = atas, 1 = bawah).
    function reachAt(v) {
        return easeInOut(clamp01(progress * (1 + BOTTOM_LAG) - BOTTOM_LAG * v * v));
    }

    function drawCloth() {
        const w = window.innerWidth;
        const h = window.innerHeight;
        const scale = Math.min(window.devicePixelRatio || 1, 1.5);
        const pxW = Math.round(w * scale);
        const pxH = Math.round(h * scale);
        if (cloth.width !== pxW || cloth.height !== pxH) {
            cloth.width = pxW;
            cloth.height = pxH;
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, pxW, pxH);
        if (progress <= 0) return;

        const half = w / 2;
        const lift = HEM_LIFT * h * (1 - reachAt(1));
        const reach = Array.from({ length: EDGE_STEPS + 1 }, (_, i) => reachAt(i / EDGE_STEPS) * half);
        const strips = Math.max(4, Math.round(half / FOLD_WIDTH)) * FOLD_TONES.length;

        // garis vertikal kain pada posisi u (0 = tepi layar, 1 = tepi dalam)
        const trace = (u, upward) => {
            const bottom = h - lift * u * u;
            for (let n = 0; n <= EDGE_STEPS; n++) {
                const i = upward ? EDGE_STEPS - n : n;
                ctx.lineTo(reach[i] * u, bottom * i / EDGE_STEPS);
            }
        };

        for (const side of [1, -1]) {
            ctx.setTransform(scale * side, 0, 0, scale, side === 1 ? 0 : pxW, 0);
            for (let i = 0; i < strips; i++) {
                ctx.fillStyle = FOLD_TONES[i % FOLD_TONES.length];
                ctx.beginPath();
                trace(i / strips, false);
                // sedikit menumpuk ke strip berikutnya supaya tidak ada celah
                trace(Math.min(1, (i + 1.5) / strips), true);
                ctx.fill();
            }
            ctx.strokeStyle = '#1a1a1a';
            ctx.lineWidth = 4;
            ctx.lineJoin = 'round';
            ctx.beginPath();
            trace(1, false);
            for (let n = EDGE_STEPS; n >= 0; n--) {
                const u = n / EDGE_STEPS;
                ctx.lineTo(reach[EDGE_STEPS] * u, h - lift * u * u);
            }
            ctx.stroke();
        }
    }

    // Dipakai halaman untuk menunda kerja berat (misalnya AI gesture) selama tirai
    // tampil, karena keduanya berebut thread utama dan tirai jadi patah-patah.
    const idleWaiters = [];
    window.whenCurtainIdle = () => curtain.classList.contains('is-active')
        ? new Promise(resolve => idleWaiters.push(resolve))
        : Promise.resolve();

    function moveCloth(target, duration) {
        cancelAnimationFrame(frame);
        const from = progress;
        let last = performance.now();
        let elapsed = 0;
        curtain.classList.add('is-active');
        const step = now => {
            // Saat membuka, halaman baru masih memuat: jeda panjang dipotong supaya
            // tirai tidak melompat. Saat menutup, durasi harus tepat sebelum pindah.
            const delta = Math.max(0, now - last);
            elapsed += target === 0 ? Math.min(delta, 34) : delta;
            last = now;
            const t = clamp01(elapsed / duration);
            progress = from + (target - from) * t;
            drawCloth();
            if (t < 1) frame = requestAnimationFrame(step);
            else if (target === 0) {
                curtain.classList.remove('is-active');
                idleWaiters.splice(0).forEach(resolve => resolve());
            }
        };
        frame = requestAnimationFrame(step);
    }

    let leaving = false;
    let stuckTimer = 0;

    // Label halaman tujuan, atau null kalau halaman ini tidak dibuka lewat menu.
    function takeArrivalLabel() {
        try {
            const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY));
            sessionStorage.removeItem(STORAGE_KEY);
            return saved && Date.now() - saved.time < FLAG_MAX_AGE_MS ? saved.label : null;
        } catch {
            return null;
        }
    }

    function openCurtain() {
        if (!curtain.classList.contains('is-closed')) return;
        curtain.classList.remove('is-closed');
        moveCloth(0, OPEN_MS);
    }

    function leaveTo(link) {
        const label = link.dataset.label || link.textContent.trim();
        leaving = true;
        sign.textContent = label;
        curtain.classList.add('is-closed');
        moveCloth(1, CLOSE_MS);
        setTimeout(() => {
            try {
                sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ label, time: Date.now() }));
            } catch { /* tanpa storage, halaman tujuan langsung tampil */ }
            location.href = link.href;
        }, CLOSE_MS + 60); // beri waktu frame terakhir (tertutup rapat) tampil
        // navigasi batal atau gagal: jangan biarkan halaman tertutup terus
        stuckTimer = setTimeout(() => {
            leaving = false;
            openCurtain();
        }, STUCK_MS);
    }

    const arrivalLabel = takeArrivalLabel();
    const arriving = arrivalLabel !== null && !reducedMotion.matches;
    if (arriving) {
        sign.textContent = arrivalLabel;
        curtain.classList.add('is-closed', 'is-active');
        progress = 1;
        drawCloth();
    }
    document.body.prepend(curtain);

    if (arriving) {
        const openSoon = () => setTimeout(() => { if (!leaving) openCurtain(); }, HOLD_MS);
        document.addEventListener('DOMContentLoaded', openSoon, { once: true });
        setTimeout(() => { if (!leaving) openCurtain(); }, MAX_WAIT_MS);
    }

    window.addEventListener('resize', () => {
        if (curtain.classList.contains('is-active')) drawCloth();
    });

    document.addEventListener('click', e => {
        const link = e.target.closest('.site-nav-link, .lp-bay');
        if (!link || e.defaultPrevented || e.button !== 0) return;
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; // buka di tab baru
        if (link.getAttribute('aria-current') === 'page' || reducedMotion.matches) return;
        e.preventDefault();
        if (!leaving) leaveTo(link);
    });

    // Tombol Back bisa memulihkan halaman persis saat tirainya masih tertutup.
    window.addEventListener('pageshow', e => {
        if (!e.persisted) return;
        clearTimeout(stuckTimer);
        leaving = false;
        openCurtain();
    });
})();
