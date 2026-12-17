/**
 * Sistem Cuti Pampasan · Unit Pengambilan Pelajar
 * Pelayan (API) untuk halaman GitHub Pages. Data disimpan dalam Google Sheet ini.
 *
 * Cara pasang: lihat PANDUAN.md dalam repo. Ringkasnya:
 *  1. Buka Google Sheet baharu > Sambungan > Apps Script, tampal fail ini.
 *  2. Muat semula Sheet, menu "Cuti Pampasan" > "1. Sediakan sistem".
 *  3. Menu "Cuti Pampasan" > "2. Tetapkan kata laluan admin".
 *  4. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone).
 *
 * Tiada kata laluan disimpan dalam kod ini. Kata laluan disimpan sebagai hash bergaram
 * dalam Sheet "Staf" dan Script Properties.
 */

const ZON = 'Asia/Kuala_Lumpur';
const STAF_AWAL = [[1,'Puan Fadzilla'],[2,'Encik Mohamad Kasyfi'],[3,'Selihan'],[4,'Norazlina'],[6,'Rohaizam'],[7,'Azwan'],[8,'Hanisah'],[9,'Muhamed Azahari'],[10,'Mohd Syahmi'],[11,'Siti Salwa'],[12,'Siti Nor Liana'],[13,'Zuhairi'],[14,'Inengwati'],[15,'Mohd Sabri'],[16,'Nurina Izzati'],[17,'Muhammad Azrul Amri']];
const H_REKOD = ['id','bil','nama','jenis','tarikh','mula','tamat','minit','catatan','tarikhMohon','slot','ruj','status','tarikhKeputusan','dariStaf','profil','dicipta'];
const H_STAF = ['bil','nama','kataLaluan','jawatan','alamatTetap','noTelefon','alamatSemasaCuti','kemaskini'];
const H_TETAPAN = ['kunci','nilai'];
const SESI_JAM = 12;
const MAX_GAGAL = 5;

/* ===================== Menu dalam Google Sheet ===================== */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Cuti Pampasan')
    .addItem('1. Sediakan sistem', 'setup')
    .addItem('2. Tetapkan kata laluan admin', 'menuKataLaluanAdmin')
    .addItem('3. Tetapkan kata laluan staf', 'menuKataLaluanStaf')
    .addToUi();
}

function setup() {
  const s = ss_();
  const rk = sheet_('Rekod', H_REKOD);
  rk.getRange(1, 1, rk.getMaxRows(), H_REKOD.length).setNumberFormat('@');
  const st = sheet_('Staf', H_STAF);
  st.getRange(1, 1, st.getMaxRows(), H_STAF.length).setNumberFormat('@');
  if (st.getLastRow() < 2) {
    st.getRange(2, 1, STAF_AWAL.length, H_STAF.length).setValues(STAF_AWAL.map(([b, n]) => [String(b), n, '', '', '', '', '', '']));
  }
  const tp = sheet_('Tetapan', H_TETAPAN);
  tp.getRange(1, 1, tp.getMaxRows(), 2).setNumberFormat('@');
  if (getSet_('kadar') == null) putSet_('kadar', '9');
  if (getSet_('bulan') == null) putSet_('bulan', '6');
  const p = PropertiesService.getScriptProperties();
  if (!p.getProperty('RAHSIA')) p.setProperty('RAHSIA', Utilities.getUuid() + Utilities.getUuid());
  if (!p.getProperty('GARAM')) p.setProperty('GARAM', Utilities.getUuid());
  try { SpreadsheetApp.getUi().alert('Sistem telah disediakan. Seterusnya, tetapkan kata laluan admin melalui menu Cuti Pampasan.'); } catch (e) {}
  return s.getName();
}

function menuKataLaluanAdmin() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Kata laluan admin', 'Masukkan kata laluan admin baharu (sekurang-kurangnya 8 aksara):', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const pw = r.getResponseText();
  if (pw.length < 8) return ui.alert('Kata laluan terlalu pendek. Sekurang-kurangnya 8 aksara.');
  setAdminPw_(pw);
  ui.alert('Kata laluan admin telah ditetapkan.');
}

