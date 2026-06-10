from flask import Flask, render_template, request, redirect, url_for, session, jsonify, flash
from werkzeug.security import check_password_hash, generate_password_hash
import sqlite3
import hashlib
import os
from datetime import datetime

app = Flask(__name__)
app.secret_key = 'hamuld_store_secret_2024'

DB_PATH = os.path.join(os.path.dirname(__file__), 'roupas.db')

def init_db():
    """Cria o banco e tabelas se não existirem, com admin padrão."""
    conn = sqlite3.connect(DB_PATH)
    conn.executescript('''
        CREATE TABLE IF NOT EXISTS admin (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            senha TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS categorias (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL UNIQUE
        );
        CREATE TABLE IF NOT EXISTS produtos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            preco REAL NOT NULL DEFAULT 0,
            categoria_id INTEGER REFERENCES categorias(id)
        );
        CREATE TABLE IF NOT EXISTS variacoes_produto (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            produto_id INTEGER NOT NULL REFERENCES produtos(id),
            estoque INTEGER NOT NULL DEFAULT 0,
            estoque_minimo INTEGER NOT NULL DEFAULT 5
        );
        CREATE TABLE IF NOT EXISTS clientes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            nome TEXT NOT NULL,
            email TEXT,
            telefone TEXT
        );
        CREATE TABLE IF NOT EXISTS pedidos (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            cliente_id INTEGER NOT NULL REFERENCES clientes(id),
            valor_total REAL NOT NULL DEFAULT 0,
            forma_pagamento TEXT DEFAULT \'dinheiro\',
            status TEXT DEFAULT \'concluido\',
            data TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        );
        CREATE TABLE IF NOT EXISTS itens_pedido (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
            variacao_id INTEGER NOT NULL REFERENCES variacoes_produto(id),
            quantidade INTEGER NOT NULL DEFAULT 1,
            preco_unitario REAL NOT NULL DEFAULT 0
        );
    ''')
    admin = conn.execute('SELECT id FROM admin LIMIT 1').fetchone()
    if not admin:
        senha_hash = hashlib.sha256('admin123'.encode()).hexdigest()
        conn.execute(
            'INSERT INTO admin (nome, email, senha) VALUES (?,?,?)',
            ('Administrador', 'admin@hamuld.com', senha_hash)
        )
    conn.commit()
    conn.close()

init_db()

def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn

def hash_password(password):
    return hashlib.sha256(password.encode()).hexdigest()

def login_required(f):
    from functools import wraps
    @wraps(f)
    def decorated(*args, **kwargs):
        if 'admin_id' not in session:
            # Rotas de API retornam JSON, não redirect
            if request.path.startswith('/api/'):
                return jsonify({'erro': 'Não autenticado.'}), 401
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated

# ─────────────────────────────────────────────
# AUTH
# ─────────────────────────────────────────────

@app.route('/', methods=['GET', 'POST'])
@app.route('/login', methods=['GET', 'POST'])
def login():
    error = None
    if request.method == 'POST':
        email = request.form.get('email', '').strip()
        senha = request.form.get('senha', '')
        if not email or not senha:
            error = 'Preencha todos os campos.'
        else:
            db = get_db()
            admin = db.execute('SELECT * FROM admin WHERE email = ?', (email,)).fetchone()
            db.close()
            if not admin:
                error = 'E-mail não encontrado.'
            elif admin['senha'] != hash_password(senha):
                error = 'Senha incorreta.'
            else:
                session['admin_id'] = admin['id']
                session['admin_nome'] = admin['nome']
                return redirect(url_for('dashboard'))
    return render_template('login.html', error=error)

@app.route('/logout')
def logout():
    session.clear()
    return redirect(url_for('login'))

# ─────────────────────────────────────────────
# DASHBOARD
# ─────────────────────────────────────────────

