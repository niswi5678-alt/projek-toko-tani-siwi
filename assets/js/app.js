/* =========================================================
   🌾 TOKO PERTANIAN - SINGLE FILE APP (ULTIMATE VERSION)
   =========================================================
   Fitur:
   - Auth (Login/Logout)
   - Dashboard Interaktif
   - Master Data (Produk, Supplier, Pelanggan)
   - Transaksi (Penjualan, Pembelian, Pengeluaran)
   - Pelunasan (Bayar Utang & Terima Piutang)
   - Auto Jurnal (Double-Entry Accounting)
   - Laporan (Neraca Saldo)
   ========================================================= */

/* =========================================================
   1. CONFIG & SUPABASE (GANTI DENGAN MILIK ANDA)
   ========================================================= */
const CONFIG = {
    SUPABASE_URL: 'https://jimqxohtqibkquszoknk.supabase.co', 
    SUPABASE_ANON_KEY: 'sb_publishable_TijMAeA7R6ANpgf75bWmEQ_8VaFm_7x' 
};

const ACCOUNT_CODES = {
    KAS: '1000', BANK: '1010', PIUTANG: '1100', PERSEDIAAN: '1200',
    UTANG: '2000', MODAL: '3000', PENJUALAN: '4000', HPP: '5000',
    BEBAN_LAIN: '6099'
};

const sb = window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY);

/* =========================================================
   2. UTILITIES
   ========================================================= */
function formatCurrency(v) {
    const n = Number(v) || 0;
    return 'Rp ' + n.toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

function formatDate(d) {
    if (!d) return '-';
    return new Date(d).toLocaleDateString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric'
    });
}

function generateNumber(prefix) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const r = Math.floor(Math.random() * 9000 + 1000);
    return `${prefix}-${y}${m}${d}-${r}`;
}

function escapeHtml(s) {
    if (!s) return '';
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;')
        .replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function showToast(msg, type = 'info', duration = 3000) {
    const c = document.getElementById('toastContainer');
    if (!c) { alert(msg); return; }
    const t = document.createElement('div');
    t.className = `toast ${type}`;
    t.textContent = msg;
    c.appendChild(t);
    setTimeout(() => {
        t.style.opacity = '0';
        t.style.transform = 'translateX(400px)';
        setTimeout(() => t.remove(), 300);
    }, duration);
}

function setLoading(btn, loading, originalText) {
    if (!btn) return;
    if (loading) {
        btn.dataset.original = btn.textContent;
        btn.disabled = true;
        btn.innerHTML = '<span class="loading"></span> Memproses...';
    } else {
        btn.disabled = false;
        btn.textContent = originalText || btn.dataset.original || 'Simpan';
    }
}

function getCurrentUser() {
    try { return JSON.parse(localStorage.getItem('current-user') || '{}'); }
    catch { return {}; }
}

/* =========================================================
   3. STATE
   ========================================================= */
const State = {
    currentPage: 'dashboard',
    products: [],
    customers: [],
    suppliers: [],
    saleItems: [],
    purchaseItems: []
};

/* =========================================================
   4. ROUTER
   ========================================================= */
const PAGES = {
    dashboard: { title: 'Dashboard', render: renderDashboard },
    products:  { title: 'Produk', render: renderProducts },
    suppliers: { title: 'Supplier', render: renderSuppliers },
    customers: { title: 'Pelanggan', render: renderCustomers },
    purchases: { title: 'Pembelian', render: renderPurchases },
    sales:     { title: 'Penjualan', render: renderSales },
    expenses:  { title: 'Pengeluaran', render: renderExpenses },
    journal:   { title: 'Jurnal Umum', render: renderJournal },
    reports:   { title: 'Laporan', render: renderReports }
};

async function showPage(page) {
    if (!PAGES[page]) page = 'dashboard';
    State.currentPage = page;

    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
        el.classList.toggle('active', el.dataset.page === page);
    });

    document.getElementById('pageTitle').textContent = PAGES[page].title;
    document.getElementById('pageContent').innerHTML = '<div class="card"><p class="text-muted">Memuat...</p></div>';

    try {
        await PAGES[page].render();
    } catch (err) {
        console.error(err);
        document.getElementById('pageContent').innerHTML =
            `<div class="card"><p class="text-red">Error: ${escapeHtml(err.message)}</p></div>`;
    }

    if (window.innerWidth <= 900) {
        document.getElementById('sidebar').classList.remove('open');
    }
}

/* =========================================================
   5. AUTH
   ========================================================= */
document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const errEl = document.getElementById('errorMsg');
    const btn = document.getElementById('loginBtn');
    if(errEl) errEl.classList.remove('show');
    setLoading(btn, true);

    try {
        const { data, error } = await sb.auth.signInWithPassword({
            email: document.getElementById('email').value.trim(),
            password: document.getElementById('password').value
        });
        if (error) throw error;

        localStorage.setItem('current-user', JSON.stringify({
            id: data.user.id,
            email: data.user.email,
            name: data.user.user_metadata?.full_name || data.user.email
        }));

        showToast('Login berhasil!', 'success');
        await initApp();
    } catch (err) {
        if(errEl) {
            errEl.textContent = err.message || 'Login gagal';
            errEl.classList.add('show');
        } else {
            alert('Login Gagal: ' + err.message);
        }
        setLoading(btn, false, 'Masuk');
    }
});

const logoutBtn = document.getElementById('logoutBtn');
if(logoutBtn) {
    logoutBtn.addEventListener('click', async (e) => {
        e.preventDefault();
        await sb.auth.signOut();
        localStorage.removeItem('current-user');
        location.reload();
    });
}

async function initApp() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) {
        document.getElementById('loginPage').classList.remove('hidden');
        document.getElementById('appLayout').classList.add('hidden');
        return;
    }

    const user = getCurrentUser();
    if(document.getElementById('userName')) {
        document.getElementById('userName').textContent = user.name || user.email;
        document.getElementById('userEmail').textContent = user.email;
        document.getElementById('avatarInitial').textContent =
            (user.name || user.email || 'A').charAt(0).toUpperCase();
    }

    document.getElementById('loginPage').classList.add('hidden');
    document.getElementById('appLayout').classList.remove('hidden');

    document.querySelectorAll('.nav-item[data-page]').forEach(el => {
        el.addEventListener('click', (e) => {
            e.preventDefault();
            showPage(el.dataset.page);
        });
    });

    showPage('dashboard');
}

/* =========================================================
   6. MODAL GENERIC
   ========================================================= */
let modalSubmitHandler = null;