function menuKataLaluanStaf() {
  const ui = SpreadsheetApp.getUi();
  const a = ui.prompt('Kata laluan staf', 'Masukkan nombor Bil staf (contoh: 13):', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  const bil = Number(a.getResponseText());
  if (!namaStaf_(bil)) return ui.alert('Bil ' + a.getResponseText() + ' tiada dalam Sheet Staf.');
  const b = ui.prompt('Kata laluan staf', 'Kata laluan baharu untuk ' + namaStaf_(bil) + ' (sekurang-kurangnya 4 aksara):', ui.ButtonSet.OK_CANCEL);
  if (b.getSelectedButton() !== ui.Button.OK) return;
  if (b.getResponseText().length < 4) return ui.alert('Kata laluan terlalu pendek.');
  setStafPw_(bil, b.getResponseText());
  ui.alert('Kata laluan ditetapkan untuk ' + namaStaf_(bil) + '.');
}

/* ===================== API ===================== */
function doGet() {
  return json_({ ok: true, mesej: 'API Cuti Pampasan aktif.' });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (x) { return json_({ ok: false, error: 'Permintaan tidak sah.' }); }
  try {
    const out = handle_(req);
    return json_(Object.assign({ ok: true }, out));
  } catch (x) {
    return json_({ ok: false, error: x.mesej || String(x.message || x), code: x.kod || '' });
  }
}

function handle_(q) {
  const a = q.action;
  if (a === 'senarai') return { staf: senaraiStaf_() };
  if (a === 'login') return login_(q);
  const u = sahToken_(q.token);
  if (a === 'data') return { data: data_(u) };

  if (u.r === 'admin') {
    if (a === 'simpan') return kunci_(() => { simpanRekod_(bersih_(q.rekod)); return { data: data_(u) }; });
    if (a === 'padam') return kunci_(() => { padamRekod_(String(q.id)); return { data: data_(u) }; });
    if (a === 'tetapan') return kunci_(() => {
      const k = Number(q.kadar), b = Math.round(Number(q.bulan));
      if (k >= 1 && k <= 24) putSet_('kadar', String(k));
      if (b >= 1 && b <= 24) putSet_('bulan', String(b));
      return { data: data_(u) };
    });
    if (a === 'setPin') return kunci_(() => {
      const bil = Number(q.bil);
      if (!namaStaf_(bil)) throw ralat_('Staf tidak dijumpai.');
      if (String(q.pw || '').length < 4) throw ralat_('Kata laluan sekurang-kurangnya 4 aksara.');
      setStafPw_(bil, String(q.pw));
      return { data: data_(u) };
    });
  }

  if (u.r === 'staf') {
    if (a === 'mohon') return kunci_(() => { const id = mohon_(u.b, q); return { id: id, data: data_(u) }; });
    if (a === 'claim') return kunci_(() => { const ids = claim_(u.b, q); return { ids: ids, data: data_(u) }; });
    if (a === 'batal') return kunci_(() => { batal_(u.b, String(q.id)); return { data: data_(u) }; });
    if (a === 'profil') return kunci_(() => { profil_(u.b, q.prof || {}); return { data: data_(u) }; });
    if (a === 'tukarPin') return kunci_(() => {
      if (!semakPw_(u.b, String(q.lama || ''))) throw ralat_('Kata laluan semasa salah.');
      if (String(q.baru || '').length < 4) throw ralat_('Kata laluan baharu sekurang-kurangnya 4 aksara.');
      setStafPw_(u.b, String(q.baru));
      return {};
    });
  }
  throw ralat_('Tindakan tidak dibenarkan.');
}

/* ===================== Log masuk & sesi ===================== */
function login_(q) {
  const pw = String(q.pw || '');
  const siapa = q.admin ? 'admin' : 'b' + Number(q.bil);
  const cache = CacheService.getScriptCache();
  const kGagal = 'gagal:' + siapa;
  const gagal = Number(cache.get(kGagal) || 0);
  if (gagal >= MAX_GAGAL) throw ralat_('Terlalu banyak cubaan salah. Cuba lagi selepas 10 minit.');
  let ok = false, u;
  if (q.admin) {
    const h = PropertiesService.getScriptProperties().getProperty('ADMIN_HASH');
    if (!h) throw ralat_('Kata laluan admin belum ditetapkan dalam Google Sheet.');
    ok = h === hash_('admin', pw);
    u = { r: 'admin', b: 0 };
  } else {
    const bil = Number(q.bil);
    if (!namaStaf_(bil)) throw ralat_('Pilih nama anda.');
    const row = cariStaf_(bil);
    if (!row.data.kataLaluan) throw ralat_('Kata laluan untuk nama ini belum ditetapkan oleh Kerani Cuti.');
    ok = semakPw_(bil, pw);
    u = { r: 'staf', b: bil };
  }
  if (!ok) {
    cache.put(kGagal, String(gagal + 1), 600);
    throw ralat_(q.admin ? 'Kata laluan admin salah.' : 'Nama atau kata laluan salah.');
  }
  cache.remove(kGagal);
  u.e = Date.now() + SESI_JAM * 3600e3;
  return { token: buatToken_(u), role: u.r, bil: u.b, data: data_(u) };
}

function buatToken_(u) {
  const body = Utilities.base64EncodeWebSafe(JSON.stringify(u));
  return body + '.' + tandatangan_(body);
}

function sahToken_(t) {
  const p = String(t || '').split('.');
  if (p.length !== 2 || tandatangan_(p[0]) !== p[1]) throw ralat_('Sesi tidak sah. Sila log masuk semula.', 'sesi');
  const u = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(p[0])).getDataAsString());
  if (!(u.e > Date.now())) throw ralat_('Sesi tamat. Sila log masuk semula.', 'sesi');
  if (u.r === 'staf' && !cariStaf_(u.b).data.kataLaluan) throw ralat_('Akses telah ditarik balik.', 'sesi');
  return u;
}

