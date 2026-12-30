// =====================================================================
// AKSI OPERATOR
// =====================================================================
function switchMainView(v) {
    if (MODE === 'publik') v = 'publik';
    else if (v === 'publik') { location.href = 'index.html'; return; }
    if (v === 'admin' && !sesi()) v = 'login';
    $('view-publik').classList.toggle('d-none', v !== 'publik');
    $('view-login').classList.toggle('d-none', v !== 'login');
    $('view-admin').classList.toggle('d-none', v !== 'admin');
    if (v === 'admin') { isiFormInfo(); isiAkun(); }
    if (v === 'login') aturLogin();
    window.scrollTo({ top: 0, behavior: 'instant' });
}
function switchAdminTab(tab) {
    document.querySelectorAll('.admin-tab').forEach(el => el.classList.toggle('d-none', el.id !== 'admin-tab-' + tab));
    document.querySelectorAll('[data-tab]').forEach(a => a.classList.toggle('active', a.dataset.tab === tab));
}
function showToast(msg) {
    $('toast-msg').textContent = msg;
    bootstrap.Toast.getOrCreateInstance('#toast-box', { delay: 3500 }).show();
}
const modal = id => bootstrap.Modal.getOrCreateInstance(id);

function toggleNikMasking() {
    maskNIK = !maskNIK;
    $('btn-mask-toggle').innerHTML = maskNIK ? '<i class="bi bi-eye-slash me-1"></i>Privasi NIK: Disamarkan' : '<i class="bi bi-eye me-1"></i>Privasi NIK: Tampil Penuh';
    renderSemua();
}

function catatMutasi(jenis, p, tanggal, batal) {
    DB.mutasi.push({ id: idBaru(), tanggal: tanggal || hariIni(), jenis, nik: p.nik, nama: p.nama, dusun: p.dusun, ...batal });
}

// --- Penduduk ---
let nikDiubah = null;
function bukaFormPenduduk(nik, asal) {
    nikDiubah = nik || null;
    const p = DB.penduduk.find(x => x.nik === nik);
    $('form-penduduk').reset();
    $('lblTambah').textContent = p ? 'Ubah Data Penduduk' : 'Input Data Penduduk Baru';
    $('wrap-asal').classList.toggle('d-none', !!p);
    $('add-asal').value = asal || 'Data Awal';
    const v = p || { nik: '', kk: '', nama: '', jk: JK[0], tempat: 'Kuningan', lahir: '', dusun: DUSUN[0], rt: '001', rw: '001', pendidikan: PENDIDIKAN[0], pekerjaan: PEKERJAAN[0], kawin: KAWIN[0], shdk: SHDK[2], status: asal === 'Pindah Datang' ? 'Pendatang' : 'Tetap' };
    Object.keys(v).forEach(k => { const el = $('add-' + k); if (el) el.value = v[k]; });
    modal('#modal-tambah-penduduk').show();
}