function openModal(title, bodyHtml, onSubmit, saveText = 'Simpan') {
    document.getElementById('modalTitle').textContent = title;
    document.getElementById('modalBody').innerHTML = bodyHtml;
    document.getElementById('modalSaveBtn').textContent = saveText;
    document.getElementById('modal').classList.add('active');
    modalSubmitHandler = onSubmit;
}

function closeModal() {
    document.getElementById('modal').classList.remove('active');
    modalSubmitHandler = null;
}

document.getElementById('modalForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!modalSubmitHandler) return;
    const btn = document.getElementById('modalSaveBtn');
    setLoading(btn, true);
    try {
        await modalSubmitHandler();
    } catch (err) {
        showToast('Gagal: ' + err.message, 'error');
    } finally {
        setLoading(btn, false);
    }
});

/* =========================================================
   7. PAGE: DASHBOARD
   ========================================================= */
async function renderDashboard() {
    const today = new Date().toISOString().split('T')[0];
    const { data: salesToday } = await sb.from('sales').select('total_amount').eq('sale_date', today);
    const { data: products } = await sb.from('products').select('stock, min_stock');
    const { data: receivables } = await sb.from('sales').select('total_amount, paid_amount').in('status', ['unpaid','partial']);
    const { data: payables } = await sb.from('purchases').select('total_amount, paid_amount').in('status', ['unpaid','partial']);

    const totalSales = (salesToday || []).reduce((s, x) => s + Number(x.total_amount), 0);
    const lowStock = (products || []).filter(p => Number(p.stock) <= Number(p.min_stock)).length;
    const totalRecv = (receivables || []).reduce((s, x) => s + (Number(x.total_amount) - Number(x.paid_amount)), 0);
    const totalPay = (payables || []).reduce((s, x) => s + (Number(x.total_amount) - Number(x.paid_amount)), 0);

    const days = [];
    for (let i = 6; i >= 0; i--) {
        const d = new Date(); d.setDate(d.getDate() - i);
        days.push(d.toISOString().split('T')[0]);
    }
    const { data: chartSales } = await sb.from('sales').select('sale_date, total_amount').in('sale_date', days);
    const totals = {}; days.forEach(d => totals[d] = 0);
    (chartSales || []).forEach(s => totals[s.sale_date] = (totals[s.sale_date] || 0) + Number(s.total_amount));
    const max = Math.max(...Object.values(totals), 1);

    const { data: recentJ } = await sb.from('journal_entries')
        .select('entry_number, entry_date, description, journal_lines(debit, credit)')
        .order('entry_date', { ascending: false }).limit(5);

    document.getElementById('pageContent').innerHTML = `
        <div class="accounting-flow">
            <div class="flow-step active">1. Transaksi</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">2. Jurnal Otomatis</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">3. Buku Besar</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">4. Laporan</div>
        </div>

        <div class="stats-grid">
            <div class="stat-card">
                <div class="stat-label">Penjualan Hari Ini</div>
                <div class="stat-value">${formatCurrency(totalSales)}</div>
                <div class="stat-desc">${(salesToday||[]).length} transaksi</div>
            </div>
            <div class="stat-card info">
                <div class="stat-label">Total Produk</div>
                <div class="stat-value">${(products||[]).length}</div>
                <div class="stat-desc">${lowStock} stok menipis</div>
            </div>
            <div class="stat-card warning">
                <div class="stat-label">Piutang</div>
                <div class="stat-value">${formatCurrency(totalRecv)}</div>
                <div class="stat-desc">Belum dibayar</div>
            </div>
            <div class="stat-card danger">
                <div class="stat-label">Utang Supplier</div>
                <div class="stat-value">${formatCurrency(totalPay)}</div>
                <div class="stat-desc">Belum dibayar</div>
            </div>
        </div>

        <div style="display:grid; grid-template-columns: 2fr 1fr; gap:16px; margin-bottom:24px;">
            <div class="card">
                <div class="card-header"><h3 class="card-title">Penjualan 7 Hari Terakhir</h3></div>
                <div class="chart-container">
                    ${days.map(d => {
                        const h = (totals[d] / max) * 100;
                        const label = new Date(d).toLocaleDateString('id-ID', { day:'2-digit', month:'short' });
                        return `<div class="bar" style="height:${Math.max(h,2)}%">
                            <span class="bar-value">${totals[d]>0?formatCurrency(totals[d]).replace('Rp ',''):''}</span>
                            <span class="bar-label">${label}</span>
                        </div>`;
                    }).join('')}
                </div>
            </div>
            <div class="card">
                <div class="card-header"><h3 class="card-title">Aksi Cepat</h3></div>
                <div class="quick-actions">
                    <a href="#" class="quick-action" onclick="showPage('sales');return false;">
                        <span class="icon">💰</span> Penjualan
                    </a>
                    <a href="#" class="quick-action" onclick="showPage('purchases');return false;">
                        <span class="icon">🛒</span> Pembelian
                    </a>
                    <a href="#" class="quick-action" onclick="showPage('expenses');return false;">
                        <span class="icon">💸</span> Pengeluaran
                    </a>
                    <a href="#" class="quick-action" onclick="showPage('reports');return false;">
                        <span class="icon">📈</span> Laporan
                    </a>
                </div>
            </div>
        </div>

        <div class="card">
            <div class="card-header">
                <h3 class="card-title">Transaksi Terbaru</h3>
                <a href="#" class="btn btn-secondary btn-sm" onclick="showPage('journal');return false;">Lihat Jurnal</a>
            </div>
            <div class="table-wrapper">
                <table>
                    <thead><tr>
                        <th>No. Jurnal</th><th>Tanggal</th><th>Deskripsi</th>
                        <th class="text-right">Debit</th><th class="text-right">Kredit</th>
                    </tr></thead>
                    <tbody>
                        ${(!recentJ || recentJ.length === 0)
                            ? '<tr><td colspan="5" class="text-center text-muted">Belum ada jurnal</td></tr>'
                            : recentJ.map(j => {
                                const td = j.journal_lines.reduce((s,l)=>s+Number(l.debit),0);
                                const tc = j.journal_lines.reduce((s,l)=>s+Number(l.credit),0);
                                return `<tr>
                                    <td><strong>${escapeHtml(j.entry_number)}</strong></td>
                                    <td>${formatDate(j.entry_date)}</td>
                                    <td>${escapeHtml(j.description)}</td>
                                    <td class="text-right">${formatCurrency(td)}</td>
                                    <td class="text-right">${formatCurrency(tc)}</td>
                                </tr>`;
                            }).join('')
                        }
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

/* =========================================================
   8. PAGE: PRODUCTS
   ========================================================= */
async function renderProducts() {
    const { data, error } = await sb.from('products').select('*').order('name');
    if (error) throw error;
    State.products = data || [];

    document.getElementById('pageContent').innerHTML = `
        <div class="flex-between mb-3">
            <span class="text-muted">${State.products.length} produk</span>
            <button class="btn btn-primary" onclick="openProductModal()">+ Tambah Produk</button>
        </div>
        <div class="card">
            <div class="table-wrapper">
                <table>
                    <thead><tr>
                        <th>SKU</th><th>Nama</th><th>Kategori</th><th>Satuan</th>
                        <th class="text-right">Harga Beli</th>
                        <th class="text-right">Harga Jual</th>
                        <th class="text-right">Stok</th>
                        <th class="text-center">Aksi</th>
                    </tr></thead>
                    <tbody>
                        ${State.products.length === 0
                            ? '<tr><td colspan="8" class="text-center text-muted">Belum ada produk</td></tr>'
                            : State.products.map(p => {
                                const low = Number(p.stock) <= Number(p.min_stock);
                                return `<tr>
                                    <td><strong>${escapeHtml(p.sku)}</strong></td>
                                    <td>${escapeHtml(p.name)}</td>
                                    <td>${escapeHtml(p.category || '-')}</td>
                                    <td>${escapeHtml(p.unit)}</td>
                                    <td class="text-right">${formatCurrency(p.buy_price)}</td>
                                    <td class="text-right">${formatCurrency(p.sell_price)}</td>
                                    <td class="text-right">
                                        <span class="badge badge-${low?'danger':'success'}">${p.stock} ${p.unit}</span>
                                    </td>
                                    <td class="text-center">
                                        <button class="btn btn-sm btn-secondary" onclick='openProductModal(${JSON.stringify(p).replace(/'/g,"&apos;")})'>Edit</button>
                                        <button class="btn btn-sm btn-danger" onclick="deleteProduct('${p.id}')">Hapus</button>
                                    </td>
                                </tr>`;
                            }).join('')
                        }
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function openProductModal(p = null) {
    openModal(p ? 'Edit Produk' : 'Tambah Produk', `
        <input type="hidden" id="f_id" value="${p?.id || ''}">
        <div class="form-row">
            <div class="form-group">
                <label class="form-label">SKU *</label>
                <input type="text" class="form-control" id="f_sku" value="${p?.sku||''}" required>
            </div>
            <div class="form-group">
                <label class="form-label">Nama *</label>
                <input type="text" class="form-control" id="f_name" value="${p?.name||''}" required>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label class="form-label">Kategori</label>
                <input type="text" class="form-control" id="f_category" value="${p?.category||''}">
            </div>
            <div class="form-group">
                <label class="form-label">Satuan</label>
                <select class="form-control" id="f_unit">
                    ${['pcs','kg','liter','karung','botol'].map(u =>
                        `<option value="${u}" ${p?.unit===u?'selected':''}>${u}</option>`).join('')}
                </select>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label class="form-label">Harga Beli *</label>
                <input type="number" class="form-control" id="f_buy" value="${p?.buy_price||0}" min="0" required>
            </div>
            <div class="form-group">
                <label class="form-label">Harga Jual *</label>
                <input type="number" class="form-control" id="f_sell" value="${p?.sell_price||0}" min="0" required>
            </div>
        </div>
        <div class="form-row">
            <div class="form-group">
                <label class="form-label">Stok</label>
                <input type="number" class="form-control" id="f_stock" value="${p?.stock||0}" min="0">
            </div>
            <div class="form-group">
                <label class="form-label">Min. Stok</label>
                <input type="number" class="form-control" id="f_minstock" value="${p?.min_stock||0}" min="0">
            </div>
        </div>
    `, async () => {
        const payload = {
            sku: document.getElementById('f_sku').value.trim(),
            name: document.getElementById('f_name').value.trim(),
            category: document.getElementById('f_category').value.trim() || null,
            unit: document.getElementById('f_unit').value,
            buy_price: Number(document.getElementById('f_buy').value),
            sell_price: Number(document.getElementById('f_sell').value),
            stock: Number(document.getElementById('f_stock').value),
            min_stock: Number(document.getElementById('f_minstock').value)
        };
        const id = document.getElementById('f_id').value;
        const { error } = id
            ? await sb.from('products').update(payload).eq('id', id)
            : await sb.from('products').insert(payload);
        if (error) throw error;
        showToast('Produk tersimpan', 'success');
        closeModal();
        await renderProducts();
    });
}

async function deleteProduct(id) {
    if (!confirm('Hapus produk ini?')) return;
    const { error } = await sb.from('products').delete().eq('id', id);
    if (error) return showToast('Gagal: ' + error.message, 'error');
    showToast('Terhapus', 'success');
    await renderProducts();
}

/* =========================================================
   9. PAGE: SUPPLIERS & CUSTOMERS
   ========================================================= */
async function renderSuppliers() {
    const { data } = await sb.from('suppliers').select('*').order('name');
    State.suppliers = data || [];
    renderSimpleMaster('suppliers', 'Supplier', State.suppliers);
}

async function renderCustomers() {
    const { data } = await sb.from('customers').select('*').order('name');
    State.customers = data || [];
    renderSimpleMaster('customers', 'Pelanggan', State.customers);
}

function renderSimpleMaster(table, label, items) {
    document.getElementById('pageContent').innerHTML = `
        <div class="flex-between mb-3">
            <span class="text-muted">${items.length} ${label.toLowerCase()}</span>
            <button class="btn btn-primary" onclick="openMasterModal('${table}')">+ Tambah ${label}</button>
        </div>
        <div class="card">
            <div class="table-wrapper">
                <table>
                    <thead><tr>
                        <th>Nama</th><th>Telepon</th><th>Alamat</th><th class="text-center">Aksi</th>
                    </tr></thead>
                    <tbody>
                        ${items.length === 0
                            ? `<tr><td colspan="4" class="text-center text-muted">Belum ada ${label.toLowerCase()}</td></tr>`
                            : items.map(i => `<tr>
                                <td><strong>${escapeHtml(i.name)}</strong></td>
                                <td>${escapeHtml(i.phone||'-')}</td>
                                <td>${escapeHtml(i.address||'-')}</td>
                                <td class="text-center">
                                    <button class="btn btn-sm btn-secondary" onclick='openMasterModal("${table}", ${JSON.stringify(i).replace(/'/g,"&apos;")})'>Edit</button>
                                    <button class="btn btn-sm btn-danger" onclick="deleteMaster('${table}','${i.id}')">Hapus</button>
                                </td>
                            </tr>`).join('')
                        }
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

function openMasterModal(table, item = null) {
    const label = table === 'suppliers' ? 'Supplier' : 'Pelanggan';
    openModal(item ? `Edit ${label}` : `Tambah ${label}`, `
        <input type="hidden" id="m_id" value="${item?.id||''}">
        <div class="form-group">
            <label class="form-label">Nama *</label>
            <input type="text" class="form-control" id="m_name" value="${item?.name||''}" required>
        </div>
        <div class="form-group">
            <label class="form-label">Telepon</label>
            <input type="text" class="form-control" id="m_phone" value="${item?.phone||''}">
        </div>
        <div class="form-group">
            <label class="form-label">Alamat</label>
            <input type="text" class="form-control" id="m_address" value="${item?.address||''}">
        </div>
    `, async () => {
        const payload = {
            name: document.getElementById('m_name').value.trim(),
            phone: document.getElementById('m_phone').value.trim() || null,
            address: document.getElementById('m_address').value.trim() || null
        };
        const id = document.getElementById('m_id').value;
        const { error } = id
            ? await sb.from(table).update(payload).eq('id', id)
            : await sb.from(table).insert(payload);
        if (error) throw error;
        showToast(`${label} tersimpan`, 'success');
        closeModal();
        await (table === 'suppliers' ? renderSuppliers() : renderCustomers());
    });
}

async function deleteMaster(table, id) {
    if (!confirm('Hapus data ini?')) return;
    const { error } = await sb.from(table).delete().eq('id', id);
    if (error) return showToast('Gagal: ' + error.message, 'error');
    showToast('Terhapus', 'success');
    await (table === 'suppliers' ? renderSuppliers() : renderCustomers());
}

/* =========================================================
   10. PAGE: SALES (PENJUALAN & PELUNASAN PIUTANG)
   ========================================================= */
async function renderSales() {
    const { data } = await sb.from('sales').select('*, customers(name)').order('created_at', { ascending: false }).limit(50);
    const sales = data || [];

    document.getElementById('pageContent').innerHTML = `
        <div class="accounting-flow mb-3">
            <div class="flow-step active">Input Penjualan</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">Auto Jurnal</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">Update Stok</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">Laporan</div>
        </div>
        <div class="flex-between mb-3">
            <span class="text-muted">${sales.length} transaksi</span>
            <button class="btn btn-primary" onclick="openSaleModal()">+ Penjualan Baru</button>
        </div>
        <div class="card">
            <div class="table-wrapper">
                <table>
                    <thead><tr>
                        <th>Invoice</th><th>Tanggal</th><th>Pelanggan</th>
                        <th class="text-right">Total</th><th class="text-right">Sisa</th><th>Status</th><th class="text-center">Aksi</th>
                    </tr></thead>
                    <tbody>
                        ${sales.length === 0
                            ? '<tr><td colspan="7" class="text-center text-muted">Belum ada penjualan</td></tr>'
                            : sales.map(s => {
                                const badge = s.status==='paid'?'success':s.status==='partial'?'warning':'danger';
                                const sisa = Number(s.total_amount) - Number(s.paid_amount);
                                return `<tr>
                                    <td><strong>${escapeHtml(s.invoice_number)}</strong></td>
                                    <td>${formatDate(s.sale_date)}</td>
                                    <td>${escapeHtml(s.customers?.name || 'Umum')}</td>
                                    <td class="text-right">${formatCurrency(s.total_amount)}</td>
                                    <td class="text-right text-red">${formatCurrency(sisa)}</td>
                                    <td><span class="badge badge-${badge}">${s.status}</span></td>
                                    <td class="text-center">
                                        ${sisa > 0 ? `<button class="btn btn-sm btn-primary" onclick="openPaymentModal('sale','${s.id}',${sisa},'${s.invoice_number}')">Terima Kas</button>` : '-'}
                                    </td>
                                </tr>`;
                            }).join('')
                        }
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

