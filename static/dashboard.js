// dashboard.js — Hamuld Store

let vendasChart = null;
let chartShowValor = true;
let todasVendasParaGrafico = [];

document.addEventListener('DOMContentLoaded', async () => {
  const nome = sessionStorage.getItem('admin_nome') || 'Admin';
  const userEl = document.getElementById('userNameDisplay');
  const avatarEl = document.getElementById('userAvatar');
  if (userEl) userEl.textContent = nome;
  if (avatarEl) avatarEl.textContent = nome.charAt(0).toUpperCase();

  document.getElementById('btnLogout')?.addEventListener('click', () => {
    sessionStorage.clear();
    window.location.href = '/logout';
  });

  // Toggle gráfico valor vs pedidos
  document.getElementById('chartToggle')?.addEventListener('click', () => {
    chartShowValor = !chartShowValor;
    document.getElementById('chartMode').textContent = chartShowValor ? 'Valor (R$)' : 'Qtd. Pedidos';
    processarEMontarGrafico(todasVendasParaGrafico);
  });

  await carregarDashboard();
  setInterval(carregarDashboard, 60_000);
});

async function carregarDashboard() {
  try {
    const stats = await fetchAPI('/api/dashboard/stats');

    // Cards
    setText('totalVendas',    fmt(stats.total_vendas ?? 0));
    setText('totalVendasSub', `${stats.total_pedidos ?? 0} transações`);
    setText('totalProdutos',  stats.total_produtos ?? 0);
    setText('totalClientesSub', `${stats.total_clientes ?? 0} clientes`);
    setText('alertasEstoque', stats.sem_estoque ?? 0);

    // Mais vendido
    if (stats.mais_vendido) {
      setText('maisVendido',    stats.mais_vendido.nome);
      setText('maisVendidoSub', `${stats.mais_vendido.total_vendido} vendas`);
    } else {
      setText('maisVendido',    '—');
      setText('maisVendidoSub', 'Nenhuma venda ainda');
    }

    // Tabelas
    renderVendas(stats.vendas_recentes || []);
    renderEstoque(stats.estoque_critico || []);

    // PROCESSAMENTO PARA O GRÁFICO DIÁRIO
    // Vamos usar as vendas recentes para montar o gráfico por dia, 
    // já que a API de vendas-mensais agrupa por mês.
    todasVendasParaGrafico = stats.vendas_recentes || [];
    processarEMontarGrafico(todasVendasParaGrafico);

  } catch(e) {
    console.error('[dashboard]', e);
    const tbody = document.getElementById('recentSalesBody');
    if (tbody) tbody.innerHTML = '<tr><td colspan="5" class="empty-row">Erro ao carregar dados.</td></tr>';
  }
}

function processarEMontarGrafico(vendas) {
  if (!vendas || vendas.length === 0) {
    renderizarGrafico([]);
    return;
  }

  // Agrupar vendas por data
  const agrupado = {};
  
  vendas.forEach(v => {
    const dataBruta = v.data ? v.data.slice(0, 10) : 'Sem Data';
    if (!agrupado[dataBruta]) {
      agrupado[dataBruta] = { valor: 0, pedidos: 0 };
    }
    agrupado[dataBruta].valor += parseFloat(v.total || v.valor_total || 0);
    agrupado[dataBruta].pedidos += 1;
  });

  // Transformar em array e ordenar por data
  const dadosProcessados = Object.keys(agrupado)
    .sort()
    .map(data => ({
      label: formatarDataParaGrafico(data),
      valor: agrupado[data].valor,
      pedidos: agrupado[data].pedidos
    }));

  renderizarGrafico(dadosProcessados);
}

function formatarDataParaGrafico(dataStr) {
  const partes = dataStr.split('-');
  if (partes.length === 3) {
    return `${partes[2]}/${partes[1]}`; // DD/MM
  }
  return dataStr;
}

