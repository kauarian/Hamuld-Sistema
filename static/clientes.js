/* clientes.js — Hamuld Store */
let allClients = [];

document.addEventListener('DOMContentLoaded', () => {
  loadClientes();
  setupModal();
});

// ── Carregar clientes ─────────────────────────
async function loadClientes() {
  try {
    const data = await fetchAPI('/api/clientes');
    allClients = data.clientes || [];
    renderClientes(allClients);
  } catch(e) {
    document.getElementById('clientesBody').innerHTML =
      '<tr><td colspan="5" class="empty-row">Erro ao carregar clientes.</td></tr>';
  }
}

// ── Renderizar tabela ─────────────────────────
function renderClientes(list) {
  const tbody = document.getElementById('clientesBody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-row">Nenhum cliente cadastrado.</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(c => `
    <tr>
      <td><strong>${esc(c.nome)}</strong></td>
      <td>${esc(c.email || '—')}</td>
      <td>${esc(c.telefone || '—')}</td>
      <td>${c.total_compras ? 'R$ ' + Number(c.total_compras).toFixed(2).replace('.',',') : '—'}</td>
      <td>
        <button onclick="editCliente(${c.id})" style="background:none;border:none;cursor:pointer;font-size:16px" title="Editar">✏️</button>
        <button onclick="deleteCliente(${c.id},'${esc(c.nome)}')" style="background:none;border:none;cursor:pointer;font-size:16px" title="Excluir">🗑️</button>
      </td>
    </tr>`).join('');
}

// ── Filtro de busca ───────────────────────────
function filterClients() {
  const q = document.getElementById('searchCliente').value.toLowerCase();
  renderClientes(allClients.filter(c =>
    c.nome.toLowerCase().includes(q) ||
    (c.email || '').toLowerCase().includes(q) ||
    (c.telefone || '').toLowerCase().includes(q)
  ));
}

// ── Modal ─────────────────────────────────────
function setupModal() {
  document.getElementById('btnNovoCliente').onclick   = () => openModal(null);
  document.getElementById('closeClienteModal').onclick = closeModal;
  document.getElementById('cancelCliente').onclick    = closeModal;
  document.getElementById('saveCliente').onclick      = saveCliente;
  document.getElementById('closeConfirmCliente').onclick  = closeConfirm;
  document.getElementById('cancelConfirmCliente').onclick = closeConfirm;
  document.getElementById('modalCliente').onclick = e => {
    if (e.target.id === 'modalCliente') closeModal();
  };
}

function openModal(cliente) {
  document.getElementById('modalClienteTitle').textContent = cliente ? 'Editar Cliente' : 'Novo Cliente';
  document.getElementById('clienteId').value        = cliente?.id || '';
  document.getElementById('clienteNome').value      = cliente?.nome || '';
  document.getElementById('clienteEmail').value     = cliente?.email || '';
  document.getElementById('clienteTelefone').value  = cliente?.telefone || '';
  document.getElementById('errClienteNome').textContent     = '';
  document.getElementById('errClienteTelefone').textContent = '';
  document.getElementById('modalCliente').style.display = 'flex';
}

function closeModal()   { document.getElementById('modalCliente').style.display = 'none'; }
function closeConfirm() { document.getElementById('modalConfirmCliente').style.display = 'none'; }

function editCliente(id) {
  openModal(allClients.find(c => c.id === id));
}

function deleteCliente(id, nome) {
  document.getElementById('confirmClienteMsg').textContent = `Excluir o cliente "${nome}"?`;
  document.getElementById('modalConfirmCliente').style.display = 'flex';
  document.getElementById('confirmDeleteCliente').onclick = async () => {
    try {
      await fetchAPI(`/api/clientes/${id}`, 'DELETE');
      showToast('Cliente excluído.', 'success');
      closeConfirm();
      loadClientes();
    } catch(e) { showToast('Erro ao excluir.', 'error'); }
  };
}

// ── Salvar cliente ────────────────────────────
async function saveCliente() {
  const id   = document.getElementById('clienteId').value;
  const nome = document.getElementById('clienteNome').value.trim();
  const tel  = document.getElementById('clienteTelefone').value.trim();
  const email = document.getElementById('clienteEmail').value.trim();

  document.getElementById('errClienteNome').textContent     = '';
  document.getElementById('errClienteTelefone').textContent = '';

  let ok = true;
  if (!nome) { document.getElementById('errClienteNome').textContent = 'Nome obrigatório.'; ok = false; }
  if (!tel)  { document.getElementById('errClienteTelefone').textContent = 'Telefone obrigatório.'; ok = false; }
  if (!ok) return;

  const payload = { nome, email, telefone: tel };

  try {
    if (id) {
      await fetchAPI(`/api/clientes/${id}`, 'PUT', payload);
      showToast('Cliente atualizado!', 'success');
    } else {
      await fetchAPI('/api/clientes', 'POST', payload);
      showToast('Cliente cadastrado!', 'success');
    }
    closeModal();
    loadClientes();
  } catch(e) {
    showToast('Erro ao salvar cliente.', 'error');
  }
}

// ── Helpers ───────────────────────────────────
async function fetchAPI(url, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' } };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.erro || `Erro ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

function showToast(msg, type = 'info') {
  const t = document.getElementById('toast');
  if (!t) return;
  const cores = { success: '#10b981', error: '#ef4444', info: '#6366f1' };
  t.textContent = msg;
  t.style.cssText = `
    display:block; position:fixed; bottom:24px; right:24px;
    background:${cores[type] || cores.info}; color:#fff;
    padding:12px 20px; border-radius:10px;
    font-size:14px; font-weight:600; z-index:9999;
    box-shadow:0 8px 24px rgba(0,0,0,.3);
  `;
  clearTimeout(t._timer);
  t._timer = setTimeout(() => { t.style.display = 'none'; }, 3000);
}

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c =>
    ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c])
  );
}