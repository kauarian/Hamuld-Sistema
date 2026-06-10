// vendas.js — Hamuld Store

let _clientes  = [];
let _produtos  = [];
let _historico = [];

document.addEventListener('DOMContentLoaded', async () => {
  await Promise.all([carregarClientes(), carregarProdutos(), carregarHistorico()]);

  // Calcula preview do total quando muda produto ou quantidade
  document.getElementById('vendaProduto')?.addEventListener('change', atualizarPreview);
  document.getElementById('vendaQtd')?.addEventListener('input', atualizarPreview);

  // Registrar venda
  document.getElementById('btnRegistrarVenda')?.addEventListener('click', registrarVenda);

  // Fechar modal de sucesso
  document.getElementById('closeVendaOk')?.addEventListener('click', () => {
    document.getElementById('modalVendaOk').style.display = 'none';
  });
});

// ── Carregar selects ──────────────────────────
async function carregarClientes() {
  try {
    const data = await fetchAPI('/api/clientes');
    _clientes = data.clientes || [];
    const sel = document.getElementById('vendaCliente');
    _clientes.forEach(c => {
      const opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.nome;
      sel.appendChild(opt);
    });
  } catch(e) {
    console.error('Erro ao carregar clientes:', e);
  }
}

async function carregarProdutos() {
  try {
    const data = await fetchAPI('/api/produtos');
    _produtos = data.produtos || [];
    const sel = document.getElementById('vendaProduto');
    _produtos.forEach(p => {
      const opt = document.createElement('option');
      opt.value = p.id;
      opt.textContent = `${p.nome} — R$ ${Number(p.preco).toFixed(2)} (${p.quantidade ?? 0} em estoque)`;
      opt.disabled = (p.quantidade ?? 0) <= 0;
      sel.appendChild(opt);
    });
  } catch(e) {
    console.error('Erro ao carregar produtos:', e);
  }
}

// ── Preview do total ──────────────────────────
function atualizarPreview() {
  const prodId = document.getElementById('vendaProduto').value;
  const qtd    = parseInt(document.getElementById('vendaQtd').value) || 1;
  const prev   = document.getElementById('vendaPreview');
  const totalEl = document.getElementById('previewTotal');

  if (!prodId) { prev.style.display = 'none'; return; }

  const prod = _produtos.find(p => String(p.id) === String(prodId));
  if (!prod)  { prev.style.display = 'none'; return; }

  const total = prod.preco * qtd;
  totalEl.textContent = 'R$ ' + total.toFixed(2).replace('.', ',');
  prev.style.display = 'block';
}

// ── Registrar venda ───────────────────────────
async function registrarVenda() {
  // Limpa erros
  ['errVendaCliente','errVendaProduto','errVendaQtd'].forEach(id => {
    document.getElementById(id).textContent = '';
  });
  document.getElementById('vendaAlert').style.display = 'none';

  const clienteId = document.getElementById('vendaCliente').value;
  const produtoId = document.getElementById('vendaProduto').value;
  const qtd       = parseInt(document.getElementById('vendaQtd').value) || 0;

  let ok = true;
  if (!clienteId) { document.getElementById('errVendaCliente').textContent = 'Selecione um cliente.'; ok = false; }
  if (!produtoId) { document.getElementById('errVendaProduto').textContent = 'Selecione um produto.'; ok = false; }
  if (qtd < 1)    { document.getElementById('errVendaQtd').textContent = 'Quantidade mínima é 1.'; ok = false; }
  if (!ok) return;

  const prod = _produtos.find(p => String(p.id) === String(produtoId));
  if (prod && qtd > (prod.quantidade ?? 0)) {
    document.getElementById('errVendaQtd').textContent = `Estoque disponível: ${prod.quantidade} un.`;
    return;
  }

  const btn = document.getElementById('btnRegistrarVenda');
  btn.disabled = true;
  btn.textContent = 'Registrando...';

  try {
    const res = await fetchAPI('/api/pedidos', 'POST', {
      cliente_id: parseInt(clienteId),
      produto_id: parseInt(produtoId),
      quantidade: qtd,
    });

    // Mostra modal de sucesso
    const cliente = _clientes.find(c => String(c.id) === String(clienteId));
    document.getElementById('vendaOkMsg').textContent =
      `Venda de ${qtd}x ${prod?.nome} para ${cliente?.nome} — Total: R$ ${Number(res.total).toFixed(2).replace('.',',')}`;
    document.getElementById('modalVendaOk').style.display = 'flex';

    // Reseta form
    document.getElementById('vendaCliente').value = '';
    document.getElementById('vendaProduto').value = '';
    document.getElementById('vendaQtd').value = '1';
    document.getElementById('vendaPreview').style.display = 'none';

    // Recarrega produtos (estoque atualizado) e histórico
    document.getElementById('vendaProduto').innerHTML = '<option value="">Selecione o produto...</option>';
    _produtos = [];
    await Promise.all([carregarProdutos(), carregarHistorico()]);

  } catch(e) {
    const alert = document.getElementById('vendaAlert');
    alert.textContent = e.message || 'Erro ao registrar venda.';
    alert.style.display = 'block';
  } finally {
    btn.disabled = false;
    btn.textContent = '→ REGISTRAR VENDA';
  }
}

// ── Histórico ─────────────────────────────────
async function carregarHistorico() {
  try {
    const data = await fetchAPI('/api/pedidos');
    _historico = data.vendas || [];
    renderHistorico(_historico);
  } catch(e) {
    console.error('Erro ao carregar histórico:', e);
  }
}

function renderHistorico(lista) {
  const tbody = document.getElementById('vendasDiaBody');
  const totalEl = document.getElementById('totalDia');

  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-row">Nenhuma venda registrada</td></tr>';
    if (totalEl) totalEl.textContent = 'R$ 0,00';
    return;
  }

  tbody.innerHTML = lista.map(v => `
    <tr>
      <td>${v.data ? v.data.slice(0,10) : '—'}</td>
      <td>${esc(v.cliente_nome || '—')}</td>
      <td>${esc(v.produto_nome || '—')}</td>
      <td>${v.quantidade ?? '—'}</td>
      <td>R$ ${Number(v.total || 0).toFixed(2).replace('.',',')}</td>
    </tr>
  `).join('');

  if (totalEl) {
    const soma = lista.reduce((acc, v) => acc + Number(v.total || 0), 0);
    totalEl.textContent = 'R$ ' + soma.toFixed(2).replace('.',',');
  }
}

// ── Helpers ───────────────────────────────────
async function fetchAPI(url, method = 'GET', body = null) {
  const opts = { method, headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin' };
  if (body) opts.body = JSON.stringify(body);
  const res = await fetch(url, opts);
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.erro || `Erro ${res.status}`);
  }
  if (res.status === 204) return null;
  return res.json();
}

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])
  );
}