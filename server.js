const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'change_this_secret_for_production';
const CORS_ORIGIN = process.env.CORS_ORIGIN || '*';

app.use(cors({
  origin: CORS_ORIGIN === '*' ? true : CORS_ORIGIN.split(',').map(v => v.trim()),
  credentials: false
}));
app.use(express.json());

const dataDir = path.join(__dirname, 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = path.join(dataDir, 'magicraft.db');
const db = new Database(dbPath);

db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL UNIQUE,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'player',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
)
`);

function createToken(user) {
  return jwt.sign(
    { id: user.id, nickname: user.nickname, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : null;

  if (!token) {
    return res.status(401).json({ error: 'Требуется токен' });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (error) {
    return res.status(401).json({ error: 'Неверный или истёкший токен' });
  }
}

app.get('/', (req, res) => {
  res.send('Magicraft backend is running');
});

app.get('/api/health', (req, res) => {
  res.json({ ok: true, project: 'Magicraft backend', time: new Date().toISOString() });
});

app.post('/api/register', async (req, res) => {
  const { nickname, email, password } = req.body;

  if (!nickname || !email || !password) {
    return res.status(400).json({ error: 'Заполни nickname, email и password' });
  }

  const cleanNickname = String(nickname).trim();
  const cleanEmail = String(email).trim().toLowerCase();

  if (cleanNickname.length < 3) {
    return res.status(400).json({ error: 'Ник должен быть не короче 3 символов' });
  }

  if (String(password).length < 6) {
    return res.status(400).json({ error: 'Пароль должен быть не короче 6 символов' });
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ? OR nickname = ?').get(cleanEmail, cleanNickname);
  if (existing) {
    return res.status(409).json({ error: 'Пользователь с таким email или ником уже существует' });
  }

  const passwordHash = await bcrypt.hash(String(password), 10);

  const result = db
    .prepare('INSERT INTO users (nickname, email, password_hash) VALUES (?, ?, ?)')
    .run(cleanNickname, cleanEmail, passwordHash);

  const user = db
    .prepare('SELECT id, nickname, email, role, created_at FROM users WHERE id = ?')
    .get(result.lastInsertRowid);

  const token = createToken(user);

  res.status(201).json({ message: 'Регистрация успешна', token, user });
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Заполни email и password' });
  }

  const cleanEmail = String(email).trim().toLowerCase();
  const userRow = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);

  if (!userRow) {
    return res.status(401).json({ error: 'Неверный email или пароль' });
  }

  const ok = await bcrypt.compare(String(password), userRow.password_hash);
  if (!ok) {
    return res.status(401).json({ error: 'Неверный email или пароль' });
  }

  const user = {
    id: userRow.id,
    nickname: userRow.nickname,
    email: userRow.email,
    role: userRow.role,
    created_at: userRow.created_at
  };

  const token = createToken(user);
  res.json({ message: 'Вход выполнен', token, user });
});

app.get('/api/profile', authMiddleware, (req, res) => {
  const user = db
    .prepare('SELECT id, nickname, email, role, created_at FROM users WHERE id = ?')
    .get(req.user.id);

  if (!user) {
    return res.status(404).json({ error: 'Пользователь не найден' });
  }

  res.json({ user });
});

app.listen(PORT, () => {
  console.log(`Magicraft backend started on http://localhost:${PORT}`);
});