@app.route('/dashboard')
@login_required
def dashboard():
    db = get_db()
    total_vendas   = db.execute('SELECT COALESCE(SUM(valor_total),0) as total FROM pedidos').fetchone()['total']
    total_pedidos  = db.execute('SELECT COUNT(*) as c FROM pedidos').fetchone()['c']
    total_produtos = db.execute('SELECT COUNT(*) as c FROM produtos').fetchone()['c']
    total_clientes = db.execute('SELECT COUNT(*) as c FROM clientes').fetchone()['c']
    sem_estoque    = db.execute('SELECT COUNT(*) as c FROM variacoes_produto WHERE estoque = 0').fetchone()['c']
    produto_mais_vendido = db.execute('''
        SELECT p.nome, SUM(ip.quantidade) as total_vendido
        FROM itens_pedido ip
        JOIN variacoes_produto vp ON ip.variacao_id = vp.id
        JOIN produtos p ON vp.produto_id = p.id
        GROUP BY p.id ORDER BY total_vendido DESC LIMIT 1
    ''').fetchone()
    vendas_recentes = db.execute('''
        SELECT pe.id, c.nome as cliente, p.nome as produto,
               ip.quantidade, pe.valor_total, pe.data
        FROM pedidos pe
        JOIN clientes c ON pe.cliente_id = c.id
        LEFT JOIN itens_pedido ip ON ip.pedido_id = pe.id
        LEFT JOIN variacoes_produto vp ON ip.variacao_id = vp.id
        LEFT JOIN produtos p ON vp.produto_id = p.id
        ORDER BY pe.data DESC LIMIT 5
    ''').fetchall()
    estoque_critico = db.execute('''
        SELECT p.nome, vp.estoque, vp.estoque_minimo
        FROM variacoes_produto vp
        JOIN produtos p ON vp.produto_id = p.id
        WHERE vp.estoque <= vp.estoque_minimo
        ORDER BY vp.estoque ASC LIMIT 10
    ''').fetchall()
    db.close()
    return render_template('dashboard.html',
        total_vendas=total_vendas, total_pedidos=total_pedidos,
        total_produtos=total_produtos, total_clientes=total_clientes,
        sem_estoque=sem_estoque,
        produto_mais_vendido=produto_mais_vendido,
        vendas_recentes=vendas_recentes,
        estoque_critico=estoque_critico,
        admin_nome=session.get('admin_nome','Admin'))

# ─────────────────────────────────────────────
# PRODUTOS (páginas HTML)
# ─────────────────────────────────────────────

@app.route('/produtos')
@login_required
def produtos():
    return render_template('produtos.html', admin_nome=session.get('admin_nome','Admin'))

@app.route('/produtos/<int:id>/excluir', methods=['POST'])
@login_required
def excluir_produto(id):
    db = get_db()
    db.execute('DELETE FROM variacoes_produto WHERE produto_id=?', (id,))
    db.execute('DELETE FROM produtos WHERE id=?', (id,))
    db.commit()
    db.close()
    return jsonify({'ok': True})

# ─────────────────────────────────────────────
# CLIENTES (páginas HTML)
# ─────────────────────────────────────────────

@app.route('/clientes')
@login_required
def clientes():
    return render_template('clientes.html', admin_nome=session.get('admin_nome','Admin'))

# ─────────────────────────────────────────────
# VENDAS (páginas HTML)
# ─────────────────────────────────────────────

@app.route('/vendas')
@login_required
def vendas():
    return render_template('vendas.html', admin_nome=session.get('admin_nome','Admin'))

# ─────────────────────────────────────────────
# ESTOQUE (páginas HTML)
# ─────────────────────────────────────────────

@app.route('/estoque')
@login_required
def estoque():
    return render_template('estoque.html', admin_nome=session.get('admin_nome','Admin'))

# ─────────────────────────────────────────────
# HISTÓRICO / CONSULTAS (páginas HTML)
# ─────────────────────────────────────────────

