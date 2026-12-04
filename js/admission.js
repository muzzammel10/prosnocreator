function switchAdmTab(tab) {
  document.getElementById('admFormsPanel').style.display = tab === 'forms' ? '' : 'none';
  document.getElementById('admAppsPanel').style.display = tab === 'apps' ? '' : 'none';
  document.getElementById('admTabForms').style.background = tab === 'forms' ? 'var(--primary)' : '#f0f0f0';
  document.getElementById('admTabForms').style.color = tab === 'forms' ? 'white' : '#333';
  document.getElementById('admTabApps').style.background = tab === 'apps' ? 'var(--primary)' : '#f0f0f0';
  document.getElementById('admTabApps').style.color = tab === 'apps' ? 'white' : '#333';
  if (tab === 'apps') loadAdmissionApplications();
}

async function loadAdmissionManagement() {
  try {
    if (!currentMadrasaId) {
      const el1 = document.getElementById('admissionFormsList');
      const el2 = document.getElementById('admissionAppsList');
      const msg = '<p style="text-align:center;color:#c0392b;padding:20px;">মাদ্রাসা আইডি পাওয়া যায়নি। লগআউট করে আবার লগইন করুন।</p>';
      if (el1) el1.innerHTML = msg;
      if (el2) el2.innerHTML = msg;
      return;
    }
    await loadAdmissionForms();
    await loadAdmissionApplications();
  } catch(e) {
    console.error('loadAdmissionManagement', e);
    const el1 = document.getElementById('admissionFormsList');
    const el2 = document.getElementById('admissionAppsList');
    const msg = '<p style="text-align:center;color:#c0392b;padding:20px;">লোড সমস্যা: ' + (e && e.message ? e.message : e) + '</p>';
    if (el1) el1.innerHTML = msg;
    if (el2) el2.innerHTML = msg;
  }
}
window.loadAdmissionManagement = loadAdmissionManagement;


async function loadAdmissionForms() {
  const el = document.getElementById('admissionFormsList');
  if (!el) return;
  try {
    const snap = await db.collection('admission_forms')
      .where('madrasaId', '==', currentMadrasaId).get();
    _admFormsCache = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    _admFormsCache.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    window._admFormsTitleMap = window._admFormsTitleMap || {};
    _admFormsCache.forEach(f => { window._admFormsTitleMap[f.id] = f.title || f.id; });
    if (_admFormsCache.length === 0) {
      el.innerHTML = '<p style="text-align:center;color:#aaa;padding:25px;">কোনো লিংক তৈরি করা হয়নি।</p>';
      const bulkBtn0 = document.getElementById('admBulkDeleteFormsBtn');
      if (bulkBtn0) bulkBtn0.style.display = 'none';
      return;
    }
    el.innerHTML = _admFormsCache.map(f => {
      const link = location.origin + location.pathname + '?admit=' + f.id;
      return `<div style="border:1px solid #e0e0e0; border-radius:10px; padding:14px; margin-bottom:12px; background:#fff;">
        <div style="display:flex; justify-content:space-between; align-items:flex-start; gap:10px; flex-wrap:wrap;">
          <div style="display:flex; gap:10px; align-items:flex-start; flex:1; min-width:180px;">
            <input type="checkbox" class="adm-form-chk" value="${f.id}" onchange="updateAdmFormsBulkBtn()" style="margin-top:4px; width:18px; height:18px; cursor:pointer; flex-shrink:0;">
            <div>
              <div style="font-weight:700; font-size:16px; color:#222;">${f.title || 'ভর্তি ফরম'}</div>
              <div style="font-size:13px; color:#666; margin-top:4px;">সাল: ${toBengaliNumber(f.year)} | নতুন ফি: ${toBengaliNumber(f.newStudentFee||0)}৳ | পুরাতন: ${toBengaliNumber(f.oldStudentFee||0)}৳</div>
              <div style="font-size:12px; color:${f.isActive?'#27ae60':'#e74c3c'}; margin-top:3px;">${f.isActive ? '● সক্রিয়' : '● নিষ্ক্রিয়'}</div>
            </div>
          </div>
          <div style="display:flex; gap:6px; flex-wrap:wrap;">
            <button class="btn btn-info btn-sm" onclick="copyAdmLink('${f.id}')"><i class="fas fa-copy"></i> লিংক</button>
            <button class="btn btn-secondary btn-sm" onclick="toggleAdmFormActive('${f.id}', ${!f.isActive})">${f.isActive?'বন্ধ':'চালু'}</button>
            <button class="btn btn-danger btn-sm" onclick="deleteAdmForm('${f.id}')"><i class="fas fa-trash"></i></button>
          </div>
        </div>
        <div style="margin-top:8px; background:#f8f9fa; padding:8px 10px; border-radius:6px; font-size:12px; word-break:break-all; color:#555;">${link}</div>
      </div>`;
    }).join('');
    updateAdmFormsBulkBtn();
  } catch(e) {
    console.error('loadAdmissionForms', e);
    el.innerHTML = '<p style="color:red;text-align:center;padding:20px;">লোড সমস্যা: ' + (e && e.message ? e.message : e) +
      '<br><small>Firestore Rules এ admission_forms রিড পারমিশন আছে কিনা চেক করুন।</small></p>';
  }
}

window.loadAdmissionForms = loadAdmissionForms;

function copyAdmLink(formId) {
  const link = location.origin + location.pathname + '?admit=' + formId;
  navigator.clipboard.writeText(link).then(() => alert('লিংক কপি হয়েছে!')).catch(() => prompt('লিংক কপি করুন:', link));
}

async function toggleAdmFormActive(formId, active) {
  await db.collection('admission_forms').doc(formId).update({ isActive: active });
  loadAdmissionForms();
}

function updateAdmFormsBulkBtn() {
  const n = document.querySelectorAll('.adm-form-chk:checked').length;
  const btn = document.getElementById('admBulkDeleteFormsBtn');
  if (btn) btn.style.display = n > 0 ? '' : 'none';
}

async function _admDeleteFormsCore(formIds) {
  if (!formIds || !formIds.length) return;
  const label = formIds.length > 1 ? (formIds.length + 'টি ভর্তি ফরম') : 'এই ভর্তি ফরম';
  const choice = prompt(
    label + ' ডিলিট — অপশন বেছে নিন:\n\n' +
    '1 = ফরম ও আবেদনসহ ডিলিট\n' +
    '2 = শুধু ফরম ডিলিট (আবেদন সংরক্ষণ)\n\n' +
    'নম্বর লিখুন (1 বা 2)। বাতিল করতে Cancel চাপুন।'
  );
  if (choice === null) return;
  const opt = String(choice).trim();
  if (opt !== '1' && opt !== '2') {
    alert('সঠিক অপশন দিন: 1 অথবা 2');
    return;
  }
  const deleteApps = opt === '1';
  const confirmMsg = deleteApps
    ? (label + ' এবং সংশ্লিষ্ট সব আবেদন স্থায়ীভাবে মুছে যাবে। নিশ্চিত?')
    : (label + ' মুছে যাবে, কিন্তু আবেদনগুলো থাকবে। নিশ্চিত?');
  if (!confirm(confirmMsg)) return;
  try {
    for (const formId of formIds) {
      if (deleteApps) {
        const snap = await db.collection('admission_applications')
          .where('madrasaId', '==', currentMadrasaId)
          .where('formId', '==', formId).get();
        for (const d of snap.docs) await d.ref.delete();
      }
      await db.collection('admission_forms').doc(formId).delete();
    }
    await loadAdmissionForms();
    if (typeof loadAdmissionApplications === 'function') await loadAdmissionApplications();
    alert('ডিলিট সম্পন্ন হয়েছে।');
  } catch(e) {
    console.error(e);
    alert('ডিলিট সমস্যা: ' + (e.message || e));
  }
}

async function deleteAdmForm(formId) {
  await _admDeleteFormsCore([formId]);
}

async function bulkDeleteAdmForms() {
  const ids = Array.from(document.querySelectorAll('.adm-form-chk:checked')).map(c => c.value);
  if (!ids.length) return alert('কমপক্ষে একটি ফরম সিলেক্ট করুন');
  await _admDeleteFormsCore(ids);
}

function openCreateAdmissionFormModal() {
  document.getElementById('admFormTitle').value = currentYear + ' শিক্ষাবর্ষ ভর্তি';
  document.getElementById('admFormYear').value = currentYear;
  document.getElementById('admFormNewFee').value = 500;
  document.getElementById('admFormOldFee').value = 300;

  // Class checkboxes
  const classBox = document.getElementById('admFormClassCheckboxes');
  const yearClasses = (typeof classes !== 'undefined' ? classes : []).filter(c => c.year === currentYear);
  classBox.innerHTML = yearClasses.map(c =>
    `<label style="display:flex;align-items:center;gap:6px;margin-bottom:4px;"><input type="checkbox" class="adm-class-chk" value="${c.id}" checked> ${c.name}</label>`
  ).join('') || '<p style="color:#aaa;">কোনো ক্লাস নেই</p>';

  // Field settings — দেখাবে + আবশ্যক
  const fieldBox = document.getElementById('admFieldSettings');
  fieldBox.innerHTML = Object.keys(ADM_DEFAULT_FIELDS).map(k => {
    const def = ADM_DEFAULT_FIELDS[k];
    const locked = ADM_ALWAYS_REQUIRED.includes(k);
    const enDis = locked ? 'disabled' : '';
    const reqDis = locked ? 'disabled' : (def.enabled ? '' : 'disabled');
    return `<div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 8px;background:#f8f9fa;border-radius:6px;border:1px solid #eee;">
      <span style="font-size:12px;font-weight:600;flex:1;">${ADM_FIELD_LABELS[k]||k}${locked?' <span style="color:#c0392b;">*</span>':''}</span>
      <label style="display:flex;align-items:center;gap:3px;font-size:11px;white-space:nowrap;cursor:pointer;">
        <input type="checkbox" class="adm-field-en" data-key="${k}" ${def.enabled?'checked':''} ${enDis}
          onchange="(function(el){var r=document.querySelector('.adm-field-req[data-key=\''+el.dataset.key+'\']');if(!r)return;if(el.checked){r.disabled=false;}else{r.disabled=true;r.checked=false;}})(this)">
        দেখাবে
      </label>
      <label style="display:flex;align-items:center;gap:3px;font-size:11px;white-space:nowrap;cursor:pointer;">
        <input type="checkbox" class="adm-field-req" data-key="${k}" ${def.required?'checked':''} ${reqDis}>
        আবশ্যক
      </label>
    </div>`;
  }).join('');

  showModal('createAdmissionFormModal');
}

