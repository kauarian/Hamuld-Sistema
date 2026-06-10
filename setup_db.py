import sqlite3, hashlib, os

DB_PATH = os.path.join(os.path.dirname(__file__), 'roupas.db')

def h(s): return hashlib.sha256(s.encode()).hexdigest()

if os.path.exists(DB_PATH):
    os.remove(DB_PATH)

conn = sqlite3.connect(DB_PATH)
c = conn.cursor()

c.executescript('''
    CREATE TABLE admin (
        id        INTEGER PRIMARY KEY AUTOINCREMENT,
        nome      TEXT,
        email     TEXT,
        senha     TEXT,
        permissao TEXT DEFAULT 'total'
    );

    CREATE TABLE categorias (
        id   INTEGER PRIMARY KEY AUTOINCREMENT,
        nome TEXT
    );

    CREATE TABLE produtos (
        id           INTEGER PRIMARY KEY AUTOINCREMENT,
        nome         TEXT,
        preco        REAL,
        categoria_id INTEGER,
        created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE variacoes_produto (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        produto_id     INTEGER,
        tamanho        TEXT DEFAULT 'Único',
        cor            TEXT DEFAULT 'Padrão',
        estoque        INTEGER DEFAULT 0,
        estoque_minimo INTEGER DEFAULT 5,
        sku            TEXT
    );

    CREATE TABLE clientes (
        id       INTEGER PRIMARY KEY AUTOINCREMENT,
        nome     TEXT,
        email    TEXT,
        telefone TEXT
    );

    CREATE TABLE pedidos (
        id              INTEGER PRIMARY KEY AUTOINCREMENT,
        cliente_id      INTEGER,
        valor_total     REAL,
        forma_pagamento TEXT DEFAULT 'dinheiro',
        status          TEXT DEFAULT 'concluido',
        data            DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE itens_pedido (
        id             INTEGER PRIMARY KEY AUTOINCREMENT,
        pedido_id      INTEGER,
        variacao_id    INTEGER,
        quantidade     INTEGER,
        preco_unitario REAL
    );
''')

# Admin
c.execute("INSERT INTO admin (nome,email,senha) VALUES (?,?,?)",
          ('Administrador','admin@hamuld.com', h('admin123')))

# Categorias
for cat in ['Camisetas','Calças','Vestidos','Acessórios','Calçados','Bolsas','Jaquetas']:
    c.execute("INSERT INTO categorias (nome) VALUES (?)", (cat,))

conn.commit()
conn.close()
print("✅ roupas.db criado!")
print("   admin@hamuld.com / admin123")