function renderizarGrafico(dados) {
  const canvas = document.getElementById('vendasChart');
  const emptyEl = document.getElementById('chartEmpty');
  if (!canvas) return;

  if (!dados || dados.length === 0) {
    canvas.style.display = 'none';
    if (emptyEl) emptyEl.style.display = 'flex';
    return;
  }

  canvas.style.display = 'block';
  if (emptyEl) emptyEl.style.display = 'none';

  const labels = dados.map(d => d.label);
  const valores = dados.map(d => chartShowValor ? d.valor : d.pedidos);
  const lineColor = '#818cf8';

  if (vendasChart) {
    vendasChart.data.labels = labels;
    vendasChart.data.datasets[0].data = valores;
    vendasChart.data.datasets[0].label = chartShowValor ? 'Receita (R$)' : 'Nº de Pedidos';
    vendasChart.update();
    return;
  }

  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 240);
  grad.addColorStop(0, 'rgba(99,102,241,0.6)');
  grad.addColorStop(1, 'rgba(99,102,241,0.1)');

  vendasChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: chartShowValor ? 'Receita (R$)' : 'Nº de Pedidos',
        data: valores,
        backgroundColor: grad,
        borderColor: lineColor,
        borderWidth: 1,
        borderRadius: 6,
        maxBarThickness: 45
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: '#16162a',
          padding: 12,
          callbacks: {
            label: ctx => chartShowValor
              ? ' ' + new Intl.NumberFormat('pt-BR', {style:'currency',currency:'BRL'}).format(ctx.parsed.y)
              : ` ${ctx.parsed.y} pedidos`
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { color: '#7c7ca8', font: { size: 12 } }
        },
        y: {
          beginAtZero: true,
          grid: { color: 'rgba(255,255,255,.06)' },
          ticks: {
            color: '#7c7ca8',
            callback: v => chartShowValor ? 'R$' + (v >= 1000 ? (v/1000).toFixed(1)+'k' : v) : v
          }
        }
      }
    }
  });
}

// ── Helpers ───────────────────────────────────
function renderVendas(lista) {
  const tbody = document.getElementById('recentSalesBody');
  if (!tbody) return;
  if (!lista.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-row">Nenhuma venda registrada.</td></tr>';
    return;
  }
  tbody.innerHTML = lista.map(v => `
    <tr>
      <td>${esc(v.cliente_nome || v.cliente || '—')}</td>
      <td>${esc(v.produto_nome || v.produto || '—')}</td>
      <td>${v.quantidade ?? '—'}</td>
      <td>${fmt(v.total ?? v.valor_total ?? 0)}</td>
      <td>${v.data ? v.data.slice(0,10) : '—'}</td>
    </tr>
  `).join('');
}

function renderEstoque(lista) {
  const el = document.getElementById('estoqueCritico');
  if (!el) return;
  if (!lista.length) {
    el.innerHTML = '<p class="empty-row" style="padding:20px;text-align:center;color:#555570">Todos os produtos com estoque OK.</p>';
    return;
  }
  el.innerHTML = lista.map(item => {
    const zero = item.estoque === 0;
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:13px 22px;border-bottom:1px solid rgba(255,255,255,.04)">
        <span style="font-size:13px;font-weight:600;color:#f0f0fa">${esc(item.nome)}</span>
        <span style="padding:4px 12px;border-radius:20px;font-size:12px;font-weight:700;
          background:${zero ? 'rgba(239,68,68,.15)' : 'rgba(245,158,11,.15)'};
          color:${zero ? '#ef4444' : '#f59e0b'}">
          ${zero ? 'SEM ESTOQUE' : item.estoque + ' UN.'}
        </span>
      </div>`;
  }).join('');
}

async function fetchAPI(url) {
  const res = await fetch(url, { credentials: 'same-origin' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function setText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function fmt(v) {
  return new Intl.NumberFormat('pt-BR', { style:'currency', currency:'BRL' }).format(v);
}

function esc(s) {
  return String(s || '').replace(/[&<>"']/g, c =>
    ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])
  );
}