async function saveAdmissionForm() {
  const title = document.getElementById('admFormTitle').value.trim();
  if (!title) return alert('টাইটেল দিন');
  const year = parseInt(document.getElementById('admFormYear').value);
  const newFee = parseFloat(document.getElementById('admFormNewFee').value) || 0;
  const oldFee = parseFloat(document.getElementById('admFormOldFee').value) || 0;
  const allowedClassIds = Array.from(document.querySelectorAll('.adm-class-chk:checked')).map(c => c.value);
  if (allowedClassIds.length === 0) return alert('কমপক্ষে একটি ক্লাস সিলেক্ট করুন');

  const fieldSettings = {};
  Object.keys(ADM_DEFAULT_FIELDS).forEach(k => {
    const enEl = document.querySelector('.adm-field-en[data-key="'+k+'"]');
    const reqEl = document.querySelector('.adm-field-req[data-key="'+k+'"]');
    fieldSettings[k] = {
      enabled: enEl ? enEl.checked : false,
      required: reqEl ? reqEl.checked : false
    };
  });
  ADM_ALWAYS_REQUIRED.forEach(k => { fieldSettings[k] = { enabled: true, required: true }; });

  try {
    await db.collection('admission_forms').add({
      madrasaId: currentMadrasaId,
      title, year, allowedClassIds, fieldSettings,
      newStudentFee: newFee, oldStudentFee: oldFee,
      isActive: true, createdAt: new Date(), createdBy: currentUserData?.id || 'admin'
    });
    hideModal('createAdmissionFormModal');
    loadAdmissionForms();
    alert('লিংক তৈরি হয়েছে!');
  } catch(e) {
    alert('সমস্যা: ' + e.message);
  }
}

async function loadAdmissionApplications() {
  const el = document.getElementById('admissionAppsList');
  if (!el) return;
  if (!currentMadrasaId) {
    el.innerHTML = '<p style="text-align:center;color:#c0392b;padding:20px;">মাদ্রাসা আইডি নেই।</p>';
    return;
  }
  el.innerHTML = '<p style="text-align:center;color:#aaa;padding:20px;">লোড হচ্ছে...</p>';
  try {
    const snap = await db.collection('admission_applications')
      .where('madrasaId', '==', currentMadrasaId).get();
    _admAppsCache = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    _admAppsCache.sort((a, b) => (b.submittedAt?.seconds || 0) - (a.submittedAt?.seconds || 0));

    // Update summary
    // সামারি হেডিং + ফরম অনুযায়ী টেবিল
    await (async function(){
      let total=0, pending=0, approved=0, rejected=0, totalFee=0;
      const byForm = {};
      _admAppsCache.forEach(a => {
        total++;
        if (a.status === 'pending') pending++;
        else if (a.status === 'approved') { approved++; totalFee += (a.admissionFee || 0); }
        else if (a.status === 'rejected') rejected++;
        const fid = a.formId || '_unknown';
        if (!byForm[fid]) byForm[fid] = { total:0, pending:0, approved:0, fee:0 };
        byForm[fid].total++;
        if (a.status === 'pending') byForm[fid].pending++;
        if (a.status === 'approved') { byForm[fid].approved++; byForm[fid].fee += (a.admissionFee || 0); }
      });
      // ফরমের শিরোনাম লোড
      if (!window._admFormsTitleMap) window._admFormsTitleMap = {};
      const missingIds = Object.keys(byForm).filter(id => id !== '_unknown' && !window._admFormsTitleMap[id]);
      if (missingIds.length) {
        try {
          // forms cache থেকে বা Firestore থেকে
          if (window._admFormsCache && window._admFormsCache.length) {
            window._admFormsCache.forEach(f => { window._admFormsTitleMap[f.id] = f.title || f.id; });
          }
          for (const id of missingIds) {
            if (window._admFormsTitleMap[id]) continue;
            try {
              const d = await db.collection('admission_forms').doc(id).get();
              window._admFormsTitleMap[id] = d.exists ? (d.data().title || id) : id;
            } catch(e) { window._admFormsTitleMap[id] = id; }
          }
        } catch(e) {}
      }

      const tbody = document.getElementById('admSummaryTableBody');
      if (tbody) {
        let rows = Object.entries(byForm).map(([fid, v]) => {
          const title = fid === '_unknown' ? 'অজানা ফরম' : (window._admFormsTitleMap[fid] || fid);
          return `<tr>
            <td style="padding:8px 10px;">${title}</td>
            <td style="padding:8px 10px; text-align:center;">${toBengaliNumber(v.total)}</td>
            <td style="padding:8px 10px; text-align:center; color:#f39c12; font-weight:600;">${toBengaliNumber(v.pending)}</td>
            <td style="padding:8px 10px; text-align:center; color:#27ae60; font-weight:600;">${toBengaliNumber(v.approved)}</td>
            <td style="padding:8px 10px; text-align:right;">${toBengaliNumber(v.fee)}</td>
          </tr>`;
        }).join('');
        rows += `<tr style="background:#f0f7f0; font-weight:bold;">
          <td style="padding:8px 10px;">মোট</td>
          <td style="padding:8px 10px; text-align:center;">${toBengaliNumber(total)}</td>
          <td style="padding:8px 10px; text-align:center; color:#f39c12;">${toBengaliNumber(pending)}</td>
          <td style="padding:8px 10px; text-align:center; color:#27ae60;">${toBengaliNumber(approved)}</td>
          <td style="padding:8px 10px; text-align:right;">${toBengaliNumber(totalFee)}</td>
        </tr>`;
        tbody.innerHTML = rows || '<tr><td colspan="5" style="text-align:center;color:#aaa;padding:16px;">কোনো আবেদন নেই</td></tr>';
      }
      const summaryEl = document.getElementById('admClassSummary');
      if (summaryEl) summaryEl.innerHTML = '';
    })();

    // Class filter options
    const classFilter = document.getElementById('admFilterClass');
    const classIds = [...new Set(_admAppsCache.map(a => a.appliedClassId).filter(Boolean))];
    const currentVal = classFilter ? classFilter.value : '';
    if (classFilter) {
      classFilter.innerHTML = '<option value="">সব ক্লাস</option>' + classIds.map(cid => {
        const name = (typeof getClassNameById === 'function' ? getClassNameById(cid) : cid) || cid;
        return `<option value="${cid}">${name}</option>`;
      }).join('');
      classFilter.value = currentVal;
    }

    // Form filter options
    const formFilter = document.getElementById('admFilterForm');
    const currentFormVal = formFilter ? formFilter.value : '';
    if (formFilter) {
      const formIds = [...new Set(_admAppsCache.map(a => a.formId).filter(Boolean))];
      // ensure titles
      if (!window._admFormsTitleMap) window._admFormsTitleMap = {};
      if (_admFormsCache && _admFormsCache.length) {
        _admFormsCache.forEach(f => { window._admFormsTitleMap[f.id] = f.title || f.id; });
      }
      // include forms even if no apps yet (from cache)
      const allFormOpts = [];
      const seen = new Set();
      (_admFormsCache || []).forEach(f => {
        if (!seen.has(f.id)) { seen.add(f.id); allFormOpts.push(f.id); }
      });
      formIds.forEach(fid => { if (!seen.has(fid)) { seen.add(fid); allFormOpts.push(fid); } });
      formFilter.innerHTML = '<option value="">সব ফরম</option>' + allFormOpts.map(fid => {
        const title = window._admFormsTitleMap[fid] || fid;
        return `<option value="${fid}">${title}</option>`;
      }).join('');
      formFilter.value = currentFormVal;
    }

    // Apply filters
    const fClassEl = document.getElementById('admFilterClass');
    const fStatusEl = document.getElementById('admFilterStatus');
    const fFormEl = document.getElementById('admFilterForm');
    const fClass = fClassEl ? fClassEl.value : '';
    const fStatus = fStatusEl ? fStatusEl.value : '';
    const fForm = fFormEl ? fFormEl.value : '';
    let filtered = _admAppsCache;
    if (fClass) filtered = filtered.filter(a => a.appliedClassId === fClass);
    if (fStatus) filtered = filtered.filter(a => a.status === fStatus);
    if (fForm) filtered = filtered.filter(a => a.formId === fForm);

    // ফিল্টারকৃত সংখ্যা দেখানো
    let countBar = document.getElementById('admFilterCountBar');
    if (!countBar) {
      countBar = document.createElement('div');
      countBar.id = 'admFilterCountBar';
      countBar.style.cssText = 'font-size:13px;color:#555;margin-bottom:10px;padding:8px 12px;background:#f5f8ff;border-radius:8px;border:1px solid #e0e8f5;';
      el.parentNode.insertBefore(countBar, el);
    }
    const totalAll = _admAppsCache.length;
    if (fClass || fStatus || fForm) {
      countBar.style.display = 'block';
      countBar.innerHTML = `<i class="fas fa-filter"></i> ফিল্টার অনুযায়ী: <b style="color:var(--primary);">${toBengaliNumber(filtered.length)}</b> জন` +
        (totalAll !== filtered.length ? ` <span style="color:#888;">(মোট ${toBengaliNumber(totalAll)} জন)</span>` : '');
    } else {
      countBar.style.display = 'block';
      countBar.innerHTML = `<i class="fas fa-users"></i> মোট আবেদন: <b style="color:var(--primary);">${toBengaliNumber(totalAll)}</b> জন`;
    }

    if (filtered.length === 0) {
      el.innerHTML = '<p style="text-align:center;color:#aaa;padding:25px;">কোনো আবেদন নেই।</p>';
      return;
    }

    el.innerHTML = filtered.map(a => {
      const className = (typeof getClassNameById === 'function' ? getClassNameById(a.appliedClassId) : '') || '—';
      const statusColor = a.status === 'pending' ? '#f39c12' : a.status === 'approved' ? '#27ae60' : '#e74c3c';
      const statusText = a.status === 'pending' ? 'পেন্ডিং' : a.status === 'approved' ? 'অনুমোদিত' : 'বাতিল';
      const dateStr = a.submittedAt ? new Date(a.submittedAt.seconds ? a.submittedAt.seconds*1000 : a.submittedAt).toLocaleDateString('bn-BD') : '—';
      return `<div style="border:1px solid #eee; border-radius:10px; padding:12px; margin-bottom:10px; background:#fff; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">
        <div style="flex:1; min-width:180px;">
          <div style="font-weight:700; font-size:15px;">${a.name || '—'}</div>
          <div style="font-size:12px; color:#666; margin-top:2px;">পিতা: ${a.fatherName||'—'} | ক্লাস: ${className} | ${dateStr}</div>
          <div style="font-size:12px; margin-top:3px;"><span style="background:${statusColor};color:white;padding:2px 8px;border-radius:10px;font-size:11px;">${statusText}</span>
            ${a.status==='approved' ? ` | ফি: ${toBengaliNumber(a.admissionFee||0)}৳` : ''}
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;">
          <button class="btn btn-secondary btn-sm" onclick="printAdmissionAppSummary('${a.id}')"><i class="fas fa-print"></i></button>
          <button class="btn btn-primary btn-sm" onclick="openAdmissionReview('${a.id}')">বিস্তারিত</button>
          <button class="btn btn-danger btn-sm" onclick="deleteAdmissionApp('${a.id}')" title="আবেদন ডিলিট"><i class="fas fa-trash"></i></button>
        </div>
      </div>`;
    }).join('');
  } catch(e) {
    console.error(e);
    el.innerHTML = '<p style="color:red;text-align:center;padding:20px;">লোড সমস্যা: ' + (e && e.message ? e.message : e) + '<br><small>admission_applications রিড পারমিশন চেক করুন।</small></p>';
  }
}

