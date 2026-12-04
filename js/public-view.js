/* ============================================================
   পাবলিক ভিউ লিংক সিস্টেম
   ============================================================ */
const PV_MODULES = [
  { id:'dashboard', label:'ড্যাশবোর্ড সামারি', icon:'fas fa-home' },
  { id:'studentManagement', label:'ছাত্র তালিকা', icon:'fas fa-user-graduate' },
  { id:'teacherManagement', label:'শিক্ষক তালিকা', icon:'fas fa-chalkboard-teacher' },
  { id:'classManagement', label:'ক্লাস তালিকা', icon:'fas fa-school' },
  { id:'attendanceManagement', label:'ছাত্র উপস্থিতি', icon:'fas fa-calendar-check' },
  { id:'feeManagement', label:'বেতন তথ্য', icon:'fas fa-money-bill' },
  { id:'feeSummarySection', label:'বেতন সামারি', icon:'fas fa-chart-pie' },
  { id:'otherFeeManagement', label:'অন্যান্য ফি', icon:'fas fa-hand-holding-usd' },
  { id:'incomeExpenseSection', label:'আয়-ব্যয় হিসাব', icon:'fas fa-wallet' },
  { id:'resultManagement', label:'রেজাল্ট', icon:'fas fa-chart-bar' },
  { id:'noticeManagement', label:'নোটিশ', icon:'fas fa-bullhorn' },
  { id:'diaryManagement', label:'ক্লাস ডায়েরি', icon:'fas fa-book-reader' },
  { id:'reportsManagement', label:'রিপোর্ট', icon:'fas fa-file-pdf' },
  { id:'adminTeacherAttendance', label:'শিক্ষক হাজিরা', icon:'fas fa-clock' },
  { id:'orphanPoorSection', label:'এতিম/গরীব তালিকা', icon:'fas fa-hands-helping' },
  { id:'hifzManagement', label:'হিফজ বিভাগ', icon:'fas fa-quran' },
  { id:'syllabusManagement', label:'সিলেবাস', icon:'fas fa-graduation-cap' },
  { id:'questionBank', label:'প্রশ্ন ব্যাংক', icon:'fas fa-scroll' },
  { id:'admissionManagement', label:'ভর্তি সামারি', icon:'fas fa-user-plus' },
  { id:'madrasaInfoSettings', label:'মাদ্রাসার তথ্য', icon:'fas fa-mosque' }
];

let _pvLinksCache = [];

function openCreatePublicViewModal() {
  document.getElementById('pvLinkTitle').value = '';
  const box = document.getElementById('pvModuleCheckboxes');
  box.innerHTML = PV_MODULES.map(m =>
    '<label style="display:flex;align-items:center;gap:8px;padding:8px 10px;background:#f8f9fa;border-radius:8px;border:1px solid #eee;cursor:pointer;">' +
    '<input type="checkbox" class="pv-mod-chk" value="' + m.id + '">' +
    '<i class="' + m.icon + '" style="width:18px;color:#16a085;"></i>' +
    '<span style="font-size:13px;font-weight:600;">' + m.label + '</span></label>'
  ).join('');
  showModal('createPublicViewModal');
}

async function savePublicViewLink() {
  const title = document.getElementById('pvLinkTitle').value.trim();
  if (!title) return alert('লিংকের নাম দিন');
  const modules = Array.from(document.querySelectorAll('.pv-mod-chk:checked')).map(c => c.value);
  if (!modules.length) return alert('কমপক্ষে একটি অপশন সিলেক্ট করুন');
  if (!currentMadrasaId) return alert('মাদ্রাসা পাওয়া যায়নি');
  try {
    await db.collection('public_view_links').add({
      madrasaId: currentMadrasaId,
      title: title,
      modules: modules,
      isActive: true,
      createdAt: new Date(),
      createdBy: (currentUserData && currentUserData.id) || 'admin'
    });
    hideModal('createPublicViewModal');
    loadPublicViewLinks();
    alert('লিংক তৈরি হয়েছে!');
  } catch(e) { alert('সমস্যা: ' + e.message); }
}