async function openSaleModal() {
    const [{ data: prods }, { data: custs }] = await Promise.all([
        sb.from('products').select('*').order('name'),
        sb.from('customers').select('*').order('name')
    ]);
    State.products = prods || [];
    State.customers = custs || [];
    State.saleItems = [{ product_id: '', qty: 1 }];

    openModal('Penjualan Baru', `
        <div class="form-row">
            <div class="form-group">
                <label class="form-label">Pelanggan</label>
                <select class="form-control" id="s_customer">
                    <option value="">-- Pelanggan Umum --</option>
                    ${State.customers.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">Tanggal *</label>
                <input type="date" class="form-control" id="s_date" value="${new Date().toISOString().split('T')[0]}" required>
            </div>
        </div>
        <div class="flex-between mb-3">
            <h4 style="font-size:14px;">Item Penjualan</h4>
            <button type="button" class="btn btn-secondary btn-sm" onclick="addSaleItemRow()">+ Item</button>
        </div>
        <div id="saleItemsContainer"></div>
        <div style="margin-top:16px; padding:16px; background:#f8faf8; border-radius:8px;">
            <div class="flex-between mb-3">
                <span>Total:</span>
                <strong id="saleTotal" style="font-size:18px; color:var(--primary);">Rp 0</strong>
            </div>
            <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Jumlah Dibayar</label>
                <input type="number" class="form-control" id="s_paid" value="0" min="0" oninput="updateSaleTotal()">
            </div>
        </div>
    `, async () => {
        await saveSale();
    }, 'Simpan & Buat Jurnal');

    renderSaleItemRows();
}