function handleSimpanPenduduk(e) {
    e.preventDefault();
    const d = {};
    ['nik', 'kk', 'nama', 'jk', 'tempat', 'lahir', 'dusun', 'rt', 'rw', 'pendidikan', 'pekerjaan', 'kawin', 'shdk', 'status'].forEach(k => d[k] = $('add-' + k).value.trim());
    d.rt = d.rt.padStart(3, '0'); d.rw = d.rw.padStart(3, '0');
    if (!/^\d{16}$/.test(d.nik) || !/^\d{16}$/.test(d.kk)) return showToast('NIK dan No. KK harus tepat 16 angka.');
    if (d.lahir > hariIni()) return showToast('Tanggal lahir tidak boleh di masa depan.');
    if (DB.penduduk.some(p => p.nik === d.nik && p.nik !== nikDiubah)) return showToast('NIK tersebut sudah terdaftar.');
    if (nikDiubah) {
        const i = DB.penduduk.findIndex(p => p.nik === nikDiubah), lama = DB.penduduk[i];
        DB.penduduk[i] = d;
        if (lama.status !== d.status && (d.status === 'Pindah Keluar' || d.status === 'Meninggal'))
            catatMutasi(d.status === 'Meninggal' ? 'Kematian' : 'Pindah Keluar', d, null, { statusLama: lama.status });
        if (nikDiubah !== d.nik) {
            DB.bantuan.forEach(b => { if (b.nik === nikDiubah) b.nik = d.nik; });
            DB.mutasi.forEach(m => { if (m.nik === nikDiubah) m.nik = d.nik; });
        }
        DB.bantuan.forEach(b => { if (b.nik === d.nik) { b.nama = d.nama; b.dusun = d.dusun; } });
        simpan(`Mengubah data penduduk ${d.nama}`);
    } else {
        const asal = $('add-asal').value;
        if (asal === 'Pindah Datang') d.status = 'Pendatang';
        DB.penduduk.unshift(d);
        if (asal !== 'Data Awal') catatMutasi(asal, d, asal === 'Kelahiran' ? d.lahir : null, { dibuat: true });
        simpan(`Menambah penduduk ${d.nama} (${asal})`);
    }
    modal('#modal-tambah-penduduk').hide();
    showToast(`Data ${d.nama} tersimpan.`);
}

// --- Mutasi ---
function aturFormMutasi() {
    const masuk = /Kelahiran|Datang/.test($('mutasi-jenis').value);
    $('mutasi-masuk').classList.toggle('d-none', !masuk);
    $('mutasi-keluar').classList.toggle('d-none', masuk);
    $('mutasi-nik').required = !masuk;
}
function cekMutasiNIK() {
    const p = DB.penduduk.find(x => x.nik === $('mutasi-nik').value.trim());
    $('mutasi-info').textContent = p ? `${p.nama} • ${p.dusun} • ${p.status}` : 'Ketik NIK penduduk yang sudah terdaftar.';
}
function handleMutasiSubmit(e) {
    e.preventDefault();
    const jenis = $('mutasi-jenis').value;
    if (/Kelahiran|Datang/.test(jenis)) return bukaFormPenduduk(null, jenis);
    const p = DB.penduduk.find(x => x.nik === $('mutasi-nik').value.trim());
    if (!p) return showToast('NIK tidak ditemukan di data penduduk.');
    if (!aktif(p)) return showToast(`${p.nama} sudah berstatus ${p.status}.`);
    const tgl = $('mutasi-tanggal').value || hariIni();
    if (tgl > hariIni()) return showToast('Tanggal peristiwa tidak boleh di masa depan.');
    const statusLama = p.status;
    p.status = jenis === 'Kematian' ? 'Meninggal' : 'Pindah Keluar';
    catatMutasi(jenis, p, tgl, { statusLama });
    e.target.reset(); aturFormMutasi(); cekMutasiNIK();
    simpan(`Mencatat ${jenis}: ${p.nama}`);
    showToast(`${jenis} ${p.nama} tercatat dan status diperbarui otomatis.`);
}
async function batalMutasi(id) {
    const m = DB.mutasi.find(x => x.id === id);
    if (!m || !await tanya(`Batalkan catatan ${m.jenis} untuk ${m.nama}? Data penduduk akan dikembalikan seperti sebelumnya.`)) return;
    if (m.dibuat) DB.penduduk = DB.penduduk.filter(p => p.nik !== m.nik);
    if (m.statusLama) { const p = DB.penduduk.find(x => x.nik === m.nik); if (p) p.status = m.statusLama; }
    DB.mutasi = DB.mutasi.filter(x => x.id !== id);
    simpan(`Membatalkan ${m.jenis}: ${m.nama}`);
}