async function loadPublicViewLinks() {
  const el = document.getElementById('publicViewLinksList');
  if (!el) return;
  if (!currentMadrasaId) {
    el.innerHTML = '<p style="text-align:center;color:#c0392b;padding:20px;">মাদ্রাসা আইডি নেই। লগআউট করে আবার লগইন করুন।</p>';
    return;
  }
  el.innerHTML = '<p style="text-align:center;color:#aaa;padding:20px;">লোড হচ্ছে...</p>';
  try {
    const snap = await db.collection('public_view_links').where('madrasaId','==',currentMadrasaId).get();
    _pvLinksCache = snap.docs.map(function(d){ return Object.assign({id:d.id}, d.data()); });
    _pvLinksCache.sort(function(a,b){ return ((b.createdAt&&b.createdAt.seconds)||0) - ((a.createdAt&&a.createdAt.seconds)||0); });
    if (!_pvLinksCache.length) {
      el.innerHTML = '<p style="text-align:center;color:#aaa;padding:25px;">কোনো লিংক নেই।</p>';
      return;
    }
    el.innerHTML = _pvLinksCache.map(function(l) {
      const mods = (l.modules||[]).map(function(id){
        const m = PV_MODULES.find(function(x){ return x.id === id; });
        return m ? m.label : id;
      }).join(', ');
      return '<div style="border:1px solid #e0e0e0;border-radius:10px;padding:14px;margin-bottom:12px;background:#fff;">' +
        '<div style="font-weight:700;font-size:15px;">' + (l.title||'লিংক') + '</div>' +
        '<div style="font-size:12px;color:#666;margin-top:4px;">' + (mods || '—') + '</div>' +
        '<div style="font-size:12px;margin-top:4px;color:' + (l.isActive?'#27ae60':'#e74c3c') + ';">' + (l.isActive?'● সক্রিয়':'● নিষ্ক্রিয়') + '</div>' +
        '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:10px;">' +
        '<button class="btn btn-info btn-sm" onclick="copyPvLink(\'' + l.id + '\')"><i class="fas fa-copy"></i> লিংক</button>' +
        '<button class="btn btn-secondary btn-sm" onclick="togglePvLink(\'' + l.id + '\', ' + (!l.isActive) + ')">' + (l.isActive?'বন্ধ':'চালু') + '</button>' +
        '<button class="btn btn-danger btn-sm" onclick="deletePvLink(\'' + l.id + '\')"><i class="fas fa-trash"></i></button>' +
        '</div></div>';
    }).join('');
  } catch(e) {
    console.error(e);
    el.innerHTML = '<p style="color:red;text-align:center;">লোড সমস্যা: ' + e.message + '<br>Firestore Rules এ public_view_links allow read/write দিন।</p>';
  }
}

window.loadPublicViewLinks = loadPublicViewLinks;

function copyPvLink(id) {
  const link = location.origin + location.pathname + '?pview=' + id;
  if (navigator.clipboard) navigator.clipboard.writeText(link).then(function(){ alert('লিংক কপি হয়েছে:\n' + link); }).catch(function(){ prompt('লিংক কপি করুন:', link); });
  else prompt('লিংক কপি করুন:', link);
}
async function togglePvLink(id, active) {
  await db.collection('public_view_links').doc(id).update({ isActive: active });
  loadPublicViewLinks();
}
async function deletePvLink(id) {
  if (!confirm('লিংক মুছবেন?')) return;
  await db.collection('public_view_links').doc(id).delete();
  loadPublicViewLinks();
}

