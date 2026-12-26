// ==================== TRANSISI ANTAR HALAMAN ====================
// Tirai photobooth menutup saat menu diklik, lalu terbuka di halaman tujuan.
// Dimuat tepat setelah <body> supaya tirai sudah tertutup sebelum isi halaman tampil.
(() => {
    const STORAGE_KEY = 'pageTransition';
    const CLOSE_MS = 520; // samakan dengan durasi .page-curtain-panel di style.css
    const HOLD_MS = 180;
    const MAX_WAIT_MS = 1500; // tirai tetap dibuka walau script halaman lambat
    const FLAG_MAX_AGE_MS = 30000;
    const STUCK_MS = 10000;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const curtain = document.createElement('div');
    curtain.className = 'page-curtain';
    curtain.setAttribute('aria-hidden', 'true');
    curtain.innerHTML = `
        <div class="page-curtain-panel page-curtain-left"></div>
        <div class="page-curtain-panel page-curtain-right"></div>
        <div class="page-curtain-sign"></div>`;
    const sign = curtain.querySelector('.page-curtain-sign');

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
        curtain.classList.remove('is-closed');
    }

    function leaveTo(link) {
        const label = link.textContent.trim();
        leaving = true;
        sign.textContent = label;
        curtain.classList.add('is-closed');
        setTimeout(() => {
            try {
                sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ label, time: Date.now() }));
            } catch { /* tanpa storage, halaman tujuan langsung tampil */ }
            location.href = link.href;
        }, CLOSE_MS);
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
        curtain.classList.add('is-closed');
    }
    document.body.prepend(curtain);

    if (arriving) {
        const openSoon = () => setTimeout(() => { if (!leaving) openCurtain(); }, HOLD_MS);
        document.addEventListener('DOMContentLoaded', openSoon, { once: true });
        setTimeout(() => { if (!leaving) openCurtain(); }, MAX_WAIT_MS);
    }

    document.addEventListener('click', e => {
        const link = e.target.closest('.site-nav-link');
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
