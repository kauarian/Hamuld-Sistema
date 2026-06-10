// =============================================
//  modal.js — Hamuld Store
//  Gerenciador genérico de modais Bootstrap
//  Usado por produtos, clientes, vendas, etc.
// =============================================

// ── Estado interno ────────────────────────────
const _modaisAbertos = {};

// ── Abre um modal pelo ID ─────────────────────
function abrirModal(modalId) {
  const el = document.getElementById(modalId);
  if (!el) {
    console.warn(`[modal] Elemento #${modalId} não encontrado.`);
    return null;
  }
  const instancia = bootstrap.Modal.getOrCreateInstance(el);
  instancia.show();
  _modaisAbertos[modalId] = instancia;
  return instancia;
}

// ── Fecha um modal pelo ID ────────────────────
function fecharModal(modalId) {
  const instancia = _modaisAbertos[modalId];
  if (instancia) {
    instancia.hide();
    delete _modaisAbertos[modalId];
  } else {
    const el = document.getElementById(modalId);
    if (el) bootstrap.Modal.getOrCreateInstance(el).hide();
  }
}

// ── Prepara modal para CRIAÇÃO ────────────────
function prepararModalCriar(modalId, titulo) {
  const tituloEl = document.querySelector(`#${modalId} .modal-title`);
  if (tituloEl) tituloEl.textContent = titulo || 'Novo Registro';

  limparFormularioModal(modalId);
  removerCampoOculto(modalId, 'id');
  abrirModal(modalId);
}

// ── Prepara modal para EDIÇÃO ─────────────────
function prepararModalEditar(modalId, titulo, dados) {
  const tituloEl = document.querySelector(`#${modalId} .modal-title`);
  if (tituloEl) tituloEl.textContent = titulo || 'Editar Registro';

  limparFormularioModal(modalId);
  preencherFormularioModal(modalId, dados);
  abrirModal(modalId);
}

// ── Modal de confirmação genérico ─────────────
// Retorna Promise<boolean>
function confirmar(mensagem, titulo = 'Confirmar') {
  return new Promise((resolve) => {
    // Reutiliza o modal de confirmação global (deve existir no HTML)
    const modalEl = document.getElementById('modal-confirmar');
    if (!modalEl) {
      // Fallback nativo
      resolve(window.confirm(mensagem));
      return;
    }

    const tituloEl = modalEl.querySelector('.modal-title');
    const msgEl = modalEl.querySelector('#confirmar-mensagem');
    const btnSim = modalEl.querySelector('#btn-confirmar-sim');
    const btnNao = modalEl.querySelector('#btn-confirmar-nao');

    if (tituloEl) tituloEl.textContent = titulo;
    if (msgEl) msgEl.textContent = mensagem;

    const instancia = bootstrap.Modal.getOrCreateInstance(modalEl);

    const onSim = () => { cleanup(); instancia.hide(); resolve(true); };
    const onNao = () => { cleanup(); instancia.hide(); resolve(false); };
    const onHide = () => { cleanup(); resolve(false); };

    function cleanup() {
      btnSim?.removeEventListener('click', onSim);
      btnNao?.removeEventListener('click', onNao);
      modalEl.removeEventListener('hidden.bs.modal', onHide);
    }

    btnSim?.addEventListener('click', onSim);
    btnNao?.addEventListener('click', onNao);
    modalEl.addEventListener('hidden.bs.modal', onHide, { once: true });

    instancia.show();
  });
}