window.loadAdmissionApplications = loadAdmissionApplications;

async function openAdmissionReview(appId) {
  _admCurrentReviewId = appId;
  const app = _admAppsCache.find(a => a.id === appId);
  if (!app) return;
  const className = (typeof getClassNameById === 'function' ? getClassNameById(app.appliedClassId) : '') || '—';
  const isPending = app.status === 'pending';
  const isPromotion = !!(app.existingStudentId && app.isNewStudent === false);

  // Suggest roll
  let suggestedRoll = app.finalRoll || app.suggestedRoll;
  if (!suggestedRoll && isPending) {
    const classStudents = (typeof students !== 'undefined' ? students : []).filter(s => s.class === app.appliedClassId);
    const maxRoll = classStudents.reduce((m, s) => Math.max(m, parseInt(s.roll) || 0), 0);
    suggestedRoll = maxRoll + 1;
  }

  // পাসওয়ার্ড: পুরাতন ছাত্র হলে Firestore থেকে আগের পাসওয়ার্ড আনো
  let genPass = app.finalPassword || app.generatedPassword || '';
  let existingPassNote = '';
  if (isPromotion && app.existingStudentId) {
    try {
      let oldPass = '';
      const local = (typeof students !== 'undefined' ? students : []).find(s => s.id === app.existingStudentId);
      if (local && local.password) oldPass = local.password;
      if (!oldPass) {
        const sDoc = await db.collection('students').doc(app.existingStudentId).get();
        if (sDoc.exists) oldPass = sDoc.data().password || '';
      }
      genPass = oldPass || genPass;
      existingPassNote = oldPass
        ? '<p style="font-size:12px;color:#16a085;margin:4px 0 0;">আগের পাসওয়ার্ড লোড হয়েছে — পরিবর্তন না করলে একই থাকবে।</p>'
        : '<p style="font-size:12px;color:#e67e22;margin:4px 0 0;">আগের পাসওয়ার্ড পাওয়া যায়নি। প্রয়োজনে নতুন দিন।</p>';
    } catch(e) {
      console.warn('old password load', e);
      existingPassNote = '<p style="font-size:12px;color:#e67e22;margin:4px 0 0;">আগের পাসওয়ার্ড লোড সমস্যা।</p>';
    }
  }
  if (!genPass && !isPromotion) {
    genPass = 'madrasa' + Math.floor(1000 + Math.random()*9000);
  }

  const feeDefault = app.isNewStudent !== false ? (app.admissionFee || 0) : (app.admissionFee || 0);

  let fieldsHtml = `
    <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:15px;">
      <div><b>নাম:</b> ${app.name||'—'}</div>
      <div><b>পিতা:</b> ${app.fatherName||'—'}</div>
      <div><b>মাতা:</b> ${app.motherName||'—'}</div>
      <div><b>ক্লাস:</b> ${className}</div>
      <div><b>জন্ম:</b> ${app.dob||'—'}</div>
      <div><b>জন্ম নিবন্ধন:</b> ${app.birthReg||'—'}</div>
      <div><b>লিঙ্গ:</b> ${app.gender==='male'?'পুরুষ':app.gender==='female'?'মহিলা':app.gender||'—'}</div>
      <div><b>মোবাইল:</b> ${app.mobile||'—'}</div>
      <div><b>অভিভাবক মোবাইল:</b> ${app.parentMobile||'—'}</div>
      <div><b>ইমেইল:</b> ${app.email||'—'}</div>
      <div><b>ঠিকানা:</b> ${app.address||'—'}</div>
      <div><b>নতুন/পুরাতন:</b> ${app.isNewStudent !== false ? 'নতুন' : 'পুরাতন'}${app.existingStudentId ? ' <span style="color:#16a085;font-weight:700;">(প্রমোশন মোড)</span>' : ''}</div>
    </div>`;

  if (isPending) {
    fieldsHtml += `
      <div style="background:#f8f9fa; padding:15px; border-radius:8px; margin-top:10px;">
        <div class="form-group">
          <label class="form-label">রোল নম্বর (অটো সাজেস্ট: ${toBengaliNumber(suggestedRoll)})</label>
          <input type="number" class="form-control" id="admReviewRoll" value="${suggestedRoll}">
        </div>
        <div class="form-group">
          <label class="form-label">${isPromotion ? 'পাসওয়ার্ড (আগের — ঐচ্ছিক পরিবর্তন)' : 'পাসওয়ার্ড *'}</label>
          <input type="text" class="form-control" id="admReviewPassword" value="${genPass}" ${isPromotion && genPass ? '' : ''}>
          ${existingPassNote || ''}
        </div>
        <div class="form-group">
          <label class="form-label">ভর্তি ফি (৳)</label>
          <input type="number" class="form-control" id="admReviewFee" value="${feeDefault || (app.isNewStudent !== false ? 500 : 300)}">
        </div>
        <div class="form-group">
          <label class="form-label">এডমিন নোট (ঐচ্ছিক)</label>
          <input type="text" class="form-control" id="admReviewNote" value="${app.adminNote||''}">
        </div>
      </div>`;
  } else {
    fieldsHtml += `<div style="margin-top:10px; padding:10px; background:#eafaf1; border-radius:8px;">
      <b>রোল:</b> ${toBengaliNumber(app.finalRoll||'—')} | <b>পাসওয়ার্ড:</b> ${app.finalPassword||'—'} | <b>ফি:</b> ${toBengaliNumber(app.admissionFee||0)}৳
    </div>`;
  }

  document.getElementById('admissionReviewContent').innerHTML = fieldsHtml;
  document.getElementById('admApproveBtn').style.display = isPending ? '' : 'none';
  document.getElementById('admRejectBtn').style.display = isPending ? '' : 'none';
  showModal('admissionReviewModal');
}