async function initPublicViewPage(linkId) {
  window._isPublicViewMode = true;
  ['loginPage','userApp','teacherApp','adminApp','loader','publicAdmissionPage'].forEach(function(id){
    var el = document.getElementById(id); if (el) el.classList.add('hidden');
  });
  var page = document.getElementById('publicViewPage');
  if (!page) return;
  page.classList.remove('hidden');
  page.style.display = 'block';
  try {
    var docRef = await db.collection('public_view_links').doc(linkId).get();
    if (!docRef.exists) { page.innerHTML = '<div style="text-align:center;padding:60px;"><h2>লিংক অবৈধ।</h2></div>'; return; }
    var link = docRef.data();
    if (!link.isActive) { page.innerHTML = '<div style="text-align:center;padding:60px;"><h2>লিংক বন্ধ আছে।</h2></div>'; return; }
    window._pvLinkData = Object.assign({ id: linkId }, link);
    try { currentMadrasaId = link.madrasaId; } catch(e) {}
    try { if (typeof loadAllDataFromFirestore === 'function') await loadAllDataFromFirestore({ showLoader: false }); } catch(e) {}
    try {
      var st = await db.collection('students').where('madrasaId','==',link.madrasaId).get();
      students = st.docs.map(function(d){ return Object.assign({id:d.id}, d.data()); });
      allStudents = students.slice();
    } catch(e) {}
    try {
      var tc = await db.collection('teachers').where('madrasaId','==',link.madrasaId).get();
      teachers = tc.docs.map(function(d){ return Object.assign({id:d.id}, d.data()); });
      allTeachers = teachers.slice();
    } catch(e) {}
    var mName = 'মাদ্রাসা';
    try {
      var adminSnap = await db.collection('users').where('madrasaId','==',link.madrasaId).where('role','==','admin').limit(1).get();
      if (!adminSnap.empty) mName = adminSnap.docs[0].data().madrasaName || mName;
    } catch(e) {}
    document.getElementById('pvPageMadrasa').textContent = mName;
    document.getElementById('pvPageTitle').textContent = link.title || 'পাবলিক ভিউ';
    var modules = link.modules || [];
    var nav = document.getElementById('pvPageNav');
    nav.innerHTML = modules.map(function(id, i) {
      var m = PV_MODULES.find(function(x){ return x.id === id; });
      return '<button class="btn btn-sm pv-nav-btn" data-mod="' + id + '" onclick="pvShowModule(\'' + id + '\')" style="background:' + (i===0?'#16a085':'#fff') + ';color:' + (i===0?'#fff':'#333') + ';border:1px solid #16a085;font-size:12px;"><i class="' + (m?m.icon:'fas fa-folder') + '"></i> ' + (m?m.label:id) + '</button>';
    }).join('');
    if (modules.length) pvShowModule(modules[0]);
    else document.getElementById('pvPageContent').innerHTML = '<p style="text-align:center;color:#888;">কোনো অপশন নেই।</p>';
  } catch(e) {
    console.error(e);
    page.innerHTML = '<div style="text-align:center;padding:60px;"><h2>লোড সমস্যা</h2><p>' + e.message + '</p></div>';
  }
}

