const $ = id => document.getElementById(id);
const STORAGE_KEY = 'momoDemoApps';
const DRAFT_KEY = 'momoLoanDraft';

const read = () => {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
};
const save = apps => localStorage.setItem(STORAGE_KEY, JSON.stringify(apps));
const readDraft = () => {
  try { return JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '{}') || {}; }
  catch { return {}; }
};
const saveDraft = value => {
  draft = value;
  sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
};
let draft = readDraft();

function money(n) {
  const value = Number(n);
  return Number.isFinite(value) && value > 0 ? 'UGX ' + value.toLocaleString('en-UG') : 'Not recorded';
}
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[c]));
}
function go(id) { location.hash = id; }

function showPage() {
  const id = location.hash.replace('#', '') || 'home';
  document.querySelectorAll('.page').forEach(p => p.classList.toggle('active', p.id === id));
  if (id === 'employment') renderSummary();
  if (id === 'admin') renderAdmin();
  $('nav').classList.remove('open');
}
window.addEventListener('hashchange', showPage);
showPage();

$('menuBtn').onclick = () => $('nav').classList.toggle('open');
document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => go(b.dataset.go)));

function updateEstimate() {
  const amount = Number($('heroSlider').value);
  $('heroAmount').textContent = money(amount);
  $('heroMonthly').textContent = 'UGX ' + Math.round(amount * 1.10 / 12).toLocaleString('en-UG');
}
$('heroSlider').addEventListener('input', updateEstimate);
updateEstimate();

$('loanForm').addEventListener('submit', e => {
  e.preventDefault();
  const next = {
    ...draft,
    type: $('loanType').value,
    amount: Number($('loanAmount').value),
    term: Number($('term').value),
    purpose: $('purpose').value
  };
  if (!Number.isFinite(next.amount) || next.amount < 100000 || next.amount > 5000000) {
    alert('Choose an amount from UGX 100,000 to UGX 5,000,000.');
    return;
  }
  saveDraft(next);
  go('personal');
});

$('personalForm').addEventListener('submit', e => {
  e.preventDefault();
  const next = {
    ...draft,
    first: $('firstName').value.trim(),
    last: $('lastName').value.trim(),
    email: $('email').value.trim(),
    phone: $('phone').value.trim()
  };
  if (!/^[0-9]{9}$/.test(next.phone)) {
    alert('Enter a 9-digit Uganda mobile number after +256.');
    return;
  }
  saveDraft(next);
  go('employment');
});

function renderSummary() {
  const amount = Number(draft.amount || 0);
  const term = Number(draft.term || 0);
  const monthly = amount > 0 && term > 0 ? Math.round(amount * 1.10 / term) : 0;
  $('summary').innerHTML = `
    <h3>Application summary</h3>
    <div class="summary-row"><span>Applicant</span><strong>${esc((draft.first || '') + ' ' + (draft.last || ''))}</strong></div>
    <div class="summary-row"><span>Phone</span><strong>+256 ${esc(draft.phone || '')}</strong></div>
    <div class="summary-row"><span>Loan type</span><strong>${esc(draft.type || 'Not selected')}</strong></div>
    <div class="summary-row"><span>Amount</span><strong>${money(draft.amount)}</strong></div>
    <div class="summary-row"><span>Term</span><strong>${term > 0 ? term + ' months' : 'Not recorded'}</strong></div>
    <div class="summary-row"><span>Illustrative monthly estimate</span><strong>${monthly > 0 ? money(monthly) : 'Not available'}</strong></div>
    <p class="micro">Illustrative calculation only. This is not a credit offer or repayment quote.</p>`;
}