async function approveAdmissionApp() {
  if (!_admCurrentReviewId) return;
  const app = _admAppsCache.find(a => a.id === _admCurrentReviewId);
  if (!app || app.status !== 'pending') return;

  const roll = parseInt(document.getElementById('admReviewRoll').value);
  const password = document.getElementById('admReviewPassword').value.trim();
  const fee = parseFloat(document.getElementById('admReviewFee').value) || 0;
  const note = document.getElementById('admReviewNote').value.trim();

  if (!roll || roll < 1) return alert('সঠিক রোল দিন');

  const isPromotion = !!(app.existingStudentId && app.isNewStudent === false);
  if (!password && !isPromotion) return alert('পাসওয়ার্ড দিন');

  // roll uniqueness exclude self on promotion
  const rollClash = (typeof students !== 'undefined' ? students : []).find(s =>
    s.class === app.appliedClassId && parseInt(s.roll) === roll &&
    (!isPromotion || s.id !== app.existingStudentId)
  );
  if (rollClash) return alert('এই রোল নম্বর ইতিমধ্যে এই ক্লাসে আছে। অন্য রোল দিন।');

  if (app.email && !isPromotion) {
    const emailExist = (typeof students !== 'undefined' ? students : []).find(s => s.email && s.email.toLowerCase() === app.email.toLowerCase());
    if (emailExist) return alert('এই ইমেইল দিয়ে ইতিমধ্যে একজন ছাত্র আছে।');
  }

  try {
    // প্রোফাইল পিকচার URL নির্ধারণ
    function resolveAdmPhoto(srcPhoto, gender, fallbackOldPhoto) {
      const p = (srcPhoto || '').trim();
      if (p) return p;
      if (fallbackOldPhoto && String(fallbackOldPhoto).trim()) return String(fallbackOldPhoto).trim();
      if (gender === 'male') return 'https://i.ibb.co.com/xSkkCZPR/images-5.jpg';
      if (gender === 'female') return 'https://i.ibb.co.com/0jz13pJ4/images-4.jpg';
      return 'https://via.placeholder.com/150';
    }

    let studentId = null;
    if (isPromotion) {
      // পুরাতন রেকর্ড অপরিবর্তিত রাখা — নতুন বছরের জন্য নতুন কপি তৈরি
      let oldStudent = null;
      try {
        const local = (typeof students !== 'undefined' ? students : []).find(s => s.id === app.existingStudentId);
        if (local) oldStudent = local;
        if (!oldStudent) {
          const sDoc = await db.collection('students').doc(app.existingStudentId).get();
          if (sDoc.exists) oldStudent = Object.assign({ id: sDoc.id }, sDoc.data());
        }
      } catch (e) { console.warn('old student load', e); }

      const targetYear = app.year || currentYear;
      // টার্গেট সালে একই ইমেইল আছে কিনা
      if (app.email) {
        try {
          const emSnap = await db.collection('students')
            .where('madrasaId', '==', currentMadrasaId)
            .where('year', '==', targetYear)
            .where('email', '==', app.email.toLowerCase().trim())
            .limit(1).get();
          // email may be stored mixed case — fallback scan
          if (emSnap.empty) {
            const ySnap = await db.collection('students')
              .where('madrasaId', '==', currentMadrasaId)
              .where('year', '==', targetYear).get();
            const clash = ySnap.docs.find(d => (d.data().email || '').toLowerCase() === (app.email || '').toLowerCase());
            if (clash) {
              alert('এই ইমেইল দিয়ে নতুন সালে ইতিমধ্যে ছাত্র আছে।');
              return;
            }
          } else {
            alert('এই ইমেইল দিয়ে নতুন সালে ইতিমধ্যে ছাত্র আছে।');
            return;
          }
        } catch (e) { console.warn('email clash check', e); }
      }

      const oldPass = (oldStudent && oldStudent.password) ? oldStudent.password : (password || '');
      const studentData = {
        name: app.name || (oldStudent && oldStudent.name) || '',
        fatherName: app.fatherName || (oldStudent && oldStudent.fatherName) || '',
        motherName: app.motherName || (oldStudent && oldStudent.motherName) || '',
        roll: roll,
        class: app.appliedClassId,
        dob: app.dob || (oldStudent && oldStudent.dob) || '',
        birthReg: app.birthReg || (oldStudent && oldStudent.birthReg) || '',
        gender: app.gender || (oldStudent && oldStudent.gender) || '',
        mobile: app.mobile || (oldStudent && oldStudent.mobile) || '',
        parentMobile: app.parentMobile || (oldStudent && oldStudent.parentMobile) || '',
        address: app.address || (oldStudent && oldStudent.address) || '',
        email: app.email || (oldStudent && oldStudent.email) || '',
        password: oldPass,
        photo: resolveAdmPhoto(app.photo, app.gender || (oldStudent && oldStudent.gender) || '', oldStudent && oldStudent.photo),
        monthlyFee: app.monthlyFee != null ? app.monthlyFee : ((oldStudent && oldStudent.monthlyFee != null) ? oldStudent.monthlyFee : null),
        category: app.category || (oldStudent && oldStudent.category) || '',
        madrasaId: currentMadrasaId,
        year: targetYear,
        createdAt: new Date(),
        fromAdmission: true,
        promotedAt: new Date(),
        promotedFrom: app.prevClassId || (oldStudent && oldStudent.class) || null,
        promotedFromYear: (oldStudent && oldStudent.year != null) ? oldStudent.year : null,
        existingStudentId: app.existingStudentId
      };
      Object.keys(studentData).forEach(k => { if (studentData[k] === undefined) delete studentData[k]; });

      const studentRef = await db.collection('students').add(studentData);
      studentId = studentRef.id;
      if (typeof students !== 'undefined' && targetYear === currentYear) {
        students.push({ id: studentId, ...studentData });
      }
      // আগের বছরের ডকুমেন্ট স্পর্শ করা হয়নি — দুই সালেই থাকবে
    } else {
      const studentData = {
        name: app.name,
        fatherName: app.fatherName || '',
        motherName: app.motherName || '',
        roll: roll,
        class: app.appliedClassId,
        dob: app.dob || '',
        birthReg: app.birthReg || '',
        gender: app.gender || '',
        mobile: app.mobile || '',
        parentMobile: app.parentMobile || '',
        address: app.address || '',
        email: app.email || '',
        password: password,
        photo: resolveAdmPhoto(app.photo, app.gender || '', null),
        monthlyFee: app.monthlyFee || null,
        category: app.category || '',
        madrasaId: currentMadrasaId,
        year: app.year || currentYear,
        createdAt: new Date(),
        fromAdmission: true
      };
      const studentRef = await db.collection('students').add(studentData);
      studentId = studentRef.id;
      if (typeof students !== 'undefined') students.push({ id: studentId, ...studentData });
    }

    await db.collection('admission_applications').doc(_admCurrentReviewId).update({
      status: 'approved',
      finalRoll: roll,
      finalPassword: password,
      admissionFee: fee,
      adminNote: note,
      reviewedBy: currentUserData?.id || 'admin',
      reviewedAt: new Date(),
      createdStudentId: studentId,
      isPromotion: isPromotion
    });

    if (typeof loadStudents === 'function') await loadStudents();
    hideModal('admissionReviewModal');
    loadAdmissionApplications();
    alert(isPromotion
      ? ('প্রমোশন সফল! নতুন সালে কপি তৈরি হয়েছে (আগের সালের রেকর্ড আছে)। রোল: ' + toBengaliNumber(roll))
      : ('ছাত্র সফলভাবে ভর্তি হয়েছে! রোল: ' + toBengaliNumber(roll)));
  } catch(e) {
    console.error(e);
    alert('সমস্যা: ' + e.message);
  }
}

async function rejectAdmissionApp() {
  if (!_admCurrentReviewId) return;
  if (!confirm('এই আবেদন বাতিল করবেন?')) return;
  try {
    await db.collection('admission_applications').doc(_admCurrentReviewId).update({
      status: 'rejected',
      reviewedBy: currentUserData?.id || 'admin',
      reviewedAt: new Date()
    });
    hideModal('admissionReviewModal');
    loadAdmissionApplications();
  } catch(e) {
    alert('সমস্যা: ' + e.message);
  }
}

async function deleteAdmissionApp(appId) {
  if (!appId) return;
  const app = (_admAppsCache || []).find(a => a.id === appId);
  const name = app ? (app.name || '') : '';
  if (!confirm((name ? ('"' + name + '" এর ') : '') + 'এই আবেদন স্থায়ীভাবে মুছে ফেলবেন?\n\nএই কাজ পূর্বাবস্থায় ফেরানো যাবে না।')) return;
  try {
    await db.collection('admission_applications').doc(appId).delete();
    _admAppsCache = (_admAppsCache || []).filter(a => a.id !== appId);
    await loadAdmissionApplications();
    alert('আবেদন মুছে ফেলা হয়েছে।');
  } catch(e) {
    console.error(e);
    alert('ডিলিট সমস্যা: ' + (e.message || e));
  }
}
window.deleteAdmissionApp = deleteAdmissionApp;

/* ---- Public Form Logic ---- */