// --- Bantuan ---
let bantuanDiubah = null;
function bukaFormBantuan(id) {
    bantuanDiubah = id || null;
    const b = DB.bantuan.find(x => x.id === id) || { nik: '', program: PROGRAM[0], periode: `Triwulan ${['I', 'II', 'III', 'IV'][Math.floor(new Date().getMonth() / 3)]} ${new Date().getFullYear()}`, nominal: '', status: STATUS_BANTUAN[0], tglSalur: '', ket: '' };
    $('form-bantuan').reset();
    $('lblBantuan').textContent = id ? 'Ubah Data Penerima' : 'Tambah Penerima Bantuan';
    ['nik', 'program', 'periode', 'nominal', 'status', 'tglSalur', 'ket'].forEach(k => $('bn-' + k).value = b[k] ?? '');
    cekBantuanNIK();
    modal('#modal-bantuan').show();
}
function cekBantuanNIK() {
    const p = DB.penduduk.find(x => x.nik === $('bn-nik').value.trim());
    $('bn-info').textContent = p ? `✓ ${p.nama} • ${p.dusun}${aktif(p) ? '' : ' • ' + p.status}` : 'Ketik atau pilih NIK; nama dan dusun terisi otomatis.';
}
function handleSimpanBantuan(e) {
    e.preventDefault();
    const d = {};
    ['nik', 'program', 'periode', 'nominal', 'status', 'tglSalur', 'ket'].forEach(k => d[k] = $('bn-' + k).value.trim());
    const p = DB.penduduk.find(x => x.nik === d.nik);
    if (!p) return showToast('NIK belum ada di data penduduk. Tambahkan penduduknya dulu.');
    d.nominal = +d.nominal || 0;
    d.nama = p.nama; d.dusun = p.dusun;
    if (DB.bantuan.some(b => b.id !== bantuanDiubah && b.nik === d.nik && b.program === d.program && b.periode === d.periode))
        return showToast('Penerima ini sudah tercatat untuk program dan periode yang sama.');
    if (d.status === 'Disalurkan' && !d.tglSalur) d.tglSalur = hariIni();
    if (d.status !== 'Disalurkan') d.tglSalur = '';
    if (bantuanDiubah) Object.assign(DB.bantuan.find(b => b.id === bantuanDiubah), d);
    else DB.bantuan.unshift({ id: idBaru(), ...d });
    modal('#modal-bantuan').hide();
    simpan(`${bantuanDiubah ? 'Mengubah' : 'Menambah'} penerima ${d.program}: ${d.nama}`);
    showToast('Data penerima tersimpan.');
}

// --- Detail & KK ---
function bukaDetail(nik) {
    const p = DB.penduduk.find(x => x.nik === nik);
    if (!p) return;
    const bantu = DB.bantuan.filter(b => b.nik === nik).map(b => `${b.program} (${b.periode}, ${b.status})`).join('; ') || '-';
    $('det-list').innerHTML = [['Nama Lengkap', p.nama], ['NIK', p.nik], ['Nomor KK', p.kk], ['Jenis Kelamin', p.jk], ['Tempat, Tanggal Lahir', `${p.tempat || '-'}, ${tglTampil(p.lahir)}`], ['Alamat Domisili', `${p.dusun} RT ${p.rt} / RW ${p.rw}`], ['Pendidikan Terakhir', p.pendidikan], ['Pekerjaan', p.pekerjaan], ['Status Perkawinan', p.kawin], ['Hubungan Dalam Keluarga', p.shdk], ['Riwayat Bantuan', bantu]]
        .map(([k, v]) => `<li class="list-group-item d-flex justify-content-between gap-3 px-4"><span class="text-muted-2">${k}</span><strong class="text-end">${esc(v)}</strong></li>`).join('');
    modal('#modal-detail-penduduk').show();
}
function bukaKK(kk) {
    const ang = daftarKK().get(kk) || [];
    $('kk-modal-sub').textContent = `Nomor Kartu Keluarga: ${tampilNIK(kk)}`;
    $('kk-anggota').innerHTML = ang.map(p => `<tr><td class="mono">${esc(tampilNIK(p.nik))}</td><td class="fw-semibold">${esc(p.nama)}</td><td>${esc(p.jk)}</td><td>${esc(p.shdk)}</td></tr>`).join('');
    modal('#modal-kk-detail').show();
}

