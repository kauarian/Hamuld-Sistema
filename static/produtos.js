// =============================================
//  produtos.js — Hamuld Store
// =============================================

let _todosProdutos = [];

document.addEventListener('DOMContentLoaded', async () => {
  carregarProdutos();

  // Busca
  document.getElementById('searchProduto')?.addEventListener('input', (e) => {
    const t = e.target.value.toLowerCase();
    const filtrados = _todosProdutos.filter(p =>
      p.nome.toLowerCase().includes(t) ||
      (p.categoria || '').toLowerCase().includes(t)
    );
    renderTabela(filtrados);
  });

  // Abrir modal novo produto
  document.getElementById('btnNovoProduto')?.addEventListener('click', () => {
    document.getElementById('produtoId').value = '';
    document.getElementById('produtoNome').value = '';
    document.getElementById('produtoPreco').value = '';
    document.getElementById('produtoQtd').value = '';
    document.getElementById('produtoCategoria').value = '';
    document.getElementById('modalProdutoTitle').textContent = 'Novo Produto';
    limparErros();
    document.getElementById('modalProduto').style.display = 'flex';
  });

  // Fechar modais
  document.getElementById('closeProdutoModal')?.addEventListener('click', fecharModalProduto);
  document.getElementById('cancelProduto')?.addEventListener('click', fecharModalProduto);
  document.getElementById('closeConfirmModal')?.addEventListener('click', fecharModalConfirm);
  document.getElementById('cancelConfirm')?.addEventListener('click', fecharModalConfirm);

  // Salvar produto
  document.getElementById('saveProduto')?.addEventListener('click', salvarProduto);

  // Fechar clicando fora
  document.getElementById('modalProduto')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalProduto') fecharModalProduto();
  });
  document.getElementById('modalConfirm')?.addEventListener('click', (e) => {
    if (e.target.id === 'modalConfirm') fecharModalConfirm();
  });
});

// ── Carregar produtos ─────────────────────────
async function carregarProdutos() {
  try {
    const data = await fetchAPI('/api/produtos');
    _todosProdutos = data.produtos || [];
    renderTabela(_todosProdutos);
  } catch (err) {
    console.error(err);
    document.getElementById('produtosBody').innerHTML =
      '<tr><td colspan="6" class="empty-row">Erro ao carregar produtos.</td></tr>';
  }
}

// ── Renderizar tabela ─────────────────────────
function renderTabela(lista) {
  const tbody = document.getElementById('produtosBody');
  if (!lista || lista.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="empty-row">Nenhum produto encontrado.</td></tr>';
    return;
  }

  tbody.innerHTML = lista.map(p => {
    const qtd = p.quantidade ?? 0;
    const status = qtd === 0
      ? '<span style="color:#ef4444;font-weight:700">Sem estoque</span>'
      : qtd <= 5
      ? '<span style="color:#f59e0b;font-weight:700">Estoque baixo</span>'
      : '<span style="color:#10b981;font-weight:700">OK</span>';

    return `<tr>
      <td>${p.nome}</td>
      <td>${p.categoria || '—'}</td>
      <td>R$ ${Number(p.preco).toFixed(2)}</td>
      <td>${qtd}</td>
      <td>${status}</td>
      <td>
        <button onclick="editarProduto(${p.id})" style="background:none;border:none;cursor:pointer;font-size:16px" title="Editar">✏️</button>
        <button onclick="confirmarExclusao(${p.id},'${p.nome.replace(/'/g,"\\'")}')" style="background:none;border:none;cursor:pointer;font-size:16px" title="Excluir">🗑️</button>
      </td>
    </tr>`;
  }).join('');
}

// ── Salvar produto ────────────────────────────
async function salvarProduto() {
  limparErros();
  const id       = document.getElementById('produtoId').value;
  const nome     = document.getElementById('produtoNome').value.trim();
  const preco    = parseFloat(document.getElementById('produtoPreco').value);
  const qtd      = parseInt(document.getElementById('produtoQtd').value) || 0;
  const categoria = document.getElementById('produtoCategoria').value;

  let ok = true;
  if (!nome)            { document.getElementById('errNome').textContent = 'Informe o nome.'; ok = false; }
  if (!preco || preco <= 0) { document.getElementById('errPreco').textContent = 'Informe um preço válido.'; ok = false; }
  if (!categoria)       { document.getElementById('errCategoria').textContent = 'Selecione uma categoria.'; ok = false; }
  if (!ok) return;

  const payload = { nome, preco, quantidade: qtd, categoria };

  try {
    if (id) {
      await fetchAPI(`/api/produtos/${id}`, 'PUT', payload);
      toast('Produto atualizado!', 'success');
    } else {
      await fetchAPI('/api/produtos', 'POST', payload);
      toast('Produto cadastrado!', 'success');
    }
    fecharModalProduto();
    carregarProdutos();
  } catch (err) {
    toast(err.message || 'Erro ao salvar.', 'error');
  }
}

// ── Editar produto ────────────────────────────
async function editarProduto(id) {
  try {
    const data = await fetchAPI('/api/produtos');
    const p = (data.produtos || []).find(x => x.id === id);
    if (!p) return;

    document.getElementById('produtoId').value       = p.id;
    document.getElementById('produtoNome').value     = p.nome;
    document.getElementById('produtoPreco').value    = p.preco;
    document.getElementById('produtoQtd').value      = p.quantidade ?? 0;
    document.getElementById('produtoCategoria').value = p.categoria || '';
    document.getElementById('modalProdutoTitle').textContent = 'Editar Produto';
    limparErros();
    document.getElementById('modalProduto').style.display = 'flex';
  } catch (err) {
    toast('Erro ao carregar produto.', 'error');
  }
}

// ── Excluir produto ───────────────────────────
let _excluirId = null;

function confirmarExclusao(id, nome) {
  _excluirId = id;
  document.getElementById('confirmMsg').textContent = `Excluir "${nome}"? Essa ação não pode ser desfeita.`;
  document.getElementById('modalConfirm').style.display = 'flex';

  document.getElementById('confirmDelete').onclick = async () => {
    try {
      await fetchAPI(`/api/produtos/${_excluirId}`, 'DELETE');
      toast('Produto excluído.', 'success');
      fecharModalConfirm();
      carregarProdutos();
    } catch (err) {
      toast('Erro ao excluir.', 'error');
    }
  };
}

// ── Helpers ───────────────────────────────────
function fecharModalProduto() { document.getElementById('modalProduto').style.display = 'none'; }
function fecharModalConfirm() { document.getElementById('modalConfirm').style.display = 'none'; }

function limparErros() {
  ['errNome','errPreco','errQtd','errCategoria'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = '';
  });
}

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

function toast(msg, tipo = 'info') {
  const el = document.getElementById('toast');
  if (!el) return;
  const cores = { success: '#10b981', error: '#ef4444', info: '#6366f1' };
  el.textContent = msg;
  el.style.cssText = `
    display:block; position:fixed; bottom:24px; right:24px;
    background:${cores[tipo]}; color:#fff; padding:12px 20px;
    border-radius:10px; font-size:14px; font-weight:600;
    z-index:9999; box-shadow:0 8px 24px rgba(0,0,0,.3);
    animation: fadeIn .2s ease;
  `;
  setTimeout(() => { el.style.display = 'none'; }, 3000);
}