async function initPublicAdmissionForm(formId) {
  window._isPublicAdmissionMode = true;
  // Hide login and apps — auth callback যেন ওভাররাইড না করে
  document.getElementById('loginPage')?.classList.add('hidden');
  document.getElementById('userApp')?.classList.add('hidden');
  document.getElementById('teacherApp')?.classList.add('hidden');
  document.getElementById('adminApp')?.classList.add('hidden');
  document.getElementById('loader')?.classList.add('hidden');
  // body scroll ঠিক রাখুন
  document.body.classList.remove('modal-open');

  const page = document.getElementById('publicAdmissionPage');
  if (!page) return;
  page.classList.remove('hidden');
  page.style.display = 'block';

  try {
    const formDoc = await db.collection('admission_forms').doc(formId).get();
    if (!formDoc.exists) {
      page.innerHTML = '<div style="text-align:center;padding:60px;"><h2>লিংকটি অবৈধ বা মুছে ফেলা হয়েছে।</h2></div>';
      return;
    }
    const form = formDoc.data();
    if (!form.isActive) {
      page.innerHTML = '<div style="text-align:center;padding:60px;"><h2>এই ভর্তি ফরম বর্তমানে বন্ধ আছে।</h2></div>';
      return;
    }

    document.getElementById('publicFormId').value = formId;
    document.getElementById('publicMadrasaId').value = form.madrasaId;
    document.getElementById('publicYear').value = form.year;
    document.getElementById('publicAdmTitle').textContent = form.title || 'ভর্তি আবেদন';

    // Load madrasa info — নাম/লোগো/ঠিকানা admin user doc থেকে
    try {
      let mName = '', mAddress = '', mLogo = '', mMobile = '';
      // ১) users (admin) থেকে
      const adminSnap = await db.collection('users')
        .where('madrasaId', '==', form.madrasaId)
        .where('role', '==', 'admin')
        .limit(1).get();
      if (!adminSnap.empty) {
        const m = adminSnap.docs[0].data();
        mName = m.madrasaName || m.name || '';
        mAddress = m.address || '';
        mMobile = m.mobile || '';
        mLogo = (m.logoUrl && !String(m.logoUrl).includes('placeholder')) ? m.logoUrl : '';
      }
      // ২) madrasas ফলব্যাক
      if (!mName || !mLogo) {
        try {
          const mDoc = await db.collection('madrasas').doc(form.madrasaId).get();
          if (mDoc.exists) {
            const m = mDoc.data();
            if (!mName) mName = m.name || m.madrasaName || '';
            if (!mAddress) mAddress = m.address || '';
            if (!mLogo && m.logo) mLogo = m.logo;
            if (!mMobile) mMobile = m.mobile || '';
          }
        } catch(e2) {}
      }
      document.getElementById('publicAdmName').textContent = mName || 'মাদ্রাসা';
      const addrLine = [mAddress, mMobile ? ('মোবাইল: ' + mMobile) : ''].filter(Boolean).join(' | ');
      document.getElementById('publicAdmAddress').textContent = addrLine;
      if (mLogo) {
        const logo = document.getElementById('publicAdmLogo');
        logo.src = mLogo;
        logo.style.display = 'inline-block';
      }
      // প্রিন্টের জন্য সেভ
      window._publicAdmMeta = { name: mName || 'মাদ্রাসা', address: mAddress, mobile: mMobile, logo: mLogo, title: form.title || 'ভর্তি আবেদন' };
    } catch(e) { console.warn('madrasa info load', e); }

    // Classes
    const classSnap = await db.collection('classes').where('madrasaId','==',form.madrasaId).where('year','==',form.year).get();
    const allClasses = classSnap.docs.map(d => ({id:d.id, ...d.data()}));
    const allowed = allClasses.filter(c => (form.allowedClassIds||[]).includes(c.id));
    const sel = document.getElementById('publicAppliedClass');
    sel.innerHTML = '<option value="">ক্লাস নির্বাচন করুন</option>' + allowed.map(c => `<option value="${c.id}">${c.name}</option>`).join('');

    // Fields
    const fields = normalizeAdmFieldSettings(form.fieldSettings);
    window._publicAdmFieldSettings = fields;
    const container = document.getElementById('publicFormFields');
    let html = '';
    const fieldOrder = ['name','fatherName','motherName','dob','birthReg','gender','mobile','parentMobile','email','address','photo','monthlyFee','category'];
    fieldOrder.forEach(key => {
      const cfg = fields[key] || { enabled: false, required: false };
      if (!cfg.enabled) return;
      const required = !!cfg.required;
      const label = ADM_FIELD_LABELS[key] || key;
      const star = required ? ' <span style="color:#c0392b;">*</span>' : ' <span style="color:#999;font-size:11px;">(ঐচ্ছিক)</span>';
      if (key === 'gender') {
        html += `<div class="form-group"><label class="form-label">${label}${star}</label>
          <select class="form-control" id="pub_${key}" ${required?'required':''}>
            <option value="">নির্বাচন করুন</option>
            <option value="male">পুরুষ</option>
            <option value="female">মহিলা</option>
          </select></div>`;
      } else if (key === 'category') {
        html += `<div class="form-group"><label class="form-label">${label}${star}</label>
          <select class="form-control" id="pub_${key}" ${required?'required':''}>
            <option value="">— কোনোটি নয় —</option>
            <option value="orphan">এতিম</option>
            <option value="poor">গরীব</option>
          </select></div>`;
      } else if (key === 'dob') {
        html += `<div class="form-group"><label class="form-label">${label}${star}</label>
          <input type="date" class="form-control" id="pub_${key}" ${required?'required':''}></div>`;
      } else if (key === 'address') {
        html += `<div class="form-group"><label class="form-label">${label}${star}</label>
          <textarea class="form-control" id="pub_${key}" rows="2" ${required?'required':''}></textarea></div>`;
      } else {
        const type = key === 'email' ? 'email' : (key === 'monthlyFee' ? 'number' : 'text');
        html += `<div class="form-group"><label class="form-label">${label}${star}</label>
          <input type="${type}" class="form-control" id="pub_${key}" ${required?'required':''}></div>`;
      }
    });
    container.innerHTML = html;

    // পুরাতন ছাত্র: সব ক্লাস ক্যাশ + সাল লিস্ট
    window._publicAdmClassesAll = [];
    try {
      const clSnap = await db.collection('classes').where('madrasaId','==',form.madrasaId).get();
      window._publicAdmClassesAll = clSnap.docs.map(d => ({ id: d.id, ...d.data() }));
      const yearSet = [...new Set(window._publicAdmClassesAll.map(c => c.year).filter(y => y != null))];
      yearSet.sort((a,b) => b - a);
      const ySel = document.getElementById('publicPrevYear');
      if (ySel) {
        ySel.innerHTML = '<option value="">সাল নির্বাচন করুন</option>' + yearSet.map(y =>
          `<option value="${y}">${typeof toBengaliNumber==='function'?toBengaliNumber(y):y}</option>`
        ).join('');
      }
      const pSel = document.getElementById('publicPrevClass');
      if (pSel) pSel.innerHTML = '<option value="">আগে সাল সিলেক্ট করুন</option>';
    } catch(e) { console.warn('prev classes load', e); }
    if (typeof onPublicStudentTypeChange === 'function') onPublicStudentTypeChange();
  } catch(e) {
    console.error(e);
    page.innerHTML = '<div style="text-align:center;padding:60px;"><h2>লোড করতে সমস্যা হয়েছে।</h2></div>';
  }
}


function onPublicStudentTypeChange() {
  const isNew = document.getElementById('publicIsNewStudent')?.value !== 'false';
  const block = document.getElementById('publicOldStudentBlock');
  if (block) block.classList.toggle('hidden', isNew);
  if (isNew) {
    const hid = document.getElementById('publicExistingStudentId');
    if (hid) hid.value = '';
    const ySel = document.getElementById('publicPrevYear');
    if (ySel) ySel.value = '';
    const cSel = document.getElementById('publicPrevClass');
    if (cSel) cSel.innerHTML = '<option value="">আগে সাল সিলেক্ট করুন</option>';
    const sel = document.getElementById('publicExistingStudent');
    if (sel) sel.innerHTML = '<option value="">আগে ক্লাস সিলেক্ট করুন</option>';
    ['pub_name','pub_email','pub_fatherName','pub_motherName','pub_mobile','pub_parentMobile','pub_address','pub_dob','pub_birthReg','pub_gender','pub_photo'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.readOnly = false; el.disabled = false; }
    });
  }
}

function onPublicPrevYearChange() {
  const year = parseInt(document.getElementById('publicPrevYear')?.value);
  const classSel = document.getElementById('publicPrevClass');
  const stuSel = document.getElementById('publicExistingStudent');
  const hid = document.getElementById('publicExistingStudentId');
  if (hid) hid.value = '';
  if (stuSel) stuSel.innerHTML = '<option value="">আগে ক্লাস সিলেক্ট করুন</option>';
  if (!classSel) return;
  if (!year) {
    classSel.innerHTML = '<option value="">আগে সাল সিলেক্ট করুন</option>';
    return;
  }
  const list = (window._publicAdmClassesAll || []).filter(c => parseInt(c.year) === year);
  list.sort((a,b) => (a.name||'').localeCompare(b.name||'', 'bn'));
  if (!list.length) {
    classSel.innerHTML = '<option value="">এই সালে ক্লাস নেই</option>';
    return;
  }
  classSel.innerHTML = '<option value="">ক্লাস নির্বাচন করুন</option>' + list.map(c =>
    `<option value="${c.id}">${c.name||'—'}</option>`
  ).join('');
}

async function onPublicPrevClassChange() {
  const classId = document.getElementById('publicPrevClass')?.value;
  const sel = document.getElementById('publicExistingStudent');
  const hid = document.getElementById('publicExistingStudentId');
  if (hid) hid.value = '';
  if (!sel) return;
  if (!classId) { sel.innerHTML = '<option value="">আগে ক্লাস সিলেক্ট করুন</option>'; return; }
  sel.innerHTML = '<option value="">লোড হচ্ছে...</option>';
  try {
    const madrasaId = document.getElementById('publicMadrasaId')?.value;
    let snap = await db.collection('students').where('madrasaId','==',madrasaId).where('class','==',classId).get();
    if (snap.empty) {
      try { snap = await db.collection('students').where('madrasaId','==',madrasaId).where('classId','==',classId).get(); } catch(e) {}
    }
    let list = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    list.sort((a,b) => (parseInt(a.roll)||0)-(parseInt(b.roll)||0) || (a.name||'').localeCompare(b.name||''));
    window._publicPrevStudents = list;
    if (!list.length) { sel.innerHTML = '<option value="">এই ক্লাসে ছাত্র নেই</option>'; return; }
    sel.innerHTML = '<option value="">ছাত্র নির্বাচন করুন</option>' + list.map(s =>
      `<option value="${s.id}">${s.name||'—'} (রোল: ${s.roll!=null?s.roll:'—'})</option>`
    ).join('');
  } catch(e) {
    console.error(e);
    sel.innerHTML = '<option value="">লোড সমস্যা</option>';
  }
}