function tandatangan_(s) {
  const k = PropertiesService.getScriptProperties().getProperty('RAHSIA');
  if (!k) throw ralat_('Sistem belum disediakan. Jalankan menu Cuti Pampasan > Sediakan sistem.');
  return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, k));
}

function hash_(siapa, pw) {
  const g = PropertiesService.getScriptProperties().getProperty('GARAM') || '';
  const b = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, g + ':' + siapa + ':' + pw, Utilities.Charset.UTF_8);
  return b.map(x => ((x + 256) % 256).toString(16).padStart(2, '0')).join('');
}
function setAdminPw_(pw) { PropertiesService.getScriptProperties().setProperty('ADMIN_HASH', hash_('admin', pw)); }
function setStafPw_(bil, pw) { const r = cariStaf_(bil); tulisStaf_(r.row, { kataLaluan: hash_('b' + bil, pw), kemaskini: sekarang_() }); }
function semakPw_(bil, pw) { return cariStaf_(bil).data.kataLaluan === hash_('b' + bil, pw); }

/* ===================== Data ===================== */
function data_(u) {
  const rekod = bacaRekod_().filter(r => u.r === 'admin' || r.bil === u.b);
  const profil = {}, pin = [];
  bacaStaf_().forEach(s => {
    if (u.r === 'admin' || s.bil === u.b) profil[s.bil] = { jawatan: s.jawatan, alamat: s.alamatTetap, tel: s.noTelefon, cuti: s.alamatSemasaCuti, t: s.kemaskini };
    if (u.r === 'admin' && s.kataLaluan) pin.push(s.bil);
  });
  return { staf: senaraiStaf_(), rekod: rekod, profil: profil, pin: pin, set: SET_(), hariIni: HARI_INI_() };
}

function mohon_(bil, q) {
  const slot = (Array.isArray(q.slot) ? q.slot : []).slice(0, 6).map(s => {
    const tarikh = String(s.tarikh || '');
    if (!valid_(tarikh)) throw ralat_('Tarikh cuti tidak sah.');
    const penuh = !s.mula;
    const a = hm_(s.mula), b = hm_(s.tamat);
    if (!penuh && (a == null || b == null || b <= a)) throw ralat_('Masa tamat mesti selepas masa mula.');
    return { tarikh: tarikh, mula: penuh ? '' : s.mula, tamat: penuh ? '' : s.tamat, minit: penuh ? SET_().kadar * 60 : b - a };
  });
  if (!slot.length) throw ralat_('Masukkan sekurang-kurangnya satu tarikh cuti.');
  const semua = bacaRekod_();
  const clash = slot.find(s => semua.some(r => r.bil === bil && r.jenis === 'guna' && stOf_(r) !== 'Tidak diluluskan' && slotsOf_(r).some(x => x.tarikh === s.tarikh && (!x.mula || !s.mula || (hm_(s.mula) < hm_(x.tamat) && hm_(x.mula) < hm_(s.tamat))))));
  if (clash) throw ralat_('Anda sudah memohon cuti pada ' + clash.tarikh.split('-').reverse().join('/') + ' yang bertindih masa.');
  const st = cariStaf_(bil).data;
  const r = {
    id: Utilities.getUuid().slice(0, 12), bil: bil, jenis: 'guna', tarikhMohon: HARI_INI_(), slot: slot,
    ruj: String(q.ruj || '').slice(0, 60), status: 'Menunggu', tarikhKeputusan: '', dariStaf: 'web',
    prof: { jawatan: st.jawatan, alamat: st.alamatTetap, tel: st.noTelefon, cuti: st.alamatSemasaCuti }, dicipta: sekarang_()
  };
  const c = compute_(bil, semua.concat([r]));
  if (c.fail.some(x => x.id === r.id)) throw ralat_('Baki tidak mencukupi. Baki semasa ' + jm_(compute_(bil, semua).aktif) + '.');
  simpanRekod_(r);
  return r.id;
}