document.addEventListener('click', async e => {
    const t = e.target.closest('[data-aksi]');
    if (!t) return;
    const { aksi, id } = t.dataset;
    if (aksi === 'detail') bukaDetail(id);
    if (aksi === 'edit') bukaFormPenduduk(id);
    if (aksi === 'kk') bukaKK(id);
    if (aksi === 'batal-mutasi') batalMutasi(id);
    if (aksi === 'edit-bantuan') bukaFormBantuan(id);
    if (aksi === 'hapus') {
        const p = DB.penduduk.find(x => x.nik === id);
        if (p && await tanya(`Hapus data ${p.nama}? Untuk warga yang pindah/meninggal, gunakan Pencatatan Mutasi. Hapus hanya untuk salah input. Riwayat mutasi dan bantuannya ikut terhapus.`)) {
            DB.penduduk = DB.penduduk.filter(x => x.nik !== id);
            DB.mutasi = DB.mutasi.filter(x => x.nik !== id);
            DB.bantuan = DB.bantuan.filter(x => x.nik !== id);
            simpan(`Menghapus data penduduk ${p.nama}`);
        }
    }
    const b = DB.bantuan.find(x => x.id === id);
    if (aksi === 'hapus-bantuan' && b && await tanya(`Hapus data bantuan ${b.nama}?`)) {
        DB.bantuan = DB.bantuan.filter(x => x.id !== id);
        simpan(`Menghapus data bantuan ${b.nama}`);
    }
    if (aksi === 'salurkan' && b) {
        b.status = 'Disalurkan'; b.tglSalur = hariIni();
        simpan(`Menyalurkan ${b.program} kepada ${b.nama}`);
    }
});

// --- Konten website ---
const KOLOM_INFO = [['namaKades', 'Nama Kepala Desa'], ['periodeKades', 'Periode jabatan'], ['visi', 'Visi desa', 'area'], ['pengumuman', 'Pengumuman berjalan', 'area'], ['telepon', 'Telepon'], ['email', 'Email'], ['jam', 'Jam pelayanan']];
function isiFormInfo() {
    $('form-info-isi').innerHTML = KOLOM_INFO.map(([k, l, t]) => `<div class="${t === 'area' ? 'col-12' : 'col-md-6'}"><label class="form-label fw-semibold small mb-1" for="info-${k}">${l}</label>` +
        (t === 'area' ? `<textarea id="info-${k}" class="form-control form-control-sm" rows="3">${esc(DB.info[k])}</textarea>` : `<input id="info-${k}" type="${t || 'text'}" class="form-control form-control-sm" value="${esc(DB.info[k])}">`) + '</div>').join('');
}
function handleSimpanInfo(e) {
    e.preventDefault();
    KOLOM_INFO.forEach(([k]) => DB.info[k] = $('info-' + k).value.trim());
    simpan('Memperbarui konten website');
    showToast('Konten website diperbarui.');
}

// --- Reset ---
async function kosongkanData() {
    if (!await tanya('Hapus SEMUA data penduduk, mutasi, dan bantuan' + (URL_SHEETS ? ' (termasuk isi Google Sheets)' : '') + '? Cadangkan ke Excel dulu jika masih diperlukan.')) return;
    DB.penduduk = []; DB.mutasi = []; DB.bantuan = []; DB.contoh = false;
    GS.izinKosong = true;
    simpan('Mengosongkan seluruh data');
}
async function muatContoh() {
    if (URL_SHEETS) return showToast('Data contoh dinonaktifkan karena website terhubung ke Google Sheets.');
    if (!await tanya('Ganti semua data saat ini dengan data contoh?')) return;
    { const ak = DB.akun; DB = normalisasi(dataContoh()); DB.akun = ak; }
    simpan('Memuat ulang data contoh', 'semua'); isiFormInfo();
}

