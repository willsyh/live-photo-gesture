// ==================== PEMANDU POSE (gesture.html) ====================
// Memandu user mencoba pose satu per satu di bawah kamera. script.js melaporkan
// pose yang sedang terbaca lewat poseGuide.observe(id), dan foto yang baru jadi
// lewat poseGuide.photoTaken().
//
// Menambah pose: tambahkan satu objek di POSES. "id" harus sama dengan mode di
// updateState() (script.js), kecuali 'palm' (telapak terbuka).
const POSES = [
    { id: 'palm', emoji: '✋', name: 'Telapak', part: 'hand',
      ask: 'Buka telapak tanganmu ke kamera', tip: 'Kelima jari lurus, seperti mau tos.',
      done: 'Kamera sudah melihat tanganmu.' },
    // selesai saat foto jadi, bukan saat kepalan terbaca
    { id: 'lawan', emoji: '✊', name: 'Ambil foto', part: 'hand',
      ask: 'Sekarang kepalkan tanganmu', tip: 'Mulai dari ✋, lalu ✊. Foto diambil otomatis setelah 3, 2, 1.',
      done: 'Fotomu sudah masuk Album.' },
    { id: 'blur', emoji: '✌️', name: 'Dua jari', part: 'hand',
      ask: 'Angkat dua jari', tip: 'Telunjuk dan jari tengah, jari lain dilipat.',
      done: 'Dua jari membuat gambarmu blur.' },
    { id: 'telunjuk', emoji: '☝️', name: 'Telunjuk', part: 'hand',
      ask: 'Angkat jari telunjuk saja', tip: 'Jari lain dilipat, seperti menunjuk ke atas.',
      done: 'Telunjukmu terbaca.' },
    { id: 'metal', emoji: '🤟', name: 'Metal', part: 'hand',
      ask: 'Angkat telunjuk dan kelingking', tip: 'Jari tengah dan jari manis dilipat.',
      done: 'Layarnya ikut bergetar.' },
    { id: 'sarangheyo', emoji: '❤️', name: 'Hati', part: 'hand',
      ask: 'Buat hati kecil dengan jarimu', tip: 'Tempelkan ujung jempol dan ujung telunjuk.',
      done: 'Hujan hati untuk kamu.' },
    { id: 'ngangap', emoji: '😲', name: 'Mangap', part: 'face',
      ask: 'Buka mulutmu lebar-lebar', tip: 'Turunkan tangan supaya wajahmu terlihat.',
      done: 'Mulutmu terbaca.' },
    { id: 'cemberut', emoji: '😡', name: 'Cemberut', part: 'face',
      ask: 'Tekuk ujung bibirmu ke bawah', tip: 'Seperti sedang ngambek.',
      done: 'Cemberutmu meyakinkan.' },
    { id: 'tutup_mulut', emoji: '🤭', name: 'Tutup mulut', part: 'face',
      ask: 'Tutup mulutmu dengan tangan', tip: 'Seperti sedang menahan tawa.',
      done: 'Rahasiamu aman.' }
];