/* Claim kerja lebih masa oleh staf: direkod dengan status Menunggu, tidak dikira dalam baki sehingga diluluskan admin */
function claim_(bil, q) {
  const rows = (Array.isArray(q.rows) ? q.rows : []).slice(0, 15);
  if (!rows.length) throw ralat_('Isi sekurang-kurangnya satu baris.');
  const semua = bacaRekod_(), today = HARI_INI_(), baru = [];
  rows.forEach((x, i) => {
    const tarikh = String(x.tarikh || ''), akt = String(x.akt || '').trim().slice(0, 200);
    const a = hm_(x.dari), b = hm_(x.hingga);
    if (!valid_(tarikh)) throw ralat_('Baris ' + (i + 1) + ': tarikh tidak sah.');
    if (tarikh > today) throw ralat_('Baris ' + (i + 1) + ': tarikh tidak boleh pada masa hadapan.');
    if (!akt) throw ralat_('Baris ' + (i + 1) + ': masukkan aktiviti.');
    if (a == null || b == null) throw ralat_('Baris ' + (i + 1) + ': masukkan masa dari dan hingga.');
    let d = b - a; if (d <= 0) d += 1440;
    const lain = semua.concat(baru).filter(r => r.bil === bil && r.jenis === 'jam' && r.tarikh === tarikh && stOf_(r) !== 'Tidak diluluskan' && r.mula);
    if (lain.some(r => { const p = hm_(r.mula), e = p + otMin_(r); return a < e && p < a + d; })) throw ralat_('Baris ' + (i + 1) + ': bertindih dengan kerja lebih masa yang sudah direkod.');
    baru.push({ id: Utilities.getUuid().slice(0, 12), bil: bil, jenis: 'jam', tarikh: tarikh, mula: x.dari, tamat: x.hingga, minit: d, cat: akt, status: 'Menunggu', tarikhKeputusan: '', dariStaf: 'web', dicipta: sekarang_() });
  });
  baru.forEach(simpanRekod_);
  return baru.map(r => r.id);
}

function batal_(bil, id) {
  const r = bacaRekod_().find(x => x.id === id);
  if (!r || r.bil !== bil) throw ralat_('Permohonan tidak dijumpai.');
  if (stOf_(r) !== 'Menunggu' || !r.dariStaf) throw ralat_('Hanya permohonan atau claim yang masih menunggu keputusan boleh dibatalkan.');
  padamRekod_(id);
}

function profil_(bil, p) {
  const t = v => String(v == null ? '' : v).slice(0, 300);
  tulisStaf_(cariStaf_(bil).row, { jawatan: t(p.jawatan).slice(0, 80), alamatTetap: t(p.alamat), noTelefon: t(p.tel).slice(0, 30), alamatSemasaCuti: t(p.cuti), kemaskini: sekarang_() });
}

/* Rekod daripada admin: hanya medan yang dikenali disimpan */
function bersih_(r) {
  if (!r || !r.id) throw ralat_('Rekod tidak sah.');
  const bil = Number(r.bil);
  if (!namaStaf_(bil)) throw ralat_('Staf tidak dijumpai.');
  const o = { id: String(r.id).slice(0, 40), bil: bil, jenis: r.jenis === 'jam' ? 'jam' : 'guna', dicipta: String(r.dicipta || sekarang_()) };
  if (o.jenis === 'jam') {
    if (!valid_(r.tarikh)) throw ralat_('Tarikh tidak sah.');
    Object.assign(o, { tarikh: r.tarikh, mula: r.mula || '', tamat: r.tamat || '', minit: Math.round(Number(r.minit) || 0), cat: String(r.cat || '').slice(0, 200),
      status: ['Menunggu', 'Diluluskan', 'Tidak diluluskan'].indexOf(r.status) >= 0 ? r.status : '', tarikhKeputusan: r.tarikhKeputusan || '', dariStaf: r.dariStaf || '' });
  } else {
    Object.assign(o, {
      tarikhMohon: valid_(r.tarikhMohon) ? r.tarikhMohon : HARI_INI_(),
      slot: (r.slot || []).map(s => ({ tarikh: String(s.tarikh), mula: s.mula || '', tamat: s.tamat || '', minit: Math.round(Number(s.minit) || 0) })),
      ruj: String(r.ruj || '').slice(0, 60), status: ['Menunggu', 'Diluluskan', 'Tidak diluluskan'].indexOf(r.status) >= 0 ? r.status : 'Menunggu',
      tarikhKeputusan: r.tarikhKeputusan || '', dariStaf: r.dariStaf || '', prof: r.prof || null
    });
  }
  return o;
}