function onPublicExistingStudentChange() {
  const sid = document.getElementById('publicExistingStudent')?.value;
  const hid = document.getElementById('publicExistingStudentId');
  if (hid) hid.value = sid || '';
  if (!sid || !window._publicPrevStudents) return;
  const s = window._publicPrevStudents.find(x => x.id === sid);
  if (!s) return;
  function setVal(id, val) {
    const el = document.getElementById(id);
    if (el) el.value = val != null ? val : '';
  }
  setVal('pub_name', s.name);
  setVal('pub_fatherName', s.fatherName);
  setVal('pub_motherName', s.motherName);
  setVal('pub_dob', s.dob);
  setVal('pub_birthReg', s.birthReg);
  setVal('pub_gender', s.gender);
  setVal('pub_mobile', s.mobile);
  setVal('pub_parentMobile', s.parentMobile);
  setVal('pub_address', s.address);
  setVal('pub_email', s.email);
  setVal('pub_photo', s.photo);
  setVal('pub_monthlyFee', s.monthlyFee);
  setVal('pub_category', s.category);
  ['pub_name','pub_email'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.readOnly = true;
  });
}

async function submitPublicAdmission(e) {
  e.preventDefault();
  const btn = document.getElementById('publicSubmitBtn');
  btn.disabled = true;
  btn.textContent = 'জমা হচ্ছে...';

  const formId = document.getElementById('publicFormId').value;
  const madrasaId = document.getElementById('publicMadrasaId').value;
  const year = parseInt(document.getElementById('publicYear').value);
  const appliedClassId = document.getElementById('publicAppliedClass').value;
  const isNewStudent = document.getElementById('publicIsNewStudent').value === 'true';
  const existingStudentId = document.getElementById('publicExistingStudentId')?.value || '';
  const prevClassId = document.getElementById('publicPrevClass')?.value || '';
  if (!isNewStudent) {
    if (!prevClassId) { alert('আগে কোন ক্লাসে ছিল সিলেক্ট করুন'); btn.disabled=false; btn.textContent='আবেদন জমা দিন'; return; }
    if (!existingStudentId) { alert('ছাত্র নির্বাচন করুন'); btn.disabled=false; btn.textContent='আবেদন জমা দিন'; return; }
  }

  const email = (document.getElementById('pub_email')?.value || '').trim().toLowerCase();

  if (!appliedClassId) { alert('ক্লাস নির্বাচন করুন'); btn.disabled=false; btn.textContent='আবেদন জমা দিন'; return; }
  if (!email) { alert('ইমেইল দিন'); btn.disabled=false; btn.textContent='আবেদন জমা দিন'; return; }

  // Email uniqueness check across applications of this madrasa
  try {
    const existSnap = await db.collection('admission_applications')
      .where('madrasaId', '==', madrasaId)
      .where('email', '==', email).get();
    if (!existSnap.empty) {
      const hasActive = existSnap.docs.some(d => {
        const st = d.data().status;
        return st === 'pending' || st === 'approved';
      });
      if (hasActive && !existingStudentId) {
        alert('এই ইমেইল দিয়ে ইতিমধ্যে আবেদন করা হয়েছে। অন্য ইমেইল ব্যবহার করুন।');
        btn.disabled = false;
        btn.textContent = 'আবেদন জমা দিন';
        return;
      }
    }
  } catch(e) { console.warn(e); }

  // Get form for fee defaults
  let newFee = 500, oldFee = 300;
  try {
    const fDoc = await db.collection('admission_forms').doc(formId).get();
    if (fDoc.exists) {
      newFee = fDoc.data().newStudentFee || 500;
      oldFee = fDoc.data().oldStudentFee || 300;
    }
  } catch(e) {}

  const data = {
    formId, madrasaId, year, appliedClassId, isNewStudent,
    existingStudentId: existingStudentId || null,
    prevClassId: prevClassId || null,
    status: 'pending',
    name: document.getElementById('pub_name')?.value?.trim() || '',
    fatherName: document.getElementById('pub_fatherName')?.value?.trim() || '',
    motherName: document.getElementById('pub_motherName')?.value?.trim() || '',
    dob: document.getElementById('pub_dob')?.value || '',
    birthReg: document.getElementById('pub_birthReg')?.value?.trim() || '',
    gender: document.getElementById('pub_gender')?.value || '',
    mobile: document.getElementById('pub_mobile')?.value?.trim() || '',
    parentMobile: document.getElementById('pub_parentMobile')?.value?.trim() || '',
    address: document.getElementById('pub_address')?.value?.trim() || '',
    email: email,
    photo: document.getElementById('pub_photo')?.value?.trim() || '',
    monthlyFee: document.getElementById('pub_monthlyFee')?.value ? parseFloat(document.getElementById('pub_monthlyFee').value) : null,
    category: document.getElementById('pub_category')?.value || '',
    admissionFee: isNewStudent ? newFee : oldFee,
    submittedAt: new Date()
  };

  try {
    await db.collection('admission_applications').add(data);

    // FCM to admin
    try {
      if (typeof sendNotificationToMadrasa === 'function') {
        await sendNotificationToMadrasa(
          'নতুন ভর্তি আবেদন',
          `${data.name} — ${data.fatherName || ''} এর আবেদন এসেছে`,
          'admin_' + madrasaId,
          true
        );
      }
    } catch(e) { console.warn('FCM failed', e); }

    document.getElementById('publicAdmissionForm').classList.add('hidden');
    document.getElementById('publicAdmSuccess').classList.remove('hidden');
  } catch(e) {
    alert('জমা দিতে সমস্যা: ' + e.message);
    btn.disabled = false;
    btn.textContent = 'আবেদন জমা দিন';
  }
}

// Hook into navigation
const _origNavigateToTab = typeof navigateToTab === 'function' ? navigateToTab : null;
// We will call loadAdmissionManagement when the tab is shown via existing mechanism if possible.

// Public form init on load — লগইন আগেই ফ্ল্যাগ সেট, যাতে auth UI ওভাররাইড না করে
(function checkPublicAdmit() {
  const params = new URLSearchParams(location.search);
  const admitId = params.get('admit');
  if (admitId) {
    window._isPublicAdmissionMode = true;
    window._publicAdmitFormId = admitId;
    // লোডার/লগইন/অ্যাপ লুকিয়ে রাখুন যতক্ষণ না ফরম রেডি
    try {
      document.getElementById('loader')?.classList.add('hidden');
      document.getElementById('loginPage')?.classList.add('hidden');
      document.getElementById('userApp')?.classList.add('hidden');
      document.getElementById('teacherApp')?.classList.add('hidden');
      document.getElementById('adminApp')?.classList.add('hidden');
    } catch(e) {}
    const tryInit = () => {
      if (typeof db !== 'undefined' && typeof firebase !== 'undefined') {
        initPublicAdmissionForm(admitId);
      } else {
        setTimeout(tryInit, 200);
      }
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', tryInit);
    } else {
      tryInit();
    }
  }
})();

// When admin opens the tab
document.addEventListener('click', function(e) {
  const card = e.target.closest('.menu-page-card');
  if (!card) return;
  const oc = card.getAttribute('onclick') || '';
  if (oc.includes('admissionManagement')) {
    setTimeout(function(){ if (typeof loadAdmissionManagement === 'function') loadAdmissionManagement(); }, 300);
  }
  if (oc.includes('publicViewManagement')) {
    setTimeout(function(){ if (typeof loadPublicViewLinks === 'function') loadPublicViewLinks(); }, 300);
  }
});





/* ---- ভর্তি ফরম প্রিন্ট + সামারি ---- */

function admShowPrint(html, title) {
  const content = document.getElementById('reportViewContent');
  const titleEl = document.getElementById('reportViewTitle');
  if (!content) {
    // fallback
    const w = window.open('', '_blank');
    if (w) { w.document.write(html); w.document.close(); }
    return;
  }
  if (titleEl) titleEl.textContent = title || 'প্রিন্ট';
  content.innerHTML = html;
  if (typeof enablePrintSettings === 'function') enablePrintSettings('reportViewModal', 'reportViewContent');
  if (typeof showModal === 'function') showModal('reportViewModal');
  // Android WebView
  setTimeout(function(){
    if (typeof Android !== 'undefined' && Android.print) {
      try { Android.print(); } catch(e) { console.warn(e); }
    }
  }, 400);
}

