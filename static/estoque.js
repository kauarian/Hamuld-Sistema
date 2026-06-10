/* ===== estoque.js — Hamuld Store ===== */
// CORREÇÕES:
//  1. Usa Estoque.listar() do db_api.js em vez de api() inexistente
//  2. tbody corrigido para id="estoqueBody" (igual ao HTML)
//  3. Coluna "Valor em Estoque" calculada (preco × quantidade)
//  4. Alerta de estoque baixo funcional

const LOW_STOCK_THRESHOLD = 5;

let allStock   = [];
let activeFilter = 'all';

document.addEventListener('DOMContentLoaded', () => {
  // Exibe nome do admin na sidebar se existir
  const nome = sessionStorage.getItem('admin_nome') || 'Admin';
  const nameEl = document.getElementById('userNameDisplay');
  if (nameEl) nameEl.textContent = nome;

  // Logout
  document.getElementById('btnLogout')?.addEventListener('click', async () => {
    try { await Auth.logout(); } catch (_) {}
    sessionStorage.clear();
    window.location.href = '/login';
  });

  // Busca em tempo real
  document.getElementById('searchInput')?.addEventListener('input', applyFilter);

  loadStock();
});

// ── Carrega estoque via db_api.js ─────────────
async function loadStock() {
  const tbody = document.getElementById('estoqueBody');
  if (tbody) tbody.innerHTML = '<tr><td colspan="6" class="empty-row">Carregando estoque...</td></tr>';

  try {
    // CORREÇÃO 1: usa Estoque.listar() do db_api.js
    const data = await Estoque.listar();
    allStock = data.produtos || [];
    updateBadges();
    renderAlertaBanner();
    applyFilter();
  } catch (err) {
    console.error('[estoque] Erro ao carregar:', err);
    if (tbody) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-row" style="color:var(--clr-danger)">
        Erro ao carregar estoque: ${err.message}
      </td></tr>`;
    }
  }
}

// ── Badges de contagem ────────────────────────
function updateBadges() {
  const ok  = allStock.filter(p => p.quantidade > LOW_STOCK_THRESHOLD).length;
  const low = allStock.filter(p => p.quantidade > 0 && p.quantidade <= LOW_STOCK_THRESHOLD).length;
  const out = allStock.filter(p => p.quantidade === 0).length;

  const okEl  = document.getElementById('ok-count');
  const lowEl = document.getElementById('low-count');
  const outEl = document.getElementById('out-count');

  if (okEl)  okEl.textContent  = ok;
  if (lowEl) lowEl.textContent = low;
  if (outEl) outEl.textContent = out;
}

// ── Banner de alerta ──────────────────────────
function renderAlertaBanner() {
  const banner = document.getElementById('alertaBanner');
  const msg    = document.getElementById('alertaBannerMsg');
  if (!banner || !msg) return;

  const criticos = allStock.filter(p => p.quantidade === 0);
  const baixos   = allStock.filter(p => p.quantidade > 0 && p.quantidade <= LOW_STOCK_THRESHOLD);

  const partes = [];
  if (criticos.length) partes.push(`${criticos.length} produto(s) sem estoque`);
  if (baixos.length)   partes.push(`${baixos.length} produto(s) com estoque baixo`);

  if (partes.length) {
    msg.textContent = '⚠️ Atenção: ' + partes.join(' e ') + '. Verifique o inventário.';
    banner.style.display = 'flex';
  } else {
    banner.style.display = 'none';
  }
}

// ── Filtros por aba ───────────────────────────
function setFilter(filter, btn) {
  activeFilter = filter;
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  applyFilter();
}

function applyFilter() {
  const q = (document.getElementById('searchInput')?.value || '').toLowerCase().trim();
  let list = [...allStock];

  if (activeFilter === 'low') list = list.filter(p => p.quantidade > 0 && p.quantidade <= LOW_STOCK_THRESHOLD);
  if (activeFilter === 'out') list = list.filter(p => p.quantidade === 0);
  if (q) list = list.filter(p =>
    (p.nome || '').toLowerCase().includes(q) ||
    (p.categoria || '').toLowerCase().includes(q)
  );

  renderStock(list);
}

function filterStock() { applyFilter(); }

// ── Renderiza tabela ──────────────────────────
// CORREÇÃO 2: tbody id="estoqueBody" (igual ao HTML)
// CORREÇÃO 3: calcula Valor em Estoque = preco × quantidade
function renderStock(list) {
  const tbody = document.getElementById('estoqueBody');
  if (!tbody) return;

  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-row">Nenhum produto encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(p => {
    const status     = stockStatus(p.quantidade);
    const valorTotal = (p.preco || 0) * (p.quantidade || 0);

    return `
      <tr>
        <td><strong>${escapeHtml(p.nome)}</strong></td>
        <td>${escapeHtml(p.categoria || '—')}</td>
        <td>
          <span style="font-weight:700;color:${
            p.quantidade === 0
              ? 'var(--clr-danger)'
              : p.quantidade <= LOW_STOCK_THRESHOLD
                ? 'var(--clr-warn)'
                : 'var(--clr-ok)'
          }">
            ${p.quantidade}
          </span>
        </td>
        <td>${formatBRL(p.preco)}</td>
        <td>${formatBRL(valorTotal)}</td>
        <td><span class="pill ${status.cls}">${status.label}</span></td>
      </tr>
    `;
  }).join('');
}

// ── Helpers ───────────────────────────────────
function stockStatus(qty) {
  if (qty === 0)                    return { cls: 'pill-out', label: '🚫 Zerado' };
  if (qty <= LOW_STOCK_THRESHOLD)   return { cls: 'pill-low', label: '⚠️ Baixo'  };
  return                                   { cls: 'pill-ok',  label: '✅ OK'     };
}

function formatBRL(valor) {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor || 0);
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, s =>
    ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[s])
  );
}