$('employmentForm').addEventListener('submit', e => {
  e.preventDefault();
  const amount = Number(draft.amount || 0);
  const term = Number(draft.term || 0);
  if (!amount || !term || !draft.first || !draft.last || !draft.phone) {
    alert('Please complete the loan and personal information steps first.');
    go(!amount || !term ? 'apply' : 'personal');
    return;
  }
  const app = {
    ...draft,
    status: 'Saved locally',
    employment: $('employmentStatus').value,
    income: Number($('income').value || 0),
    id: 'APP-' + Math.random().toString(36).slice(2, 10).toUpperCase(),
    created: new Date().toISOString()
  };
  const apps = read();
  apps.unshift(app);
  save(apps);
  $('submittedId').textContent = app.id;
  $('trackId').value = app.id;
  sessionStorage.removeItem(DRAFT_KEY);
  draft = {};
  go('submitted');
});

function normalizeApp(a) {
  const amount = a.amount ?? a.loanAmount ?? a.loan_amount ?? null;
  const term = a.term ?? a.repaymentPeriod ?? a.repayment_period ?? a.duration ?? null;
  return { ...a, amount, term };
}
$('trackForm').addEventListener('submit', e => {
  e.preventDefault();
  const id = $('trackId').value.trim().toUpperCase();
  const app = read().map(normalizeApp).find(a => a.id === id);
  const box = $('trackResult');
  box.classList.remove('hidden');
  box.innerHTML = app ? `
    <h3>${esc(app.id)}</h3>
    <p><strong>${esc((app.first || '') + ' ' + (app.last || ''))}</strong> · ${money(app.amount)}</p>
    <p>Repayment period: ${Number(app.term) > 0 ? esc(app.term) + ' months' : 'Not recorded on this older application'}</p>
    <p class="status-pill">Status: ${esc(app.status || 'Saved locally')}</p>
    <p class="micro">This record is stored in this browser only. It has not been sent to a lender.</p>`
    : '<h3>Application not found</h3><p>Check the reference ID and try again in the same browser where it was created.</p>';
});

function renderAdmin() {
  const apps = read().map(normalizeApp);
  $('appCount').textContent = apps.length + (apps.length === 1 ? ' application' : ' applications');
  $('adminList').innerHTML = apps.length ? apps.map(a => `
    <article class="admin-item">
      <div>
        <h3>${esc((a.first || '') + ' ' + (a.last || ''))} <span class="micro">(${esc(a.id)})</span></h3>
        <p>+256 ${esc(a.phone || '')} · ${money(a.amount)} · ${Number(a.term) > 0 ? esc(a.term) + ' months' : 'Term not recorded'}</p>
        <p>${esc(a.type || '')} · ${esc(a.purpose || '')} · ${a.created ? new Date(a.created).toLocaleString() : ''}</p>
        <p>Status: <strong>${esc(a.status || 'Saved locally')}</strong></p>
      </div>
      <div class="admin-actions">
        <select data-status="${esc(a.id)}" aria-label="Update local record status">
          <option ${a.status === 'Saved locally' ? 'selected' : ''}>Saved locally</option>
          <option ${a.status === 'Reviewed locally' ? 'selected' : ''}>Reviewed locally</option>
          <option ${a.status === 'Closed' ? 'selected' : ''}>Closed</option>
        </select>
      </div>
    </article>`).join('') : '<div class="empty">No saved applications yet. Start from the Apply page.</div>';

  document.querySelectorAll('[data-status]').forEach(select => {
    select.onchange = () => {
      const list = read();
      const app = list.find(item => item.id === select.dataset.status);
      if (app) { app.status = select.value; save(list); renderAdmin(); }
    };
  });
}

$('clearBtn').onclick = () => {
  if (confirm('Clear all application records stored in this browser?')) {
    save([]);
    renderAdmin();
  }
};
$('exportBtn').onclick = () => {
  const apps = read().map(normalizeApp);
  const cols = ['id','first','last','phone','type','amount','term','purpose','employment','income','status','created'];
  const csv = [cols.join(','), ...apps.map(a => cols.map(k => '"' + String(a[k] ?? '').replace(/"/g, '""') + '"').join(','))].join('\n');
  const url = URL.createObjectURL(new Blob([csv], {type:'text/csv'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'application-records.csv';
  link.click();
  URL.revokeObjectURL(url);
};