@app.route('/historico')
@app.route('/consultas')
@login_required
def consultas():
    return render_template('consultas.html', admin_nome=session.get('admin_nome','Admin'))

# ═════════════════════════════════════════════
# API JSON — usada pelos arquivos .js
# ═════════════════════════════════════════════

# ── Dashboard stats ───────────────────────────
@app.route('/api/dashboard/stats')
@login_required
def api_dashboard_stats():
    db = get_db()
    total_vendas   = db.execute('SELECT COALESCE(SUM(valor_total),0) as t FROM pedidos').fetchone()['t']
    total_pedidos  = db.execute('SELECT COUNT(*) as c FROM pedidos').fetchone()['c']
    total_produtos = db.execute('SELECT COUNT(*) as c FROM produtos').fetchone()['c']
    total_clientes = db.execute('SELECT COUNT(*) as c FROM clientes').fetchone()['c']
    sem_estoque    = db.execute('SELECT COUNT(*) as c FROM variacoes_produto WHERE estoque = 0').fetchone()['c']
    mais_vendido   = db.execute('''
        SELECT p.nome, SUM(ip.quantidade) as total_vendido
        FROM itens_pedido ip
        JOIN variacoes_produto vp ON ip.variacao_id = vp.id
        JOIN produtos p ON vp.produto_id = p.id
        GROUP BY p.id ORDER BY total_vendido DESC LIMIT 1
    ''').fetchone()
    vendas_recentes = db.execute('''
        SELECT pe.id, c.nome as cliente_nome,
               p.nome as produto_nome, ip.quantidade,
               pe.valor_total as total, pe.data
        FROM pedidos pe
        JOIN clientes c ON pe.cliente_id = c.id
        LEFT JOIN itens_pedido ip ON ip.pedido_id = pe.id
        LEFT JOIN variacoes_produto vp ON ip.variacao_id = vp.id
        LEFT JOIN produtos p ON vp.produto_id = p.id
        ORDER BY pe.data DESC LIMIT 5
    ''').fetchall()
    estoque_critico = db.execute('''
        SELECT p.nome, vp.estoque, vp.estoque_minimo
        FROM variacoes_produto vp
        JOIN produtos p ON vp.produto_id = p.id
        WHERE vp.estoque <= vp.estoque_minimo
        ORDER BY vp.estoque ASC LIMIT 8
    ''').fetchall()
    db.close()
    return jsonify({
        'total_vendas':   float(total_vendas),
        'total_pedidos':  total_pedidos,
        'total_produtos': total_produtos,
        'total_clientes': total_clientes,
        'sem_estoque':    sem_estoque,
        'mais_vendido':   dict(mais_vendido) if mais_vendido else None,
        'vendas_recentes':  [dict(r) for r in vendas_recentes],
        'estoque_critico':  [dict(r) for r in estoque_critico],
    })

# ── Gráfico de Vendas por Mês ─────────────────
@app.route('/api/dashboard/vendas-mensais')
@login_required
def api_vendas_mensais():
    db = get_db()
    rows = db.execute('''
        SELECT strftime('%Y-%m', data) as mes,
               COUNT(*) as total_pedidos,
               COALESCE(SUM(valor_total), 0) as total_valor
        FROM pedidos
        GROUP BY mes
        ORDER BY mes ASC
        LIMIT 12
    ''').fetchall()
    db.close()
    return jsonify([dict(r) for r in rows])

