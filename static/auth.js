// =============================================
//  auth.js — Hamuld Store
//  Gerencia login, logout e sessão do admin
// =============================================

// ── Inicializa página de login ────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Se já estiver logado, redireciona
  if (sessionStorage.getItem('admin_token')) {
    window.location.href = '/dashboard';
    return;
  }

  // BUG CORRIGIDO: id correto é "loginForm" (estava "login-form")
  const form = document.getElementById('loginForm');
  if (form) {
    form.addEventListener('submit', handleLogin);
  }

  // Permite submit com Enter
  document.getElementById('senha')?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleLogin(e);
  });

  // Toggle de senha
  document.getElementById('toggleSenha')?.addEventListener('click', () => {
    const input = document.getElementById('senha');
    input.type = input.type === 'password' ? 'text' : 'password';
  });
});

// ── Login ─────────────────────────────────────
async function handleLogin(e) {
  e.preventDefault();

  const email = document.getElementById('email')?.value.trim();
  const senha = document.getElementById('senha')?.value;

  // BUG CORRIGIDO: id correto é "btnLogin" (estava "btn-entrar")
  const btnLogin  = document.getElementById('btnLogin');
  const btnText   = document.getElementById('btnText');
  const btnLoader = document.getElementById('btnLoader');

  hideLoginError();

  // Validação básica no front
  if (!email || !senha) {
    showLoginError('Preencha e-mail e senha.');
    return;
  }

  if (!isValidEmail(email)) {
    showLoginError('Informe um e-mail válido.');
    return;
  }

  // Estado de carregamento
  if (btnLogin) {
    btnLogin.disabled = true;
    btnText.style.display   = 'none';
    btnLoader.style.display = 'flex';
  }

  try {
    // BUG CORRIGIDO: backend usa POST de formulário em /login,
    // não JSON em /api/auth/login. Usando FormData para compatibilidade.
    const body = new URLSearchParams({ email, senha });

    const response = await fetch('/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: body.toString(),
    });

    // Se veio redirect para /dashboard, login OK
    if (response.redirected && response.url.includes('/dashboard')) {
      sessionStorage.setItem('admin_token', 'session');
      sessionStorage.setItem('admin_email', email);
      window.location.href = '/dashboard';
      return;
    }

    // Se ficou em /login, houve erro — lê o HTML da resposta para extrair a mensagem
    const html = await response.text();
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, 'text/html');

    // Tenta pegar mensagem de erro do template Flask (se houver)
    const flashEl = doc.querySelector('.flash-error, .alert-error, [class*="error"]');
    const msg = flashEl?.textContent?.trim() || 'E-mail ou senha incorretos.';
    showLoginError(msg);

  } catch (err) {
    console.error('[auth] Erro de rede:', err);
    showLoginError('Não foi possível conectar ao servidor. Tente novamente.');
  } finally {
    if (btnLogin) {
      btnLogin.disabled = false;
      btnText.style.display   = 'inline';
      btnLoader.style.display = 'none';
    }
  }
}

// ── Logout ────────────────────────────────────
function logout() {
  sessionStorage.removeItem('admin_token');
  sessionStorage.removeItem('admin_nome');
  sessionStorage.removeItem('admin_email');
  window.location.href = '/logout';
}

// ── Proteção de rota ──────────────────────────
function requireAuth() {
  const token = sessionStorage.getItem('admin_token');
  if (!token) {
    window.location.href = '/login';
    return null;
  }
  return token;
}

// ── Cabeçalho autenticado para fetch ──────────
function authHeaders() {
  return { 'Content-Type': 'application/json' };
}

// ── Helpers ───────────────────────────────────
function showLoginError(msg) {
  // BUG CORRIGIDO: ids corretos são "authError" e "authErrorMsg" (estava "login-error")
  const errorDiv = document.getElementById('authError');
  const errorMsg = document.getElementById('authErrorMsg');
  if (errorDiv && errorMsg) {
    errorMsg.textContent = msg;
    errorDiv.classList.add('show');
  }
}

function hideLoginError() {
  const errorDiv = document.getElementById('authError');
  if (errorDiv) errorDiv.classList.remove('show');
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}