// ── Modal de alerta / informação ──────────────
function alertarModal(mensagem, titulo = 'Aviso', tipo = 'info') {
  // tipos: 'info' | 'success' | 'error' | 'warning'
  const icones = {
    info: '💬',
    success: '✅',
    error: '❌',
    warning: '⚠️',
  };

  const modalEl = document.getElementById('modal-alerta');
  if (!modalEl) {
    alert(mensagem);
    return;
  }

  const tituloEl = modalEl.querySelector('.modal-title');
  const msgEl = modalEl.querySelector('#alerta-mensagem');
  const iconEl = modalEl.querySelector('#alerta-icone');

  if (tituloEl) tituloEl.textContent = titulo;
  if (msgEl) msgEl.textContent = mensagem;
  if (iconEl) iconEl.textContent = icones[tipo] ?? '💬';

  bootstrap.Modal.getOrCreateInstance(modalEl).show();
}

// ── Helpers de formulário ─────────────────────

function limparFormularioModal(modalId) {
  const form = document.querySelector(`#${modalId} form`);
  if (!form) return;
  form.reset();
  // Remove classes de validação
  form.querySelectorAll('.is-invalid, .is-valid').forEach(el => {
    el.classList.remove('is-invalid', 'is-valid');
  });
  form.querySelectorAll('.invalid-feedback').forEach(el => {
    el.textContent = '';
  });
}

function preencherFormularioModal(modalId, dados) {
  if (!dados) return;
  const form = document.querySelector(`#${modalId} form`);
  if (!form) return;

  Object.entries(dados).forEach(([chave, valor]) => {
    const campo = form.querySelector(`[name="${chave}"], #${chave}`);
    if (!campo) return;

    if (campo.tagName === 'SELECT') {
      campo.value = valor;
    } else if (campo.type === 'checkbox') {
      campo.checked = Boolean(valor);
    } else {
      campo.value = valor ?? '';
    }
  });

  // Guarda o ID num campo oculto
  if (dados.id !== undefined) {
    setCampoOculto(modalId, 'id', dados.id);
  }
}

function setCampoOculto(modalId, nome, valor) {
  const form = document.querySelector(`#${modalId} form`);
  if (!form) return;
  let hidden = form.querySelector(`input[name="${nome}"][type="hidden"]`);
  if (!hidden) {
    hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.name = nome;
    form.appendChild(hidden);
  }
  hidden.value = valor;
}

function removerCampoOculto(modalId, nome) {
  const form = document.querySelector(`#${modalId} form`);
  if (!form) return;
  const hidden = form.querySelector(`input[name="${nome}"][type="hidden"]`);
  if (hidden) hidden.remove();
}

function getCampoOculto(modalId, nome) {
  const form = document.querySelector(`#${modalId} form`);
  if (!form) return null;
  const hidden = form.querySelector(`input[name="${nome}"][type="hidden"]`);
  return hidden ? hidden.value : null;
}

// ── Validação de campos do modal ──────────────
// regras: [{ campo: 'nome', msg: 'Campo obrigatório' }, ...]
function validarCamposModal(modalId, regras) {
  const form = document.querySelector(`#${modalId} form`);
  if (!form) return true;

  let valido = true;

  regras.forEach(({ campo, msg, regex }) => {
    const el = form.querySelector(`[name="${campo}"], #${campo}`);
    if (!el) return;

    const valor = el.value?.trim();
    const feedback = el.nextElementSibling?.classList.contains('invalid-feedback')
      ? el.nextElementSibling
      : null;

    const falhou = !valor || (regex && !regex.test(valor));

    if (falhou) {
      el.classList.add('is-invalid');
      el.classList.remove('is-valid');
      if (feedback) feedback.textContent = msg || 'Campo inválido.';
      valido = false;
    } else {
      el.classList.remove('is-invalid');
      el.classList.add('is-valid');
    }
  });

  return valido;
}

// ── Mostra spinner dentro do botão ───────────
function setBotaoCarregando(btn, ativo, textoOriginal) {
  if (!btn) return;
  if (ativo) {
    btn.disabled = true;
    btn.dataset.textoOriginal = textoOriginal || btn.textContent;
    btn.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Salvando…';
  } else {
    btn.disabled = false;
    btn.textContent = btn.dataset.textoOriginal || 'Salvar';
  }
}