function renderSaleItemRows() {
    const c = document.getElementById('saleItemsContainer');
    c.innerHTML = State.saleItems.map((item, idx) => `
        <div class="form-row" style="margin-bottom:10px;">
            <div class="form-group" style="margin-bottom:0;">
                <select class="form-control" onchange="updateSaleItem(${idx},'product_id',this.value)">
                    <option value="">-- Pilih Produk --</option>
                    ${State.products.map(p => `<option value="${p.id}" ${item.product_id===p.id?'selected':''}>
                        ${escapeHtml(p.name)} (stok: ${p.stock})
                    </option>`).join('')}
                </select>
            </div>
            <div class="form-group" style="margin-bottom:0; display:flex; gap:6px;">
                <input type="number" class="form-control" placeholder="Qty" min="1" value="${item.qty}"
                       oninput="updateSaleItem(${idx},'qty',this.value)" style="max-width:100px;">
                <input type="text" class="form-control" readonly
                       value="${formatCurrency(getItemPrice(item))}" style="min-width:100px;">
                <button type="button" class="btn btn-danger btn-sm" onclick="removeSaleItemRow(${idx})">×</button>
            </div>
        </div>
    `).join('');
    updateSaleTotal();
}

function getItemPrice(item) {
    const p = State.products.find(x => x.id === item.product_id);
    return p ? Number(p.sell_price) * Number(item.qty) : 0;
}

