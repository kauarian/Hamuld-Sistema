// db_api.js — Centralized API helper for all fetch calls

const API = {
    base: '',

    async get(url) {
        const res = await fetch(this.base + url, { credentials: 'include' });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    },

    async post(url, data) {
        const res = await fetch(this.base + url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    },

    async put(url, data) {
        const res = await fetch(this.base + url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
            body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    },

    async delete(url) {
        const res = await fetch(this.base + url, {
            method: 'DELETE',
            credentials: 'include'
        });
        if (!res.ok) throw new Error(await res.text());
        return res.json();
    }
};

// Auth
const Auth = {
    async login(email, senha) {
        return API.post('/api/login', { email, senha });
    },
    async logout() {
        return API.post('/api/logout', {});
    }
};

// Dashboard
const Dashboard = {
    async getStats() {
        return API.get('/api/dashboard/stats');
    }
};

// Produtos
const Produtos = {
    async listar(busca = '') {
        return API.get(`/api/produtos${busca ? '?busca=' + encodeURIComponent(busca) : ''}`);
    },
    async criar(data) {
        return API.post('/api/produtos', data);
    },
    async atualizar(id, data) {
        return API.put(`/api/produtos/${id}`, data);
    },
    async excluir(id) {
        return API.delete(`/api/produtos/${id}`);
    }
};

// Categorias
const Categorias = {
    async listar() {
        return API.get('/api/categorias');
    }
};

// Clientes
const Clientes = {
    async listar(busca = '') {
        return API.get(`/api/clientes${busca ? '?busca=' + encodeURIComponent(busca) : ''}`);
    },
    async criar(data) {
        return API.post('/api/clientes', data);
    },
    async atualizar(id, data) {
        return API.put(`/api/clientes/${id}`, data);
    },
    async excluir(id) {
        return API.delete(`/api/clientes/${id}`);
    }
};

// Vendas / Pedidos
const Vendas = {
    async listar() {
        return API.get('/api/pedidos');
    },
    async criar(data) {
        return API.post('/api/pedidos', data);
    },
    async historico() {
        return API.get('/api/pedidos/historico');
    }
};

// Estoque
const Estoque = {
    async listar() {
        return API.get('/api/estoque');
    },
    async atualizar(variacaoId, quantidade) {
        return API.put(`/api/estoque/${variacaoId}`, { quantidade });
    }
};

// Variacoes
const Variacoes = {
    async listarPorProduto(produtoId) {
        return API.get(`/api/variacoes/${produtoId}`);
    },
    async criar(data) {
        return API.post('/api/variacoes', data);
    },
    async excluir(id) {
        return API.delete(`/api/variacoes/${id}`);
    }
};