# ── Produtos API ──────────────────────────────
@app.route('/api/produtos', methods=['GET'])
@login_required
def api_listar_produtos():
    q = request.args.get('busca', '')
    db = get_db()
    sql = '''
        SELECT p.id, p.nome, p.preco,
               cat.nome as categoria,
               COALESCE(SUM(vp.estoque), 0) as quantidade,
               COALESCE(SUM(ip_sum.total_vendido), 0) as total_vendas
        FROM produtos p
        LEFT JOIN categorias cat ON p.categoria_id = cat.id
        LEFT JOIN variacoes_produto vp ON vp.produto_id = p.id
        LEFT JOIN (
            SELECT vp2.produto_id, SUM(ip.quantidade) as total_vendido
            FROM itens_pedido ip
            JOIN variacoes_produto vp2 ON ip.variacao_id = vp2.id
            GROUP BY vp2.produto_id
        ) ip_sum ON ip_sum.produto_id = p.id
    '''
    params = []
    if q:
        sql += ' WHERE p.nome LIKE ? OR cat.nome LIKE ?'
        params = [f'%{q}%', f'%{q}%']
    sql += ' GROUP BY p.id ORDER BY p.nome'
    rows = db.execute(sql, params).fetchall()
    db.close()
    return jsonify({'produtos': [dict(r) for r in rows]})

@app.route('/api/produtos', methods=['POST'])
@login_required
def api_criar_produto():
    data = request.get_json()
    nome      = (data.get('nome') or '').strip()
    preco     = float(data.get('preco', 0))
    quantidade = int(data.get('quantidade', 0))
    categoria  = (data.get('categoria') or '').strip()
    if not nome or preco <= 0:
        return jsonify({'erro': 'Nome e preço são obrigatórios.'}), 400
    db = get_db()
    # get or create category
    cat = db.execute('SELECT id FROM categorias WHERE nome=?', (categoria,)).fetchone()
    if cat:
        cat_id = cat['id']
    elif categoria:
        cur = db.execute('INSERT INTO categorias (nome) VALUES (?)', (categoria,))
        cat_id = cur.lastrowid
    else:
        cat_id = None
    cur = db.execute('INSERT INTO produtos (nome, preco, categoria_id) VALUES (?,?,?)', (nome, preco, cat_id))
    produto_id = cur.lastrowid
    db.execute('INSERT INTO variacoes_produto (produto_id, estoque, estoque_minimo) VALUES (?,?,?)',
               (produto_id, quantidade, 5))
    db.commit()
    db.close()
    return jsonify({'sucesso': True, 'id': produto_id})

@app.route('/api/produtos/<int:id>', methods=['PUT'])
@login_required
def api_editar_produto(id):
    data = request.get_json()
    nome      = (data.get('nome') or '').strip()
    preco     = float(data.get('preco', 0))
    quantidade = int(data.get('quantidade', 0))
    categoria  = (data.get('categoria') or '').strip()
    if not nome or preco <= 0:
        return jsonify({'erro': 'Nome e preço são obrigatórios.'}), 400
    db = get_db()
    cat = db.execute('SELECT id FROM categorias WHERE nome=?', (categoria,)).fetchone()
    if cat:
        cat_id = cat['id']
    elif categoria:
        cur = db.execute('INSERT INTO categorias (nome) VALUES (?)', (categoria,))
        cat_id = cur.lastrowid
    else:
        cat_id = None
    db.execute('UPDATE produtos SET nome=?, preco=?, categoria_id=? WHERE id=?', (nome, preco, cat_id, id))
    db.execute('UPDATE variacoes_produto SET estoque=? WHERE produto_id=?', (quantidade, id))
    db.commit()
    db.close()
    return jsonify({'sucesso': True})

@app.route('/api/produtos/<int:id>', methods=['DELETE'])
@login_required
def api_excluir_produto(id):
    db = get_db()
    db.execute('DELETE FROM variacoes_produto WHERE produto_id=?', (id,))
    db.execute('DELETE FROM produtos WHERE id=?', (id,))
    db.commit()
    db.close()
    return jsonify({'sucesso': True})

# ── Categorias API ────────────────────────────
@app.route('/api/categorias')
@login_required
def api_categorias():
    db = get_db()
    rows = db.execute('SELECT * FROM categorias ORDER BY nome').fetchall()
    db.close()
    return jsonify({'categorias': [dict(r) for r in rows]})