function updateSaleItem(idx, field, value) {
    State.saleItems[idx][field] = field === 'qty' ? Number(value) : value;
    renderSaleItemRows();
}

function addSaleItemRow() {
    State.saleItems.push({ product_id: '', qty: 1 });
    renderSaleItemRows();
}

function removeSaleItemRow(idx) {
    State.saleItems.splice(idx, 1);
    if (State.saleItems.length === 0) State.saleItems.push({ product_id: '', qty: 1 });
    renderSaleItemRows();
}

function updateSaleTotal() {
    const total = State.saleItems.reduce((s, i) => s + getItemPrice(i), 0);
    document.getElementById('saleTotal').textContent = formatCurrency(total);
}

async function saveSale() {
    const items = State.saleItems.filter(i => i.product_id && i.qty > 0);
    if (items.length === 0) throw new Error('Tambahkan minimal 1 item');

    const totalAmount = items.reduce((s, i) => {
        const p = State.products.find(x => x.id === i.product_id);
        return s + (Number(p.sell_price) * i.qty);
    }, 0);
    const paid = Number(document.getElementById('s_paid').value) || 0;
    if (paid > totalAmount) throw new Error('Dibayar melebihi total');
    if (paid < 0) throw new Error('Dibayar tidak valid');

    const status = paid >= totalAmount ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
    const user = getCurrentUser();
    const inv = generateNumber('INV');

    const { data: sale, error: e1 } = await sb.from('sales').insert({
        invoice_number: inv,
        customer_id: document.getElementById('s_customer').value || null,
        user_id: user.id || null,
        total_amount: totalAmount,
        paid_amount: paid,
        status,
        sale_date: document.getElementById('s_date').value
    }).select().single();
    if (e1) throw e1;

    const itemRows = items.map(i => {
        const p = State.products.find(x => x.id === i.product_id);
        return {
            sale_id: sale.id,
            product_id: i.product_id,
            quantity: i.qty,
            unit_price: Number(p.sell_price),
            cost_price: Number(p.buy_price),
            subtotal: Number(p.sell_price) * i.qty
        };
    });
    const { error: e2 } = await sb.from('sale_items').insert(itemRows);
    if (e2) throw e2;

    const muts = items.map(i => ({
        product_id: i.product_id,
        type: 'out',
        quantity: i.qty,
        reference_type: 'sale',
        reference_id: sale.id,
        notes: `Penjualan ${inv}`
    }));
    const { error: e3 } = await sb.from('stock_mutations').insert(muts);
    if (e3) throw e3;

    await createSalesJournal(sale, itemRows, paid, totalAmount);

    showToast(`Penjualan ${inv} & jurnal tersimpan`, 'success');
    closeModal();
    await renderSales();
}

async function createSalesJournal(sale, items, paid, total) {
    const user = getCurrentUser();
    const { data: accounts } = await sb.from('accounts').select('id, code')
        .in('code', [ACCOUNT_CODES.KAS, ACCOUNT_CODES.PIUTANG, ACCOUNT_CODES.PENJUALAN, ACCOUNT_CODES.HPP, ACCOUNT_CODES.PERSEDIAAN]);
    const acc = {}; accounts.forEach(a => acc[a.code] = a.id);

    const totalCost = items.reduce((s, i) => s + i.cost_price * i.quantity, 0);
    const recv = total - paid;

    const { data: j, error } = await sb.from('journal_entries').insert({
        entry_number: generateNumber('JU'),
        entry_date: sale.sale_date,
        description: `Penjualan ${sale.invoice_number}`,
        reference_type: 'sale',
        reference_id: sale.id,
        user_id: user.id || null
    }).select().single();
    if (error) throw error;

    const lines = [];
    if (paid > 0) lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.KAS], debit: paid, credit: 0, description: 'Kas' });
    if (recv > 0) lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.PIUTANG], debit: recv, credit: 0, description: 'Piutang' });
    lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.PENJUALAN], debit: 0, credit: total, description: 'Penjualan' });
    if (totalCost > 0) {
        lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.HPP], debit: totalCost, credit: 0, description: 'HPP' });
        lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.PERSEDIAAN], debit: 0, credit: totalCost, description: 'Persediaan' });
    }
    const { error: e } = await sb.from('journal_lines').insert(lines);
    if (e) throw e;
}

/* =========================================================
   11. PAGE: PURCHASES (PEMBELIAN & PELUNASAN UTANG)
   ========================================================= */
