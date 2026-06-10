// utils.js — Shared utility functions

function formatCurrency(value) {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value || 0);
}

function formatDate(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

function formatDateShort(dateStr) {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return d.toLocaleDateString('pt-BR');
}

function showToast(message, type = 'success') {
    let container = document.getElementById('toast-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'toast-container';
        container.style.cssText = 'position:fixed;top:24px;right:24px;z-index:9999;display:flex;flex-direction:column;gap:10px;';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    const icons = { success: '✓', error: '✕', warning: '⚠', info: 'ℹ' };
    const colors = {
        success: 'linear-gradient(135deg,#1a6b3c,#2d9e61)',
        error: 'linear-gradient(135deg,#7b1a1a,#c0392b)',
        warning: 'linear-gradient(135deg,#7a5200,#e67e22)',
        info: 'linear-gradient(135deg,#1a3a6b,#2980b9)'
    };

    toast.style.cssText = `
        display:flex;align-items:center;gap:12px;padding:14px 20px;border-radius:10px;
        background:${colors[type] || colors.info};color:#fff;font-family:'Sora',sans-serif;
        font-size:14px;font-weight:500;box-shadow:0 8px 32px rgba(0,0,0,0.3);
        animation:slideIn .3s ease;min-width:260px;max-width:380px;
    `;
    toast.innerHTML = `<span style="font-size:18px;font-weight:700">${icons[type]}</span><span>${message}</span>`;

    if (!document.getElementById('toast-style')) {
        const s = document.createElement('style');
        s.id = 'toast-style';
        s.textContent = `@keyframes slideIn{from{transform:translateX(110%);opacity:0}to{transform:translateX(0);opacity:1}}@keyframes slideOut{from{transform:translateX(0);opacity:1}to{transform:translateX(110%);opacity:0}}`;
        document.head.appendChild(s);
    }

    container.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'slideOut .3s ease forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

function showConfirm(message, onConfirm) {
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.7);z-index:10000;display:flex;align-items:center;justify-content:center;';
    overlay.innerHTML = `
        <div style="background:#1a1a2e;border:1px solid #333;border-radius:16px;padding:32px;max-width:400px;width:90%;text-align:center;">
            <div style="font-size:40px;margin-bottom:16px;">⚠️</div>
            <p style="color:#e0e0e0;font-family:'Sora',sans-serif;font-size:16px;margin-bottom:24px;line-height:1.5">${message}</p>
            <div style="display:flex;gap:12px;justify-content:center">
                <button id="confirm-cancel" style="padding:10px 28px;border-radius:8px;border:1px solid #444;background:transparent;color:#999;font-family:'Sora',sans-serif;cursor:pointer;font-size:14px;">Cancelar</button>
                <button id="confirm-ok" style="padding:10px 28px;border-radius:8px;border:none;background:linear-gradient(135deg,#c0392b,#922b21);color:#fff;font-family:'Sora',sans-serif;cursor:pointer;font-size:14px;font-weight:600;">Confirmar</button>
            </div>
        </div>
    `;
    document.body.appendChild(overlay);
    document.getElementById('confirm-ok').onclick = () => { overlay.remove(); onConfirm(); };
    document.getElementById('confirm-cancel').onclick = () => overlay.remove();
}

function openModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) { m.style.display = 'flex'; setTimeout(() => m.classList.add('active'), 10); }
}

function closeModal(modalId) {
    const m = document.getElementById(modalId);
    if (m) { m.classList.remove('active'); setTimeout(() => m.style.display = 'none', 300); }
}

function validateForm(fields) {
    let valid = true;
    fields.forEach(({ id, label, min, regex, regexMsg }) => {
        const el = document.getElementById(id);
        if (!el) return;
        const val = el.value.trim();
        el.classList.remove('input-error');
        const errId = id + '-err';
        let errEl = document.getElementById(errId);
        if (!errEl) {
            errEl = document.createElement('span');
            errEl.id = errId;
            errEl.style.cssText = 'color:#e74c3c;font-size:12px;margin-top:4px;display:block;';
            el.parentNode.insertBefore(errEl, el.nextSibling);
        }
        if (!val) {
            el.classList.add('input-error');
            errEl.textContent = `${label} é obrigatório.`;
            valid = false;
        } else if (min && val.length < min) {
            el.classList.add('input-error');
            errEl.textContent = `${label} deve ter ao menos ${min} caracteres.`;
            valid = false;
        } else if (regex && !regex.test(val)) {
            el.classList.add('input-error');
            errEl.textContent = regexMsg || `${label} inválido.`;
            valid = false;
        } else {
            errEl.textContent = '';
        }
    });
    return valid;
}

function setLoading(btn, loading, text = 'Aguarde...') {
    if (loading) {
        btn.disabled = true;
        btn.dataset.original = btn.textContent;
        btn.innerHTML = `<span style="display:inline-flex;align-items:center;gap:8px"><span class="spinner-small"></span>${text}</span>`;
    } else {
        btn.disabled = false;
        btn.textContent = btn.dataset.original || 'Salvar';
    }
}