# ── Clientes API ──────────────────────────────
@app.route('/api/clientes', methods=['GET'])
@login_required
def api_listar_clientes():
    q = request.args.get('busca', '')
    db = get_db()
    sql = '''
        SELECT c.id, c.nome, c.email, c.telefone,
               COALESCE(SUM(pe.valor_total), 0) as total_compras
        FROM clientes c
        LEFT JOIN pedidos pe ON pe.cliente_id = c.id
    '''
    params = []
    if q:
        sql += ' WHERE c.nome LIKE ? OR c.email LIKE ? OR c.telefone LIKE ?'
        params = [f'%{q}%', f'%{q}%', f'%{q}%']
    sql += ' GROUP BY c.id ORDER BY c.nome'
    rows = db.execute(sql, params).fetchall()
    db.close()
    return jsonify({'clientes': [dict(r) for r in rows]})

@app.route('/api/clientes', methods=['POST'])
@login_required
def api_criar_cliente():
    data = request.get_json()
    nome     = (data.get('nome') or '').strip()
    email    = (data.get('email') or '').strip()
    telefone = (data.get('telefone') or '').strip()
    if not nome:
        return jsonify({'erro': 'Nome é obrigatório.'}), 400
    db = get_db()
    cur = db.execute('INSERT INTO clientes (nome, email, telefone) VALUES (?,?,?)', (nome, email, telefone))
    db.commit()
    db.close()
    return jsonify({'sucesso': True, 'id': cur.lastrowid})

@app.route('/api/clientes/<int:id>', methods=['PUT'])
@login_required
def api_editar_cliente(id):
    data = request.get_json()
    nome     = (data.get('nome') or '').strip()
    email    = (data.get('email') or '').strip()
    telefone = (data.get('telefone') or '').strip()
    if not nome:
        return jsonify({'erro': 'Nome é obrigatório.'}), 400
    db = get_db()
    db.execute('UPDATE clientes SET nome=?, email=?, telefone=? WHERE id=?', (nome, email, telefone, id))
    db.commit()
    db.close()
    return jsonify({'sucesso': True})

@app.route('/api/clientes/<int:id>', methods=['DELETE'])
@login_required
def api_excluir_cliente(id):
    db = get_db()
    db.execute('DELETE FROM clientes WHERE id=?', (id,))
    db.commit()
    db.close()
    return jsonify({'sucesso': True})

# ── Pedidos / Vendas API ──────────────────────
@app.route('/api/pedidos', methods=['GET'])
@login_required
def api_listar_pedidos():
    db = get_db()
    rows = db.execute('''
        SELECT pe.id, c.nome as cliente_nome,
               p.nome as produto_nome, ip.quantidade,
               pe.valor_total as total, pe.data
        FROM pedidos pe
        JOIN clientes c ON pe.cliente_id = c.id
        LEFT JOIN itens_pedido ip ON ip.pedido_id = pe.id
        LEFT JOIN variacoes_produto vp ON ip.variacao_id = vp.id
        LEFT JOIN produtos p ON vp.produto_id = p.id
        ORDER BY pe.data DESC
    ''').fetchall()
    db.close()
    return jsonify({'vendas': [dict(r) for r in rows]})

