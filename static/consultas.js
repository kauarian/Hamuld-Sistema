// consultas.js — Hamuld Store

let _produtos  = [];
let _clientes  = [];
let _historico = [];

document.addEventListener('DOMContentLoaded', () => {
  carregarTudo();

  document.getElementById('searchProdutosConsulta')?.addEventListener('input', filterProdutosConsulta);
  document.getElementById('searchClientesConsulta')?.addEventListener('input', filterClientesConsulta);
  document.getElementById('searchHistoricoConsulta')?.addEventListener('input', filterHistoricoConsulta);
  document.getElementById('filterFrom')?.addEventListener('change', filterHistoricoConsulta);
  document.getElementById('filterTo')?.addEventListener('change', filterHistoricoConsulta);
  document.getElementById('btnLogout')?.addEventListener('click', () => {
    sessionStorage.clear(); window.location.href = '/logout';
  });
});

async function carregarTudo() {
  try {
    const [p, c, h] = await Promise.all([
      fetchAPI('/api/produtos'),
      fetchAPI('/api/clientes'),
      fetchAPI('/api/pedidos'),
    ]);
    _produtos  = p.produtos  || [];
    _clientes  = c.clientes  || [];
    _historico = h.vendas    || [];
    renderProdutos(_produtos);
    renderClientes(_clientes);
    renderHistorico(_historico);
  } catch(e) {
    console.error(e);
  }
}

// ── Tab switcher ──────────────────────────────
function switchTab(tab, btn) {
  ['produtos','clientes','historico'].forEach(t => {
    document.getElementById('tab-' + t).style.display = t === tab ? '' : 'none';
  });
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
}

// ── Produtos ──────────────────────────────────
function renderProdutos(lista) {
  const tbody = document.getElementById('consultaProdutosBody');
  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-row">Nenhum produto encontrado.</td></tr>';
    return;
  }
  tbody.innerHTML = lista.map(p => `
    <tr>
      <td>${esc(p.nome)}</td>
      <td>${esc(p.categoria || '—')}</td>
      <td>R$ ${Number(p.preco).toFixed(2)}</td>
      <td>${p.quantidade ?? 0}</td>
      <td>${p.total_vendas ?? '—'}</td>
    </tr>`).join('');
}

function filterProdutosConsulta() {
  const q = document.getElementById('searchProdutosConsulta').value.toLowerCase();
  renderProdutos(_produtos.filter(p =>
    p.nome.toLowerCase().includes(q) ||
    (p.categoria || '').toLowerCase().includes(q)
  ));
}

// ── Clientes ──────────────────────────────────
function renderClientes(lista) {
  const tbody = document.getElementById('consultaClientesBody');
  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-row">Nenhum cliente encontrado.</td></tr>';
    return;
  }
  tbody.innerHTML = lista.map(c => `
    <tr>
      <td>${esc(c.nome)}</td>
      <td>${esc(c.email || '—')}</td>
      <td>${esc(c.telefone || '—')}</td>
      <td>${c.total_compras ? 'R$ ' + Number(c.total_compras).toFixed(2) : '—'}</td>
    </tr>`).join('');
}

function filterClientesConsulta() {
  const q = document.getElementById('searchClientesConsulta').value.toLowerCase();
  renderClientes(_clientes.filter(c =>
    c.nome.toLowerCase().includes(q) ||
    (c.email || '').toLowerCase().includes(q) ||
    (c.telefone || '').toLowerCase().includes(q)
  ));
}

// ── Histórico ─────────────────────────────────
function renderHistorico(lista) {
  const tbody = document.getElementById('consultaHistoricoBody');
  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-row">Nenhuma venda encontrada.</td></tr>';
    return;
  }
  tbody.innerHTML = lista.map((v, i) => `
    <tr>
      <td>#${v.id || i+1}</td>
      <td>${v.data ? v.data.slice(0,10) : '—'}</td>
      <td>${esc(v.cliente_nome || '—')}</td>
      <td>${esc(v.produto_nome || '—')}</td>
      <td>${v.quantidade ?? '—'}</td>
      <td style="font-weight:700;color:#10b981">R$ ${Number(v.total || 0).toFixed(2)}</td>
    </tr>`).join('');
}

function filterHistoricoConsulta() {
  const q    = document.getElementById('searchHistoricoConsulta').value.toLowerCase();
  const from = document.getElementById('filterFrom').value;
  const to   = document.getElementById('filterTo').value;

  let lista = [..._historico];
  if (q) lista = lista.filter(v =>
    (v.cliente_nome || '').toLowerCase().includes(q) ||
    (v.produto_nome || '').toLowerCase().includes(q)
  );
  if (from) lista = lista.filter(v => v.data && v.data >= from);
  if (to)   lista = lista.filter(v => v.data && v.data.slice(0,10) <= to);
  renderHistorico(lista);
}

function clearHistoricoFilters() {
  document.getElementById('searchHistoricoConsulta').value = '';
  document.getElementById('filterFrom').value = '';
  document.getElementById('filterTo').value   = '';
  renderHistorico(_historico);
}

// ── Helpers ───────────────────────────────────
async function fetchAPI(url) {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])
  );
}