function printPublicAdmissionBlank() {
  const meta = window._publicAdmMeta || {};
  const mName = meta.name || document.getElementById('publicAdmName')?.textContent || 'মাদ্রাসা';
  const mAddr = meta.address || document.getElementById('publicAdmAddress')?.textContent || '';
  const mMobile = meta.mobile || '';
  const logo = meta.logo || document.getElementById('publicAdmLogo')?.src || '';
  const logoHtml = (logo && !logo.includes('placeholder')) ? `<img src="${logo}" style="width:58px;height:58px;border-radius:50%;object-fit:cover;">` : '';
  const line = (label, minW) =>
    `<span style="white-space:nowrap;">${label}</span> <span style="display:inline-block;min-width:${minW||'120px'};border-bottom:1px dotted #333;padding:0 4px 1px;">&nbsp;</span>`;

  const html = `
<div style="border:3px double #222;padding:12px 14px;font-family:'SolaimanLipi','Hind Siliguri',Arial,sans-serif;font-size:13px;color:#111;max-width:720px;margin:0 auto;">
  <div style="display:flex;align-items:flex-start;gap:8px;margin-bottom:6px;">
    <div style="flex-shrink:0;">${logoHtml}</div>
    <div style="flex:1;text-align:center;">
      <div style="font-size:20px;font-weight:800;margin:0;">${mName}</div>
      ${mAddr ? `<div style="font-size:12px;margin-top:2px;">${mAddr}</div>` : ''}
      ${mMobile ? `<div style="font-size:12px;">মোবাইল: ${mMobile}</div>` : ''}
    </div>
    <div style="width:70px;height:85px;border:1.5px solid #222;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;color:#666;">ছবি</div>
  </div>
  <div style="text-align:center;margin:8px 0 10px;">
    <span style="display:inline-block;border:2px solid #222;border-radius:20px;padding:3px 22px;font-weight:800;font-size:15px;">✦ ভর্তির আবেদনপত্র ✦</span>
  </div>
  <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:12.5px;">
    <div>ক্রমিক নং (নতুন/পুরাতন) : <span style="display:inline-block;min-width:80px;border-bottom:1px solid #333;">&nbsp;</span></div>
    <div>তারিখ : <span style="display:inline-block;min-width:100px;border-bottom:1px solid #333;">&nbsp;</span></div>
  </div>
  <div style="font-size:12px;line-height:1.55;text-align:justify;margin-bottom:10px;">
    <b>সম্মানিত প্রধান শিক্ষক মহোদয়,</b><br>
    আসসালামু আলাইকুম ওয়ারহমাতুল্লাহি ওয়াবারাকাতুহু। মুহতারাম,<br>
    যথাবিহীত সম্মানপূর্বক নিবেদন এই যে, আপনার পরিচালনাধীন <b>${mName}</b> সমুদয় আইন-কানুন, নিয়ম-শৃঙ্খলা মেনে চলার অঙ্গীকার পূর্বক ভর্তির আবেদন করছি। অতএব, অনুগ্রহপূর্বক ভর্তির সুযোগদানে আপনার সু-মর্জি কামনা করছি।
  </div>
  <div style="text-align:center;margin:10px 0 6px;"><span style="display:inline-block;border:1.5px solid #222;border-radius:14px;padding:2px 16px;font-weight:700;">✦ ব্যক্তিগত তথ্য ✦</span></div>
  <div style="line-height:2.1;font-size:13px;">
    <div>${line('আবেদনকারীর নাম', '180px')} &nbsp; ${line('পিতার নাম', '160px')}</div>
    <div>${line('মাতার নাম', '160px')} &nbsp; ${line('জন্ম তারিখ', '110px')} &nbsp; ${line('লিঙ্গ', '70px')}</div>
    <div>${line('জন্ম নিবন্ধন', '140px')} &nbsp; ${line('ইমেইল', '180px')}</div>
    <div>${line('স্থায়ী ঠিকানা', '420px')}</div>
    <div>${line('অভিভাবকের মোবাইল', '120px')} &nbsp; ${line('মোবাইল', '120px')}</div>
  </div>
  <div style="text-align:center;margin:12px 0 6px;"><span style="display:inline-block;border:1.5px solid #222;border-radius:14px;padding:2px 16px;font-weight:700;">✦ শিক্ষাগত তথ্য ✦</span></div>
  <div style="line-height:2.1;font-size:13px;">
    <div>${line('যে শ্রেণীতে ভর্তি হতে ইচ্ছুক', '200px')}</div>
    <div>${line('নতুন / পুরাতন', '100px')} &nbsp; ${line('বিশেষ শ্রেণী', '100px')}</div>
  </div>
  <div style="text-align:center;margin:12px 0 6px;"><span style="display:inline-block;border:1.5px solid #222;border-radius:14px;padding:2px 16px;font-weight:700;">✦ অফিসকর্তৃক পূরণীয় ✦</span></div>
  <div style="line-height:2.1;font-size:13px;">
    <div>${line('ভর্তি ফি', '90px')} &nbsp; ${line('মাসিক বেতন', '90px')} &nbsp; ${line('আদায়কৃত টাকা', '90px')}</div>
  </div>
  <div style="display:flex;justify-content:space-between;margin-top:36px;padding:0 8px;font-size:12.5px;">
    <div style="width:38%;text-align:center;border-top:1px solid #000;padding-top:4px;">অভিভাবকের স্বাক্ষর</div>
    <div style="width:38%;text-align:center;border-top:1px solid #000;padding-top:4px;">পরিচালক / কর্তৃপক্ষের স্বাক্ষর</div>
  </div>
  <div style="margin-top:14px;font-size:10.5px;line-height:1.45;text-align:justify;border-top:1px dashed #999;padding-top:6px;">
    বিজ্ঞপ্তি: আইন-শৃঙ্খলা, নিয়ম-নীতি ও আহলে সুন্নাত ওয়াল জামায়াতের আকীদা বিরোধী এবং শরীয়ত পরিপন্থী কোনো প্রকার আচার-আচরণ পরিলক্ষিত হলে যে কোনো শাস্তি বা বহিষ্কার করার অধিকার কর্তৃপক্ষ রাখে।
  </div>
</div>`;
  admShowPrint(html, 'ভর্তির আবেদনপত্র');
}