async function renderPurchases() {
    const { data } = await sb.from('purchases').select('*, suppliers(name)').order('created_at', { ascending: false }).limit(50);
    const list = data || [];
    
    document.getElementById('pageContent').innerHTML = `
        <div class="accounting-flow mb-3">
            <div class="flow-step active">Input Pembelian</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">Auto Jurnal</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">Tambah Stok</div>
        </div>
        <div class="flex-between mb-3">
            <span class="text-muted">${list.length} transaksi</span>
            <button class="btn btn-primary" onclick="openPurchaseModal()">+ Pembelian Baru</button>
        </div>
        <div class="card">
            <div class="table-wrapper">
                <table>
                    <thead><tr>
                        <th>Invoice</th><th>Tanggal</th><th>Supplier</th>
                        <th class="text-right">Total</th><th class="text-right">Sisa</th><th>Status</th><th class="text-center">Aksi</th>
                    </tr></thead>
                    <tbody>
                        ${list.length === 0
                            ? '<tr><td colspan="7" class="text-center text-muted">Belum ada pembelian</td></tr>'
                            : list.map(p => {
                                const badge = p.status==='paid'?'success':p.status==='partial'?'warning':'danger';
                                const sisa = Number(p.total_amount) - Number(p.paid_amount);
                                return `<tr>
                                    <td><strong>${escapeHtml(p.invoice_number)}</strong></td>
                                    <td>${formatDate(p.purchase_date)}</td>
                                    <td>${escapeHtml(p.suppliers?.name || '-')}</td>
                                    <td class="text-right">${formatCurrency(p.total_amount)}</td>
                                    <td class="text-right text-red">${formatCurrency(sisa)}</td>
                                    <td><span class="badge badge-${badge}">${p.status}</span></td>
                                    <td class="text-center">
                                        ${sisa > 0 ? `<button class="btn btn-sm btn-secondary" onclick="openPaymentModal('purchase','${p.id}',${sisa},'${p.invoice_number}')">Bayar Utang</button>` : '-'}
                                    </td>
                                </tr>`;
                            }).join('')
                        }
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

async function openPurchaseModal() {
    const [{ data: prods }, { data: sups }] = await Promise.all([
        sb.from('products').select('*').order('name'),
        sb.from('suppliers').select('*').order('name')
    ]);
    State.products = prods || [];
    State.suppliers = sups || [];
    State.purchaseItems = [{ product_id: '', qty: 1 }];

    openModal('Pembelian Baru', `
        <div class="form-row">
            <div class="form-group">
                <label class="form-label">Supplier</label>
                <select class="form-control" id="p_supplier">
                    <option value="">-- Tanpa Supplier --</option>
                    ${State.suppliers.map(s => `<option value="${s.id}">${escapeHtml(s.name)}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">Tanggal *</label>
                <input type="date" class="form-control" id="p_date" value="${new Date().toISOString().split('T')[0]}" required>
            </div>
        </div>
        <div class="flex-between mb-3">
            <h4 style="font-size:14px;">Item Pembelian</h4>
            <button type="button" class="btn btn-secondary btn-sm" onclick="addPurchaseItemRow()">+ Item</button>
        </div>
        <div id="purchaseItemsContainer"></div>
        <div style="margin-top:16px; padding:16px; background:#f8faf8; border-radius:8px;">
            <div class="flex-between mb-3">
                <span>Total:</span>
                <strong id="purchaseTotal" style="font-size:18px; color:var(--primary);">Rp 0</strong>
            </div>
            <div class="form-group" style="margin-bottom:0;">
                <label class="form-label">Jumlah Dibayar (Kas Keluar)</label>
                <input type="number" class="form-control" id="p_paid" value="0" min="0" oninput="updatePurchaseTotal()">
            </div>
        </div>
    `, async () => {
        await savePurchase();
    }, 'Simpan & Buat Jurnal');

    renderPurchaseItemRows();
}

function renderPurchaseItemRows() {
    const c = document.getElementById('purchaseItemsContainer');
    c.innerHTML = State.purchaseItems.map((item, idx) => `
        <div class="form-row" style="margin-bottom:10px;">
            <div class="form-group" style="margin-bottom:0;">
                <select class="form-control" onchange="updatePurchaseItem(${idx},'product_id',this.value)">
                    <option value="">-- Pilih Produk --</option>
                    ${State.products.map(p => `<option value="${p.id}" ${item.product_id===p.id?'selected':''}>
                        ${escapeHtml(p.name)}
                    </option>`).join('')}
                </select>
            </div>
            <div class="form-group" style="margin-bottom:0; display:flex; gap:6px;">
                <input type="number" class="form-control" placeholder="Qty" min="1" value="${item.qty}"
                       oninput="updatePurchaseItem(${idx},'qty',this.value)" style="max-width:100px;">
                <input type="text" class="form-control" readonly
                       value="${formatCurrency(getPurchaseItemPrice(item))}" style="min-width:100px;">
                <button type="button" class="btn btn-danger btn-sm" onclick="removePurchaseItemRow(${idx})">×</button>
            </div>
        </div>
    `).join('');
    updatePurchaseTotal();
}

function getPurchaseItemPrice(item) {
    const p = State.products.find(x => x.id === item.product_id);
    return p ? Number(p.buy_price) * Number(item.qty) : 0;
}

function updatePurchaseItem(idx, field, value) {
    State.purchaseItems[idx][field] = field === 'qty' ? Number(value) : value;
    renderPurchaseItemRows();
}

function addPurchaseItemRow() {
    State.purchaseItems.push({ product_id: '', qty: 1 });
    renderPurchaseItemRows();
}

function removePurchaseItemRow(idx) {
    State.purchaseItems.splice(idx, 1);
    if (State.purchaseItems.length === 0) State.purchaseItems.push({ product_id: '', qty: 1 });
    renderPurchaseItemRows();
}

function updatePurchaseTotal() {
    const total = State.purchaseItems.reduce((s, i) => s + getPurchaseItemPrice(i), 0);
    document.getElementById('purchaseTotal').textContent = formatCurrency(total);
}

async function savePurchase() {
    const items = State.purchaseItems.filter(i => i.product_id && i.qty > 0);
    if (items.length === 0) throw new Error('Tambahkan minimal 1 item');

    const totalAmount = items.reduce((s, i) => {
        const p = State.products.find(x => x.id === i.product_id);
        return s + (Number(p.buy_price) * i.qty);
    }, 0);
    const paid = Number(document.getElementById('p_paid').value) || 0;
    if (paid > totalAmount) throw new Error('Dibayar melebihi total');
    if (paid < 0) throw new Error('Dibayar tidak valid');

    const status = paid >= totalAmount ? 'paid' : paid > 0 ? 'partial' : 'unpaid';
    const user = getCurrentUser();
    const inv = generateNumber('PUR');

    const { data: purchase, error: e1 } = await sb.from('purchases').insert({
        invoice_number: inv,
        supplier_id: document.getElementById('p_supplier').value || null,
        user_id: user.id || null,
        total_amount: totalAmount,
        paid_amount: paid,
        status,
        purchase_date: document.getElementById('p_date').value
    }).select().single();
    if (e1) throw e1;

    const itemRows = items.map(i => {
        const p = State.products.find(x => x.id === i.product_id);
        return {
            purchase_id: purchase.id,
            product_id: i.product_id,
            quantity: i.qty,
            unit_price: Number(p.buy_price),
            subtotal: Number(p.buy_price) * i.qty
        };
    });
    const { error: e2 } = await sb.from('purchase_items').insert(itemRows);
    if (e2) throw e2;

    const muts = items.map(i => ({
        product_id: i.product_id,
        type: 'in',
        quantity: i.qty,
        reference_type: 'purchase',
        reference_id: purchase.id,
        notes: `Pembelian ${inv}`
    }));
    const { error: e3 } = await sb.from('stock_mutations').insert(muts);
    if (e3) throw e3;

    await createPurchaseJournal(purchase, paid, totalAmount);

    showToast(`Pembelian ${inv} & jurnal tersimpan`, 'success');
    closeModal();
    await renderPurchases();
}

async function createPurchaseJournal(purchase, paid, total) {
    const user = getCurrentUser();
    const { data: accounts } = await sb.from('accounts').select('id, code')
        .in('code', [ACCOUNT_CODES.PERSEDIAAN, ACCOUNT_CODES.KAS, ACCOUNT_CODES.UTANG]);
    const acc = {}; accounts.forEach(a => acc[a.code] = a.id);

    const debt = total - paid;

    const { data: j, error } = await sb.from('journal_entries').insert({
        entry_number: generateNumber('JU'),
        entry_date: purchase.purchase_date,
        description: `Pembelian ${purchase.invoice_number}`,
        reference_type: 'purchase',
        reference_id: purchase.id,
        user_id: user.id || null
    }).select().single();
    if (error) throw error;

    const lines = [];
    lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.PERSEDIAAN], debit: total, credit: 0, description: 'Persediaan Bertambah' });
    if (paid > 0) {
        lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.KAS], debit: 0, credit: paid, description: 'Kas Keluar' });
    }
    if (debt > 0) {
        lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.UTANG], debit: 0, credit: debt, description: 'Utang Supplier' });
    }

    const { error: e } = await sb.from('journal_lines').insert(lines);
    if (e) throw e;
}