async function pvShowModule(modId) {
  document.querySelectorAll('.pv-nav-btn').forEach(function(b){
    var on = b.dataset.mod === modId;
    b.style.background = on ? '#16a085' : '#fff';
    b.style.color = on ? '#fff' : '#333';
  });
  var box = document.getElementById('pvPageContent');
  var host = document.getElementById('pvHost');
  if (!box || !host) return;

  if (window._pvHostedEl && window._pvHostedParent) {
    try {
      window._pvHostedEl.classList.remove('active');
      window._pvHostedParent.appendChild(window._pvHostedEl);
    } catch(e) {}
    window._pvHostedEl = null;
    window._pvHostedParent = null;
  }

  var mid = window._pvLinkData && window._pvLinkData.madrasaId;
  if (!mid) return;
  document.body.classList.add('public-view-readonly');

  var realEl = document.getElementById(modId);
  if (realEl && realEl.classList.contains('tab-content')) {
    box.style.display = 'none';
    host.style.display = 'block';
    window._pvHostedParent = realEl.parentElement;
    window._pvHostedEl = realEl;
    host.innerHTML = '';
    host.appendChild(realEl);
    realEl.classList.add('active');
    realEl.style.display = 'block';
    try {
      if (modId === 'incomeExpenseSection') {
        var fab = document.getElementById('ieFabContainer');
        if (fab) fab.style.display = 'none';
        if (typeof ieInitLazy === 'function') ieInitLazy();
      } else if (modId === 'feeSummarySection' && typeof initFeeSummary === 'function') initFeeSummary();
      else if (modId === 'orphanPoorSection' && typeof renderOrphanPoorList === 'function') renderOrphanPoorList();
      else if (modId === 'studentManagement' && typeof renderStudents === 'function') renderStudents();
      else if (modId === 'teacherManagement' && typeof renderTeachers === 'function') renderTeachers();
      else if (modId === 'classManagement' && typeof renderClassList === 'function') renderClassList();
      else if (modId === 'noticeManagement' && typeof loadNotices === 'function') loadNotices();
      else if (modId === 'admissionManagement' && typeof loadAdmissionManagement === 'function') loadAdmissionManagement();
      else if (modId === 'syllabusManagement' && typeof sylInitAndRender === 'function') sylInitAndRender('admin');
    } catch(err) { console.warn(err); }
    setTimeout(function(){
      host.querySelectorAll('button').forEach(function(btn){
        var t = ((btn.textContent||'') + (btn.getAttribute('onclick')||'')).toLowerCase();
        if (/মুছ|ডিলিট|delete|এডিট|edit|যোগ|add|নতুন|create|সংরক্ষণ|save/.test(t) && !/প্রিন্ট|print|ফিল্টার|দেখ|view|রিফ্রেশ|কপি|copy/.test(t)) {
          btn.style.display = 'none';
        }
      });
      var fab2 = document.getElementById('ieFabContainer');
      if (fab2) fab2.style.display = 'none';
    }, 800);
    return;
  }

  // fallback summary
  host.style.display = 'none';
  box.style.display = 'block';
  box.innerHTML = '<p style="text-align:center;color:#888;padding:20px;">লোড হচ্ছে...</p>';
  try {
    if (modId === 'dashboard') {
      var stSnap = await db.collection('students').where('madrasaId','==',mid).get();
      var clSnap = await db.collection('classes').where('madrasaId','==',mid).get();
      var tSnap = await db.collection('teachers').where('madrasaId','==',mid).get();
      box.innerHTML = '<div class="card"><div class="card-title">সামারি</div><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:10px;">' +
        '<div style="background:#e8f8f5;padding:14px;border-radius:10px;text-align:center;"><div style="font-size:22px;font-weight:700;">' + toBengaliNumber(stSnap.size) + '</div><div style="font-size:12px;">ছাত্র</div></div>' +
        '<div style="background:#eef;padding:14px;border-radius:10px;text-align:center;"><div style="font-size:22px;font-weight:700;">' + toBengaliNumber(tSnap.size) + '</div><div style="font-size:12px;">শিক্ষক</div></div>' +
        '<div style="background:#fef5e7;padding:14px;border-radius:10px;text-align:center;"><div style="font-size:22px;font-weight:700;">' + toBengaliNumber(clSnap.size) + '</div><div style="font-size:12px;">ক্লাস</div></div></div></div>';
    } else {
      box.innerHTML = '<div class="card"><p style="color:#666;">এই মডিউলের ভিউ লোড হয়নি: ' + modId + '</p></div>';
    }
  } catch(e) {
    box.innerHTML = '<p style="color:red;text-align:center;">লোড সমস্যা: ' + e.message + '</p>';
  }
}

(function checkPublicView() {
  var params = new URLSearchParams(location.search);
  var pview = params.get('pview');
  if (!pview) return;
  window._isPublicViewMode = true;
  window._publicViewLinkId = pview;
  try {
    ['loader','loginPage','userApp','teacherApp','adminApp'].forEach(function(id){
      var el = document.getElementById(id); if (el) el.classList.add('hidden');
    });
  } catch(e) {}
  var tryInit = function() {
    if (typeof db !== 'undefined' && typeof firebase !== 'undefined') initPublicViewPage(pview);
    else setTimeout(tryInit, 200);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tryInit);
  else tryInit();
})();