function printAdmissionAppSummary(appId) {
  const app = (_admAppsCache || []).find(a => a.id === appId);
  if (!app) return alert('আবেদন পাওয়া যায়নি');

  const className = (typeof getClassNameById === 'function' ? getClassNameById(app.appliedClassId) : '') || '—';
  const studentType = app.isNewStudent !== false ? 'নতুন' : 'পুরাতন';
  const dobText = app.dob ? (function(){ try { return new Date(app.dob).toLocaleDateString('bn-BD'); } catch(e){ return app.dob; } })() : '';
  const submitDate = app.submittedAt ? (function(){
    try {
      const d = app.submittedAt.seconds ? new Date(app.submittedAt.seconds * 1000) : new Date(app.submittedAt);
      return d.toLocaleDateString('bn-BD');
    } catch(e){ return ''; }
  })() : '';

  const mName = (typeof currentMadrasaName !== 'undefined' && currentMadrasaName) ? currentMadrasaName : 'মাদ্রাসা';
  const mAddr = (typeof currentMadrasaAddress !== 'undefined' && currentMadrasaAddress) ? currentMadrasaAddress : '';
  const mMobile = (typeof currentMadrasaMobile !== 'undefined' && currentMadrasaMobile) ? currentMadrasaMobile : '';
  const logo = (typeof currentMadrasaLogo !== 'undefined' && currentMadrasaLogo && !String(currentMadrasaLogo).includes('placeholder')) ? currentMadrasaLogo : '';
  const logoHtml = logo ? `<img src="${logo}" style="width:58px;height:58px;border-radius:50%;object-fit:cover;">` : '';
  const photoBox = app.photo
    ? `<img src="${app.photo}" style="width:100%;height:100%;object-fit:cover;" onerror="this.parentNode.innerHTML='ছবি'">`
    : 'ছবি';

  const line = (label, val, minW) =>
    `<span style="white-space:nowrap;">${label}</span> <span style="display:inline-block;min-width:${minW||'120px'};border-bottom:1px dotted #333;padding:0 4px 1px;font-weight:600;">${val || '&nbsp;'}</span>`;

  const html = `
<div style="border:3px double #222;padding:12px 14px;font-family:'SolaimanLipi','Hind Siliguri',Arial,sans-serif;font-size:13px;color:#111;max-width:720px;margin:0 auto;position:relative;">
  <!-- হেডার -->
  <div style="display:flex;align-items:flex-start;gap:8px;margin-bottom:6px;">
    <div style="flex-shrink:0;">${logoHtml}</div>
    <div style="flex:1;text-align:center;">
      <div style="font-size:20px;font-weight:800;letter-spacing:0.5px;margin:0;">${mName}</div>
      ${mAddr ? `<div style="font-size:12px;margin-top:2px;">${mAddr}</div>` : ''}
      ${mMobile ? `<div style="font-size:12px;">মোবাইল: ${mMobile}</div>` : ''}
    </div>
    <div style="width:70px;height:85px;border:1.5px solid #222;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:11px;color:#666;overflow:hidden;">
      ${photoBox}
    </div>
  </div>

  <!-- শিরোনাম ব্যানার -->
  <div style="text-align:center;margin:8px 0 10px;">
    <span style="display:inline-block;border:2px solid #222;border-radius:20px;padding:3px 22px;font-weight:800;font-size:15px;letter-spacing:1px;">
      ✦ ভর্তির আবেদনপত্র ✦
    </span>
  </div>

  <!-- ক্রমিক + তারিখ -->
  <div style="display:flex;justify-content:space-between;margin-bottom:8px;font-size:12.5px;">
    <div>ক্রমিক নং (${studentType}) : <span style="display:inline-block;min-width:80px;border-bottom:1px solid #333;font-weight:600;">${app.finalRoll != null ? toBengaliNumber(app.finalRoll) : '&nbsp;'}</span></div>
    <div>তারিখ : <span style="display:inline-block;min-width:100px;border-bottom:1px solid #333;font-weight:600;">${submitDate || '&nbsp;'}</span></div>
  </div>

  <!-- আবেদন লেখা -->
  <div style="font-size:12px;line-height:1.55;text-align:justify;margin-bottom:10px;padding:4px 0;">
    <b>সম্মানিত প্রধান শিক্ষক মহোদয়,</b><br>
    আসসালামু আলাইকুম ওয়ারহমাতুল্লাহি ওয়াবারাকাতুহু। মুহতারাম,<br>
    যথাবিহীত সম্মানপূর্বক নিবেদন এই যে, আপনার পরিচালনাধীন <b>${mName}</b> সমুদয় আইন-কানুন, নিয়ম-শৃঙ্খলা মেনে চলার অঙ্গীকার পূর্বক ভর্তির আবেদন করছি। অতএব, অনুগ্রহপূর্বক ভর্তির সুযোগদানে আপনার সু-মর্জি কামনা করছি।
  </div>

  <!-- ব্যক্তিগত তথ্য -->
  <div style="text-align:center;margin:10px 0 6px;">
    <span style="display:inline-block;border:1.5px solid #222;border-radius:14px;padding:2px 16px;font-weight:700;font-size:13px;">✦ ব্যক্তিগত তথ্য ✦</span>
  </div>
  <div style="line-height:2;font-size:13px;">
    <div>${line('আবেদনকারীর নাম', app.name, '180px')} &nbsp; ${line('পিতার নাম', app.fatherName, '160px')}</div>
    <div>${line('মাতার নাম', app.motherName, '160px')} &nbsp; ${line('জন্ম তারিখ', dobText, '110px')} &nbsp; ${line('লিঙ্গ', (app.gender==='male'?'পুরুষ':app.gender==='female'?'মহিলা':(app.gender||'')), '70px')}</div>
    <div>${line('জন্ম নিবন্ধন', app.birthReg, '140px')} &nbsp; ${line('ইমেইল', app.email, '180px')}</div>
    <div>${line('স্থায়ী ঠিকানা', app.address, '420px')}</div>
    <div>${line('অভিভাবকের মোবাইল', app.parentMobile ? toBengaliNumber(app.parentMobile) : '', '120px')} &nbsp; ${line('মোবাইল', app.mobile ? toBengaliNumber(app.mobile) : '', '120px')}</div>
  </div>

  <!-- শিক্ষাগত তথ্য -->
  <div style="text-align:center;margin:12px 0 6px;">
    <span style="display:inline-block;border:1.5px solid #222;border-radius:14px;padding:2px 16px;font-weight:700;font-size:13px;">✦ শিক্ষাগত তথ্য ✦</span>
  </div>
  <div style="line-height:2;font-size:13px;">
    <div>${line('যে শ্রেণীতে ভর্তি হতে ইচ্ছুক', className, '200px')}</div>
    <div>${line('নতুন / পুরাতন', studentType, '100px')} &nbsp; ${line('বিশেষ শ্রেণী', app.category==='orphan'?'এতিম':app.category==='poor'?'গরীব':'সাধারণ', '100px')}</div>
  </div>

  <!-- অফিসকর্তৃক পূরণীয় -->
  <div style="text-align:center;margin:12px 0 6px;">
    <span style="display:inline-block;border:1.5px solid #222;border-radius:14px;padding:2px 16px;font-weight:700;font-size:13px;">✦ অফিসকর্তৃক পূরণীয় ✦</span>
  </div>
  <div style="line-height:2;font-size:13px;">
    <div>${line('ভর্তি ফি', (app.admissionFee != null ? toBengaliNumber(app.admissionFee)+' ৳' : ''), '90px')}
      &nbsp; ${line('মাসিক বেতন', (app.monthlyFee != null ? toBengaliNumber(app.monthlyFee)+' ৳' : ''), '90px')}
      &nbsp; ${line('আদায়কৃত টাকা', (app.status==='approved' && app.admissionFee != null ? toBengaliNumber(app.admissionFee)+' ৳' : ''), '90px')}</div>
  </div>

  <!-- স্বাক্ষর -->
  <div style="display:flex;justify-content:space-between;margin-top:36px;padding:0 8px;font-size:12.5px;">
    <div style="width:38%;text-align:center;border-top:1px solid #000;padding-top:4px;">অভিভাবকের স্বাক্ষর</div>
    <div style="width:38%;text-align:center;border-top:1px solid #000;padding-top:4px;">পরিচালক / কর্তৃপক্ষের স্বাক্ষর</div>
  </div>

  <div style="margin-top:14px;font-size:10.5px;line-height:1.45;text-align:justify;border-top:1px dashed #999;padding-top:6px;color:#333;">
    বিজ্ঞপ্তি: আইন-শৃঙ্খলা, নিয়ম-নীতি ও আহলে সুন্নাত ওয়াল জামায়াতের আকীদা বিরোধী এবং শরীয়ত পরিপন্থী কোনো প্রকার আচার-আচরণ পরিলক্ষিত হলে যে কোনো শাস্তি বা বহিষ্কার করার অধিকার কর্তৃপক্ষ রাখে।
  </div>
</div>`;

  admShowPrint(html, 'ভর্তির আবেদনপত্র — ' + (app.name || ''));
}

function printAdmissionOverallSummary() {
  const apps = _admAppsCache || [];
  const total = apps.length;
  const pending = apps.filter(a => a.status === 'pending').length;
  const approved = apps.filter(a => a.status === 'approved').length;
  const rejected = apps.filter(a => a.status === 'rejected').length;
  const totalFee = apps.filter(a => a.status === 'approved').reduce((s, a) => s + (a.admissionFee || 0), 0);
  const byClass = {};
  apps.forEach(a => {
    const n = (typeof getClassNameById === 'function' ? getClassNameById(a.appliedClassId) : a.appliedClassId) || 'অজানা';
    if (!byClass[n]) byClass[n] = { total: 0, pending: 0, approved: 0, fee: 0 };
    byClass[n].total++;
    if (a.status === 'pending') byClass[n].pending++;
    if (a.status === 'approved') { byClass[n].approved++; byClass[n].fee += (a.admissionFee || 0); }
  });
  const classRows = Object.entries(byClass).map(([k, v]) =>
    `<tr><td style="border:1px solid #ccc;padding:6px;">${k}</td>
     <td style="border:1px solid #ccc;padding:6px;text-align:center;">${toBengaliNumber(v.total)}</td>
     <td style="border:1px solid #ccc;padding:6px;text-align:center;">${toBengaliNumber(v.pending)}</td>
     <td style="border:1px solid #ccc;padding:6px;text-align:center;">${toBengaliNumber(v.approved)}</td>
     <td style="border:1px solid #ccc;padding:6px;text-align:right;">${toBengaliNumber(v.fee)} ৳</td></tr>`
  ).join('');

  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>ভর্তি সামারি</title>
    <style>body{font-family:Arial,sans-serif;padding:16px;max-width:700px;margin:0 auto;}
    table{width:100%;border-collapse:collapse;font-size:13px;} th{background:#1a5e1a;color:#fff;padding:8px;}
    @media print{body{padding:8px;}}</style></head><body>
    <h2 style="text-align:center;color:#1a5e1a;margin:0;">${typeof currentMadrasaName!=='undefined'?currentMadrasaName:'মাদ্রাসা'}</h2>
    <p style="text-align:center;color:#666;margin:4px 0 14px;">ভর্তি আবেদন সামারি — সাল: ${toBengaliNumber(typeof currentYear!=='undefined'?currentYear:'')}</p>
    <div style="display:flex;gap:10px;margin-bottom:14px;flex-wrap:wrap;">
      <div style="flex:1;min-width:100px;background:#eef;padding:10px;border-radius:8px;text-align:center;"><b>${toBengaliNumber(total)}</b><br><small>মোট</small></div>
      <div style="flex:1;min-width:100px;background:#fef5e7;padding:10px;border-radius:8px;text-align:center;"><b>${toBengaliNumber(pending)}</b><br><small>পেন্ডিং</small></div>
      <div style="flex:1;min-width:100px;background:#eafaf1;padding:10px;border-radius:8px;text-align:center;"><b>${toBengaliNumber(approved)}</b><br><small>অনুমোদিত</small></div>
      <div style="flex:1;min-width:100px;background:#fdecea;padding:10px;border-radius:8px;text-align:center;"><b>${toBengaliNumber(rejected)}</b><br><small>বাতিল</small></div>
      <div style="flex:1;min-width:100px;background:#eaf2f8;padding:10px;border-radius:8px;text-align:center;"><b>${toBengaliNumber(totalFee)} ৳</b><br><small>মোট ফি</small></div>
    </div>
    <table><thead><tr><th>ক্লাস</th><th>মোট</th><th>পেন্ডিং</th><th>অনুমোদিত</th><th>ফি</th></tr></thead>
    <tbody>${classRows || '<tr><td colspan="5" style="text-align:center;padding:12px;">কোনো ডাটা নেই</td></tr>'}</tbody></table>
    <div class="no-print" style="text-align:center;margin-top:20px;">
      <button onclick="window.print()" style="background:#1a5e1a;color:#fff;border:none;padding:12px 28px;border-radius:8px;font-size:15px;font-weight:bold;cursor:pointer;">🖨️ প্রিন্ট করুন</button>
      <button onclick="window.close()" style="background:#777;color:#fff;border:none;padding:12px 20px;border-radius:8px;font-size:15px;margin-left:8px;cursor:pointer;">বন্ধ</button>
    </div>
  </body></html>`);
  w.document.close();
}