/* ===================== Sheet: baca & tulis ===================== */
function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(nama, head) {
  let sh = ss_().getSheetByName(nama);
  if (!sh) sh = ss_().insertSheet(nama);
  if (sh.getLastRow() < 1) { sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold'); sh.setFrozenRows(1); }
  return sh;
}
function teks_(v, kol) {
  if (v instanceof Date) return Utilities.formatDate(v, ZON, kol === 'mula' || kol === 'tamat' ? 'HH:mm' : 'yyyy-MM-dd');
  return v == null ? '' : String(v);
}
function baris_(nama) {
  const sh = ss_().getSheetByName(nama);
  if (!sh) throw ralat_('Sistem belum disediakan. Jalankan menu Cuti Pampasan > Sediakan sistem.');
  const v = sh.getDataRange().getValues();
  const h = v[0].map(String);
  return { sh: sh, h: h, rows: v.slice(1).map((r, i) => { const o = {}; h.forEach((k, j) => o[k] = teks_(r[j], k)); o._row = i + 2; return o; }) };
}

function bacaRekod_() {
  return baris_('Rekod').rows.filter(o => o.id).map(o => {
    const r = { id: o.id, bil: Number(o.bil), jenis: o.jenis, dicipta: o.dicipta };
    if (o.jenis === 'jam') Object.assign(r, { tarikh: o.tarikh, mula: o.mula, tamat: o.tamat, minit: Number(o.minit) || 0, cat: o.catatan, status: o.status || '', tarikhKeputusan: o.tarikhKeputusan, dariStaf: o.dariStaf });
    else {
      let slot = [], prof = null;
      try { slot = JSON.parse(o.slot || '[]'); } catch (e) {}
      try { prof = o.profil ? JSON.parse(o.profil) : null; } catch (e) {}
      Object.assign(r, { tarikhMohon: o.tarikhMohon, slot: slot, ruj: o.ruj, status: o.status || 'Menunggu', tarikhKeputusan: o.tarikhKeputusan, dariStaf: o.dariStaf, prof: prof });
    }
    return r;
  });
}

function keBaris_(r) {
  const guna = r.jenis === 'guna';
  const o = {
    id: r.id, bil: String(r.bil), nama: namaStaf_(r.bil), jenis: r.jenis,
    tarikh: guna ? (r.slot || []).map(s => s.tarikh).join(', ') : r.tarikh,
    mula: guna ? '' : r.mula, tamat: guna ? '' : r.tamat,
    minit: String(guna ? (r.slot || []).reduce((a, s) => a + s.minit, 0) : r.minit),
    catatan: guna ? '' : r.cat, tarikhMohon: guna ? r.tarikhMohon : '', slot: guna ? JSON.stringify(r.slot || []) : '',
    ruj: guna ? r.ruj : '', status: r.status || '', tarikhKeputusan: r.tarikhKeputusan || '',
    dariStaf: r.dariStaf || '', profil: guna && r.prof ? JSON.stringify(r.prof) : '', dicipta: r.dicipta
  };
  return H_REKOD.map(k => o[k] == null ? '' : String(o[k]));
}

function simpanRekod_(r) {
  const t = baris_('Rekod');
  const ada = t.rows.find(o => o.id === r.id);
  const row = ada ? ada._row : t.sh.getLastRow() + 1;
  const rg = t.sh.getRange(row, 1, 1, H_REKOD.length);
  rg.setNumberFormat('@');
  rg.setValues([keBaris_(r)]);
}
function padamRekod_(id) {
  const ada = baris_('Rekod').rows.find(o => o.id === id);
  if (ada) ss_().getSheetByName('Rekod').deleteRow(ada._row);
}

function bacaStaf_() { return baris_('Staf').rows.filter(o => o.bil).map(o => Object.assign(o, { bil: Number(o.bil) })); }
function senaraiStaf_() { return bacaStaf_().map(s => [s.bil, s.nama]).sort((a, b) => a[0] - b[0]); }
function namaStaf_(bil) { const s = bacaStaf_().find(x => x.bil === Number(bil)); return s ? s.nama : ''; }
function cariStaf_(bil) {
  const s = bacaStaf_().find(x => x.bil === Number(bil));
  if (!s) throw ralat_('Staf tidak dijumpai.');
  return { row: s._row, data: s };
}
function tulisStaf_(row, ubah) {
  const sh = ss_().getSheetByName('Staf');
  const h = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  Object.keys(ubah).forEach(k => {
    const j = h.indexOf(k);
    if (j >= 0) { const c = sh.getRange(row, j + 1); c.setNumberFormat('@'); c.setValue(String(ubah[k])); }
  });
}

function getSet_(k) { const r = baris_('Tetapan').rows.find(o => o.kunci === k); return r ? r.nilai : null; }
function putSet_(k, v) {
  const t = baris_('Tetapan');
  const r = t.rows.find(o => o.kunci === k);
  if (r) t.sh.getRange(r._row, 2).setValue(v); else t.sh.appendRow([k, v]);
}
function SET_() { return { kadar: Number(getSet_('kadar')) || 9, bulan: Number(getSet_('bulan')) || 6 }; }

function kunci_(fn) {
  const l = LockService.getScriptLock();
  l.waitLock(20000);
  try { return fn(); } finally { l.releaseLock(); }
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function ralat_(m, kod) { const e = new Error(m); e.mesej = m; e.kod = kod || ''; return e; }
function sekarang_() { return Utilities.formatDate(new Date(), ZON, "yyyy-MM-dd'T'HH:mm:ss"); }
function HARI_INI_() { return Utilities.formatDate(new Date(), ZON, 'yyyy-MM-dd'); }

/* ===================== Pengiraan baki (sama seperti halaman) ===================== */
function ymd_(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function pd_(s) { const p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
function valid_(s) { return /^\d{4}-\d\d-\d\d$/.test(s || '') && ymd_(pd_(s)) === s; }
function addM_(s, n) { const d = pd_(s), day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return ymd_(d); }
function hm_(t) { if (!/^\d\d:\d\d$/.test(t || '')) return null; const p = t.split(':').map(Number); return p[0] * 60 + p[1]; }
function jm_(min) { min = Math.round(min); const h = Math.floor(Math.abs(min) / 60), m = Math.abs(min) % 60; return (min < 0 ? '-' : '') + (h ? h + ' jam' : '') + (h && m ? ' ' : '') + (m || !h ? m + ' minit' : ''); }
function otMin_(r) { return r.minit != null ? r.minit : Math.round((r.jam || 0) * 60); }
function slotsOf_(r) { return r.slot && r.slot.length ? r.slot : [{ tarikh: r.tarikh, minit: 0 }]; }
function stOf_(r) { return r.status || 'Diluluskan'; }

function compute_(bil, recs) {
  const bulan = SET_().bulan, today = HARI_INI_();
  const lots = recs.filter(r => r.bil === bil && r.jenis === 'jam' && stOf_(r) === 'Diluluskan').map(r => ({ r: r, luput: addM_(r.tarikh, bulan), baki: otMin_(r) }))
    .sort((a, b) => a.r.tarikh.localeCompare(b.r.tarikh) || a.r.id.localeCompare(b.r.id));
  const uses = recs.filter(r => r.bil === bil && r.jenis === 'guna' && stOf_(r) !== 'Tidak diluluskan')
    .sort((a, b) => (a.tarikhMohon || '').localeCompare(b.tarikhMohon || '') || a.id.localeCompare(b.id));
  const fail = [];
  uses.forEach(u => {
    const snap = lots.map(l => l.baki); let bad = false;
    for (const s of slotsOf_(u)) {
      let need = s.minit;
      const ok = lots.filter(l => l.r.tarikh <= s.tarikh && l.luput >= s.tarikh && l.baki > 0).sort((a, b) => a.luput.localeCompare(b.luput));
      if (ok.reduce((a, l) => a + l.baki, 0) < need) { bad = true; break; }
      for (const l of ok) { if (need <= 0) break; const t = Math.min(l.baki, need); l.baki -= t; need -= t; }
    }
    if (bad) { lots.forEach((l, i) => l.baki = snap[i]); fail.push(u); }
  });
  let aktif = 0;
  lots.forEach(l => { if (l.baki > 0 && l.luput >= today) aktif += l.baki; });
  return { fail: fail, aktif: aktif };
}