@app.route('/api/pedidos', methods=['POST'])
@login_required
def api_criar_pedido():
    data       = request.get_json()
    cliente_id = data.get('cliente_id')
    produto_id = data.get('produto_id')   # produto.id (não variação)
    quantidade = int(data.get('quantidade', 1))
    if not cliente_id or not produto_id:
        return jsonify({'erro': 'Cliente e produto são obrigatórios.'}), 400
    db = get_db()
    vp = db.execute(
        'SELECT * FROM variacoes_produto WHERE produto_id=? LIMIT 1', (produto_id,)
    ).fetchone()
    if not vp:
        db.close()
        return jsonify({'erro': 'Produto sem variação cadastrada.'}), 400
    if vp['estoque'] < quantidade:
        db.close()
        return jsonify({'erro': f'Estoque insuficiente. Disponível: {vp["estoque"]}'}), 400
    preco = db.execute('SELECT preco FROM produtos WHERE id=?', (produto_id,)).fetchone()['preco']
    valor_total = preco * quantidade
    cur = db.execute(
        'INSERT INTO pedidos (cliente_id, valor_total, forma_pagamento, status) VALUES (?,?,?,?)',
        (cliente_id, valor_total, 'dinheiro', 'concluido')
    )
    pedido_id = cur.lastrowid
    db.execute('INSERT INTO itens_pedido (pedido_id, variacao_id, quantidade, preco_unitario) VALUES (?,?,?,?)',
               (pedido_id, vp['id'], quantidade, preco))
    db.execute('UPDATE variacoes_produto SET estoque = estoque - ? WHERE id=?', (quantidade, vp['id']))
    db.commit()
    db.close()
    return jsonify({'sucesso': True, 'pedido_id': pedido_id, 'total': valor_total})

@app.route('/api/pedidos/historico')
@login_required
def api_historico():
    db = get_db()
    rows = db.execute('''
        SELECT pe.id, c.nome as cliente_nome,
               p.nome as produto_nome, ip.quantidade,
               pe.valor_total as total, pe.data
        FROM pedidos pe
        JOIN clientes c ON pe.cliente_id = c.id
        LEFT JOIN itens_pedido ip ON ip.pedido_id = pe.id
        LEFT JOIN variacoes_produto vp ON ip.variacao_id = vp.id
        LEFT JOIN produtos p ON vp.produto_id = p.id
        ORDER BY pe.data DESC
    ''').fetchall()
    db.close()
    return jsonify({'vendas': [dict(r) for r in rows]})

# ── Estoque API ───────────────────────────────
@app.route('/api/estoque')
@login_required
def api_estoque():
    db = get_db()
    rows = db.execute('''
        SELECT p.id, p.nome, p.preco,
               cat.nome as categoria,
               COALESCE(SUM(vp.estoque), 0) as quantidade,
               COALESCE(MIN(vp.estoque_minimo), 5) as estoque_minimo
        FROM produtos p
        LEFT JOIN categorias cat ON p.categoria_id = cat.id
        LEFT JOIN variacoes_produto vp ON vp.produto_id = p.id
        GROUP BY p.id ORDER BY vp.estoque ASC
    ''').fetchall()
    db.close()
    return jsonify({'produtos': [dict(r) for r in rows]})

@app.route('/api/estoque/<int:id>', methods=['PUT'])
@login_required
def api_atualizar_estoque(id):
    data = request.get_json()
    quantidade = int(data.get('quantidade', 0))
    db = get_db()
    db.execute('UPDATE variacoes_produto SET estoque=? WHERE id=?', (quantidade, id))
    db.commit()
    db.close()
    return jsonify({'sucesso': True})

# ── Variacoes API ─────────────────────────────
@app.route('/api/variacoes/<int:produto_id>')
@login_required
def api_variacoes(produto_id):
    db = get_db()
    rows = db.execute('SELECT * FROM variacoes_produto WHERE produto_id=?', (produto_id,)).fetchall()
    db.close()
    return jsonify({'variacoes': [dict(r) for r in rows]})

# ── Dashboard Chart API ───────────────────────
@app.route('/api/dashboard/vendas-por-mes')
@login_required
def api_vendas_por_mes():
    db = get_db()
    rows = db.execute('''
        SELECT
            strftime('%Y-%m', data) as mes,
            COUNT(*) as quantidade,
            COALESCE(SUM(valor_total), 0) as valor
        FROM pedidos
        GROUP BY mes
        ORDER BY mes ASC
        LIMIT 12
    ''').fetchall()
    db.close()
    return jsonify({'vendas': [dict(r) for r in rows]})

if __name__ == '__main__':
    app.run(debug=True, port=5000)