/* =========================================================
   12. PAGE: EXPENSES (PENGELUARAN)
   ========================================================= */
async function renderExpenses() {
    const { data } = await sb.from('expenses').select('*, accounts(name)').order('expense_date', { ascending: false }).limit(50);
    const list = data || [];
    
    document.getElementById('pageContent').innerHTML = `
        <div class="accounting-flow mb-3">
            <div class="flow-step active">Input Biaya</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">Auto Jurnal</div>
            <span class="flow-arrow">→</span>
            <div class="flow-step">Kas Berkurang</div>
        </div>
        <div class="flex-between mb-3">
            <span class="text-muted">${list.length} pengeluaran</span>
            <button class="btn btn-primary" onclick="openExpenseModal()">+ Pengeluaran Baru</button>
        </div>
        <div class="card">
            <div class="table-wrapper">
                <table>
                    <thead><tr>
                        <th>No</th><th>Tanggal</th><th>Akun Beban</th>
                        <th>Deskripsi</th><th class="text-right">Jumlah</th>
                    </tr></thead>
                    <tbody>
                        ${list.length === 0
                            ? '<tr><td colspan="5" class="text-center text-muted">Belum ada pengeluaran</td></tr>'
                            : list.map(e => `<tr>
                                <td><strong>${escapeHtml(e.expense_number)}</strong></td>
                                <td>${formatDate(e.expense_date)}</td>
                                <td>${escapeHtml(e.accounts?.name || '-')}</td>
                                <td>${escapeHtml(e.description)}</td>
                                <td class="text-right">${formatCurrency(e.amount)}</td>
                            </tr>`).join('')
                        }
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

async function openExpenseModal() {
    const { data: accounts } = await sb.from('accounts').select('*').eq('type', 'expense').order('code');
    
    openModal('Pengeluaran Baru', `
        <div class="form-row">
            <div class="form-group">
                <label class="form-label">Akun Beban *</label>
                <select class="form-control" id="e_account" required>
                    <option value="">-- Pilih Akun --</option>
                    ${(accounts||[]).map(a => `<option value="${a.id}">${escapeHtml(a.code)} - ${escapeHtml(a.name)}</option>`).join('')}
                </select>
            </div>
            <div class="form-group">
                <label class="form-label">Tanggal *</label>
                <input type="date" class="form-control" id="e_date" value="${new Date().toISOString().split('T')[0]}" required>
            </div>
        </div>
        <div class="form-group">
            <label class="form-label">Deskripsi *</label>
            <input type="text" class="form-control" id="e_desc" placeholder="Misal: Bayar Listrik Bulan Ini" required>
        </div>
        <div class="form-group">
            <label class="form-label">Jumlah (Rp) *</label>
            <input type="number" class="form-control" id="e_amount" value="0" min="1" required>
        </div>
    `, async () => {
        const payload = {
            expense_number: generateNumber('EXP'),
            account_id: document.getElementById('e_account').value,
            description: document.getElementById('e_desc').value.trim(),
            amount: Number(document.getElementById('e_amount').value),
            expense_date: document.getElementById('e_date').value,
            user_id: getCurrentUser().id || null
        };
        if(!payload.account_id) throw new Error("Pilih akun beban");
        
        const { data: exp, error: e1 } = await sb.from('expenses').insert(payload).select().single();
        if (e1) throw e1;

        const { data: kasAcc } = await sb.from('accounts').select('id').eq('code', ACCOUNT_CODES.KAS).single();
        
        const { data: j, error: e2 } = await sb.from('journal_entries').insert({
            entry_number: generateNumber('JU'),
            entry_date: payload.expense_date,
            description: `Pengeluaran: ${payload.description}`,
            reference_type: 'expense',
            reference_id: exp.id,
            user_id: getCurrentUser().id || null
        }).select().single();
        if (e2) throw e2;

        const lines = [
            { journal_id: j.id, account_id: payload.account_id, debit: payload.amount, credit: 0, description: 'Beban' },
            { journal_id: j.id, account_id: kasAcc.id, debit: 0, credit: payload.amount, description: 'Kas Keluar' }
        ];
        const { error: e3 } = await sb.from('journal_lines').insert(lines);
        if (e3) throw e3;

        showToast('Pengeluaran tersimpan', 'success');
        closeModal();
        await renderExpenses();
    }, 'Simpan & Buat Jurnal');
}

/* =========================================================
   13. PAGE: JOURNAL
   ========================================================= */
async function renderJournal() {
    const { data, error } = await sb.from('journal_entries')
        .select('*, journal_lines(*, accounts(code, name))')
        .order('entry_date', { ascending: false }).limit(100);
    if (error) throw error;
    const list = data || [];

    let html = '';
    list.forEach(j => {
        const td = j.journal_lines.reduce((s,l)=>s+Number(l.debit),0);
        const tc = j.journal_lines.reduce((s,l)=>s+Number(l.credit),0);
        html += `<tr style="background:#f8faf8;">
            <td colspan="2"><strong>${escapeHtml(j.entry_number)}</strong></td>
            <td colspan="2">${formatDate(j.entry_date)} — ${escapeHtml(j.description)}</td>
            <td></td><td></td>
        </tr>`;
        j.journal_lines.forEach(l => {
            html += `<tr>
                <td></td>
                <td style="padding-left:24px; color:var(--text-muted);">${escapeHtml(l.accounts?.code||'')}</td>
                <td>${escapeHtml(l.accounts?.name||'')}</td>
                <td class="text-muted" style="font-size:12px;">${escapeHtml(l.description||'')}</td>
                <td class="text-right">${Number(l.debit)>0?formatCurrency(l.debit):'-'}</td>
                <td class="text-right">${Number(l.credit)>0?formatCurrency(l.credit):'-'}</td>
            </tr>`;
        });
        html += `<tr style="border-bottom:2px solid var(--border); background:#fafcfa;">
            <td colspan="4" class="text-right text-muted" style="font-size:12px;">Total</td>
            <td class="text-right"><strong>${formatCurrency(td)}</strong></td>
            <td class="text-right"><strong>${formatCurrency(tc)}</strong></td>
        </tr>`;
    });

    document.getElementById('pageContent').innerHTML = `
        <div class="card">
            <div class="card-header"><h3 class="card-title">Jurnal Umum</h3></div>
            <div class="table-wrapper">
                <table>
                    <thead><tr>
                        <th></th><th>Kode</th><th>Akun</th><th>Keterangan</th>
                        <th class="text-right">Debit</th><th class="text-right">Kredit</th>
                    </tr></thead>
                    <tbody>
                        ${list.length === 0
                            ? '<tr><td colspan="6" class="text-center text-muted">Belum ada jurnal</td></tr>'
                            : html
                        }
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

/* =========================================================
   14. PAGE: REPORTS
   ========================================================= */
async function renderReports() {
    const { data, error } = await sb.from('journal_lines')
        .select('debit, credit, accounts(code, name, type)');
    if (error) throw error;

    const grouped = {};
    (data || []).forEach(l => {
        const a = l.accounts; if (!a) return;
        if (!grouped[a.code]) grouped[a.code] = { ...a, debit: 0, credit: 0 };
        grouped[a.code].debit += Number(l.debit);
        grouped[a.code].credit += Number(l.credit);
    });

    const rows = Object.values(grouped).sort((a,b)=>a.code.localeCompare(b.code));
    let totalD = 0, totalC = 0;
    let html = '';
    rows.forEach(a => {
        const net = a.debit - a.credit;
        const d = net > 0 ? net : 0;
        const c = net < 0 ? Math.abs(net) : 0;
        totalD += d; totalC += c;
        html += `<tr>
            <td>${escapeHtml(a.code)}</td>
            <td>${escapeHtml(a.name)}</td>
            <td>${a.type}</td>
            <td class="text-right">${d?formatCurrency(d):'-'}</td>
            <td class="text-right">${c?formatCurrency(c):'-'}</td>
        </tr>`;
    });

    document.getElementById('pageContent').innerHTML = `
        <div class="card">
            <div class="card-header"><h3 class="card-title">Neraca Saldo</h3></div>
            <div class="table-wrapper">
                <table>
                    <thead><tr>
                        <th>Kode</th><th>Nama Akun</th><th>Tipe</th>
                        <th class="text-right">Debit</th><th class="text-right">Kredit</th>
                    </tr></thead>
                    <tbody>
                        ${html}
                        <tr style="background:#f8faf8; border-top:2px solid var(--border);">
                            <td colspan="3" class="text-right"><strong>Total</strong></td>
                            <td class="text-right"><strong>${formatCurrency(totalD)}</strong></td>
                            <td class="text-right"><strong>${formatCurrency(totalC)}</strong></td>
                        </tr>
                    </tbody>
                </table>
            </div>
        </div>
    `;
}

/* =========================================================
   15. FUNGSI PELUNASAN (BAYAR UTANG / TERIMA PIUTANG)
   ========================================================= */
async function openPaymentModal(type, id, sisa, invoice) {
    const title = type === 'sale' ? 'Terima Pembayaran Piutang' : 'Bayar Utang Supplier';
    const label = type === 'sale' ? 'Jumlah Diterima (Rp)' : 'Jumlah Dibayar (Rp)';

    openModal(title, `
        <p class="mb-3">Invoice: <strong>${invoice}</strong><br>Sisa Tagihan: <strong class="text-red">${formatCurrency(sisa)}</strong></p>
        <div class="form-group">
            <label class="form-label">${label} *</label>
            <input type="number" class="form-control" id="pay_amount" value="${sisa}" min="1" max="${sisa}" required>
        </div>
        <div class="form-group">
            <label class="form-label">Tanggal Pembayaran</label>
            <input type="date" class="form-control" id="pay_date" value="${new Date().toISOString().split('T')[0]}" required>
        </div>
    `, async () => {
        const amount = Number(document.getElementById('pay_amount').value);
        const payDate = document.getElementById('pay_date').value;
        
        if(amount <= 0 || amount > sisa) throw new Error("Jumlah pembayaran tidak valid");

        // 1. Simpan ke tabel payments
        await sb.from('payments').insert({
            reference_type: type,
            reference_id: id,
            amount: amount,
            payment_date: payDate
        });

        // 2. Update paid_amount di tabel sales/purchases
        const table = type === 'sale' ? 'sales' : 'purchases';
        const { data: trx } = await sb.from(table).select('paid_amount, total_amount').eq('id', id).single();
        const newPaid = Number(trx.paid_amount) + amount;
        const status = newPaid >= Number(trx.total_amount) ? 'paid' : 'partial';
        
        await sb.from(table).update({ paid_amount: newPaid, status: status }).eq('id', id);

        // 3. Buat Jurnal Otomatis
        const user = getCurrentUser();
        const { data: accounts } = await sb.from('accounts').select('id, code')
            .in('code', [ACCOUNT_CODES.KAS, ACCOUNT_CODES.PIUTANG, ACCOUNT_CODES.UTANG]);
        const acc = {}; accounts.forEach(a => acc[a.code] = a.id);

        const { data: j } = await sb.from('journal_entries').insert({
            entry_number: generateNumber('JU'),
            entry_date: payDate,
            description: `${type === 'sale' ? 'Terima Piutang' : 'Bayar Utang'} ${invoice}`,
            reference_type: 'payment',
            reference_id: id,
            user_id: user.id || null
        }).select().single();

        const lines = [];
        if (type === 'sale') {
            // Penjualan: Debit Kas, Kredit Piutang
            lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.KAS], debit: amount, credit: 0, description: 'Kas Masuk' });
            lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.PIUTANG], debit: 0, credit: amount, description: 'Pelunasan Piutang' });
        } else {
            // Pembelian: Debit Utang, Kredit Kas
            lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.UTANG], debit: amount, credit: 0, description: 'Pelunasan Utang' });
            lines.push({ journal_id: j.id, account_id: acc[ACCOUNT_CODES.KAS], debit: 0, credit: amount, description: 'Kas Keluar' });
        }
        
        await sb.from('journal_lines').insert(lines);

        showToast('Pembayaran berhasil dicatat', 'success');
        closeModal();
        
        // Refresh halaman
        if(type === 'sale') await renderSales();
        else await renderPurchases();
    }, 'Simpan Pembayaran');
}

/* =========================================================
   16. BOOT APP
   ========================================================= */
(async () => {
    await initApp();
})();