const poseGuide = (() => {
    const STORAGE_KEY = 'poseTried';
    const HOLD_MS = 600;       // pose harus ditahan sebentar supaya tidak terhitung tak sengaja
    const WRONG_HOLD_MS = 1500; // baru beri saran kalau pose lain terbaca selama ini
    const SUCCESS_MS = 2200;

    const root = document.getElementById('poseGuide');
    const emojiEl = document.getElementById('poseEmoji');
    const askEl = document.getElementById('poseAsk');
    const tipEl = document.getElementById('poseTip');
    const countEl = document.getElementById('poseCount');
    const skipBtn = document.getElementById('poseSkip');
    const listEl = document.getElementById('poseList');

    const byId = id => POSES.find(p => p.id === id);
    const tried = new Set(loadTried());
    const buttons = {};

    let target = null; // null = semua pose sudah dicoba
    let live = null;
    let liveSince = 0;
    let liveCounted = false;
    let successTimer = 0;

    function loadTried() {
        try {
            const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
            return Array.isArray(saved) ? saved.filter(byId) : [];
        } catch {
            return [];
        }
    }

    function saveTried() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify([...tried]));
        } catch { /* localStorage tidak tersedia */ }
    }

    function setText(el, text) {
        if (el.textContent !== text) el.textContent = text;
    }

    function render() {
        const success = successTimer !== 0;
        root.classList.toggle('is-success', success);
        if (success) {
            setText(askEl, 'Berhasil!');
            setText(tipEl, target.done);
        } else if (target) {
            setText(askEl, target.ask);
            setText(tipEl, target.tip);
        } else {
            setText(askEl, 'Semua pose sudah kamu coba');
            setText(tipEl, 'Untuk foto lagi: ✋ lalu ✊. Tekan gambar pose untuk melihat caranya.');
        }
        setText(emojiEl, target ? target.emoji : '🎉');
        setText(countEl, `${tried.size} dari ${POSES.length} pose sudah dicoba`);
        skipBtn.hidden = !target || success;
        POSES.forEach(p => {
            const btn = buttons[p.id];
            btn.classList.toggle('is-tried', tried.has(p.id));
            btn.classList.toggle('is-live', live === p.id);
            btn.setAttribute('aria-pressed', String(target === p));
            btn.setAttribute('aria-label', tried.has(p.id) ? `${p.name}, sudah dicoba` : p.name);
        });
    }

    function setTarget(pose) {
        clearTimeout(successTimer);
        successTimer = 0;
        target = pose;
        liveCounted = false; // pose yang sedang ditahan boleh langsung dihitung
        liveSince = performance.now();
        render();
    }

    // Pose berikutnya yang belum dicoba, dimulai setelah pose sekarang.
    function nextPose() {
        const start = target ? POSES.indexOf(target) + 1 : 0;
        const ordered = [...POSES.slice(start), ...POSES.slice(0, start)];
        return ordered.find(p => !tried.has(p.id)) || null;
    }

    function complete(pose) {
        tried.add(pose.id);
        saveTried();
        if (pose === target && !successTimer) {
            successTimer = setTimeout(() => setTarget(nextPose()), SUCCESS_MS);
        }
        render();
    }

    function observe(id) {
        const now = performance.now();
        if (id !== live) {
            live = id;
            liveSince = now;
            liveCounted = false;
            render();
            return;
        }
        if (!live) return;
        const held = now - liveSince;
        if (!liveCounted && held >= HOLD_MS && live !== 'lawan') {
            liveCounted = true;
            complete(byId(live));
        }
        if (target && !successTimer && live !== target.id && held >= WRONG_HOLD_MS) showCorrection();
    }

    function showCorrection() {
        const seen = byId(live);
        // telapak terbuka adalah posisi awal, bukan pose yang salah
        if (live === 'palm') return;
        const fix = target.part === 'hand' && seen.part === 'face'
            ? 'Santaikan wajahmu, lalu coba lagi.'
            : 'Dekatkan ke kamera, lalu coba lagi.';
        setText(tipEl, `Yang terbaca: ${seen.emoji} ${seen.name}. ${fix}`);
    }

    POSES.forEach(p => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pose-item';
        btn.innerHTML = `<span class="pose-item-emoji" aria-hidden="true">${p.emoji}</span><span>${p.name}</span>`;
        btn.addEventListener('click', () => setTarget(p));
        listEl.appendChild(btn);
        buttons[p.id] = btn;
    });
    // "Lewati" harus selalu pindah, walau tinggal satu pose yang belum dicoba
    skipBtn.addEventListener('click', () => {
        const next = nextPose();
        setTarget(next === target ? POSES[(POSES.indexOf(target) + 1) % POSES.length] : next);
    });
    setTarget(nextPose());

    return { observe, photoTaken: () => complete(byId('lawan')) };
})();
