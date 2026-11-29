const express = require('express');
const session = require('express-session');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const SESSION_SECRET = process.env.SESSION_SECRET;
const DATA_FILE = path.join(__dirname, 'data.json');

if (!ADMIN_PASSWORD || !SESSION_SECRET) {
  console.error('Configure ADMIN_PASSWORD e SESSION_SECRET nas variáveis de ambiente.');
  process.exit(1);
}

app.set('trust proxy', 1);
app.use(express.json({limit:'20kb'}));
app.use(session({
  name: 'guicheweb.sid',
  secret: SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', secure: 'auto', maxAge: 2 * 60 * 60 * 1000 }
}));

const defaults = {
  event: 'Manifesto Musical — Brasília',
  date: '12/09/2026',
  ticket: 'Arquibancada Inferior (Solidária) - 2 LOTE + 1KG DE ALIMENTO',
  sector: 'Arquibancada Inferior',
  sender: 'Laura Esther Castro Santos',
  status: 'LIBERADO'
};
function readData() {
  try { return {...defaults, ...JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'))}; }
  catch { return defaults; }
}
function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}
function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) return next();
  return res.status(401).json({error:'Acesso não autorizado.'});
}

app.get('/api/ticket', (req, res) => res.json(readData()));
app.post('/api/admin/login', (req, res) => {
  const password = String(req.body?.password || '');
  if (password !== ADMIN_PASSWORD) return res.status(401).json({error:'Senha incorreta.'});
  req.session.isAdmin = true;
  res.json({ok:true});
});
app.post('/api/admin/logout', (req, res) => {
  req.session.destroy(() => res.json({ok:true}));
});
app.put('/api/admin/ticket', requireAdmin, (req, res) => {
  const allowed = ['event','date','ticket','sector','sender','status'];
  const data = {};
  for (const key of allowed) data[key] = String(req.body?.[key] || '').trim().slice(0, 180);
  if (allowed.some(k => !data[k])) return res.status(400).json({error:'Preencha todos os campos.'});
  if (!['LIBERADO','PENDENTE','RECEBIDO'].includes(data.status))
    return res.status(400).json({error:'Situação inválida.'});
  writeData(data);
  res.json({ok:true});
});

app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, 'admin.html')));
app.use(express.static(__dirname, {index:'index.html'}));
app.listen(PORT, () => console.log(`Guichê Web disponível na porta ${PORT}`));
