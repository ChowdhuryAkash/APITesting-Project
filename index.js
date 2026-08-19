/*
Comprehensive Express API testing server.

Purpose: single-file API playground containing many endpoint types (REST CRUD, headers, query/path params,
file upload, webhook, echo, XML responses, SSE, WebSocket, GraphQL) using static in-memory data (no DB).

Usage examples are provided above each route as comments showing request headers/bodies and sample responses.

Static credentials:
  email: saic@example.com
  password: prduc

Run:
  npm install
  node index.js

*/

const express = require('express');
const cors = require('cors');
const multer = require('multer');
const http = require('http');
const WebSocket = require('ws');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

const upload = multer({ dest: 'uploads/' });
const fs = require('fs');
const DATA_FILE = 'data.json';
const mongoose = require('mongoose');
let dbConnected = false;
let UserModel = null;
let ProductModel = null;

// Helper to connect to MongoDB if MONGODB_URI is provided
async function tryConnectMongo() {
  const uri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!uri) return;
  try {
    await mongoose.connect(uri, { dbName: process.env.MONGODB_DB || undefined });
    dbConnected = true;
    // define models
    const userSchema = new mongoose.Schema({ id: Number, name: String, email: String, password: String, role: String }, { collection: 'users' });
    const productSchema = new mongoose.Schema({ id: Number, name: String, price: Number }, { collection: 'products' });
    UserModel = mongoose.model('User', userSchema);
    ProductModel = mongoose.model('Product', productSchema);
    console.log('Connected to MongoDB');
    await ensureSeedDataInDb();
  } catch (e) {
    console.error('MongoDB connection failed:', e.message || e);
  }
}

async function getNextIdModel(model) {
  if (!model) return nextId([]);
  const doc = await model.findOne({}).sort({ id: -1 }).lean();
  return doc ? doc.id + 1 : 1;
}

async function ensureSeedDataInDb() {
  if (!dbConnected) return;
  const userCount = await UserModel.countDocuments();
  const prodCount = await ProductModel.countDocuments();
  if (userCount === 0) {
    // insert current in-memory users
    await UserModel.insertMany(users.map(u => ({ id: u.id, name: u.name, email: u.email, password: u.password, role: u.role })));
    console.log('Seeded users into MongoDB');
  }
  if (prodCount === 0) {
    await ProductModel.insertMany(products.map(p => ({ id: p.id, name: p.name, price: p.price })));
    console.log('Seeded products into MongoDB');
  }
}

// Load persisted data if exists, otherwise seed and save
function loadData() {
  if (fs.existsSync(DATA_FILE)) {
    try {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      const obj = JSON.parse(raw);
      if (Array.isArray(obj.users) && Array.isArray(obj.products)) {
        return obj;
      }
    } catch (e) {
      console.error('Failed to load data.json, using defaults.', e);
    }
  }
  return null;
}

function saveData() {
  try {
    if (typeof users === 'undefined' || typeof products === 'undefined') {
      console.warn('Skipping saveData, data structures not initialized yet');
      return;
    }
    const obj = { users, products };
    fs.writeFileSync(DATA_FILE, JSON.stringify(obj, null, 2), 'utf8');
  } catch (e) {
    console.error('Failed to save data.json', e);
  }
}

// persisted data will be applied after initial seeds are defined

// Static data (no database)
const users = [
  { id: 1, name: 'Saic User', email: 'saic@example.com', password: 'prduc', role: 'tester' },
  { id: 2, name: 'Alice Tester', email: 'alice@example.com', password: 'prduc', role: 'tester' },
  { id: 3, name: 'Bob Developer', email: 'bob@example.com', password: 'prduc', role: 'developer' },
  { id: 4, name: 'Carol QA', email: 'carol@example.com', password: 'prduc', role: 'qa' },
  { id: 5, name: 'Dave Ops', email: 'dave@example.com', password: 'prduc', role: 'ops' }
];

const products = [
  { id: 1, name: 'Widget', price: 9.99 },
  { id: 2, name: 'Gadget', price: 19.99 }
];

// Apply persisted data if present (after seeds are declared)
const persisted = loadData();
if (persisted) {
  users.length = 0;
  users.push(...persisted.users);
  products.length = 0;
  products.push(...persisted.products);
} else {
  saveData();
}

// Helper: find next id
function nextId(list) {
  return list.reduce((m, it) => Math.max(m, it.id), 0) + 1;
}

/*
Route: GET /users
Description: Return list of users (static)
Request: GET /users
Headers: Accept: application/json
Response: 200 JSON array
Example Response:
[
  { id:1, name: 'Saic User', email: 'saic@example.com' }
]
*/
app.get('/users', async (req, res) => {
  if (dbConnected && UserModel) {
    const docs = await UserModel.find({}, { _id: 0, id: 1, name: 1, email: 1, role: 1 }).sort({ id: 1 }).lean();
    return res.json(docs);
  }
  const safe = users.map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role }));
  res.json(safe);
});

/*
Route: GET /users/:id
Description: Return user by id (path param)
Request: GET /users/1
Response: 200 JSON user or 404
*/
app.get('/users/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (dbConnected && UserModel) {
    const u = await UserModel.findOne({ id }).lean();
    if (!u) return res.status(404).json({ error: 'User not found' });
    return res.json({ id: u.id, name: u.name, email: u.email, role: u.role });
  }
  const u = users.find(x => x.id === id);
  if (!u) return res.status(404).json({ error: 'User not found' });
  const safe = { id: u.id, name: u.name, email: u.email, role: u.role };
  res.json(safe);
});

/*
Route: POST /users
Description: Create user (body JSON)
Request Headers: Content-Type: application/json
Body Example: { "name": "New", "email": "new@example.com", "password": "pass" }
Response: 201 created user (without password)
*/
app.post('/users', async (req, res) => {
  const { name, email, password, role = 'tester' } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'name,email,password required' });
  if (dbConnected && UserModel) {
    const id = await getNextIdModel(UserModel);
    const doc = await UserModel.create({ id, name, email, password, role });
    return res.status(201).json({ id: doc.id, name: doc.name, email: doc.email, role: doc.role });
  }
  const user = { id: nextId(users), name, email, password, role };
  users.push(user);
  saveData();
  const safe = { id: user.id, name: user.name, email: user.email, role: user.role };
  res.status(201).json(safe);
});

/*
Route: POST /users/bulk
Description: Create multiple users in one request. Body must be an array of user objects: [{ name, email, password, role }, ...]
Request Headers: Content-Type: application/json
Response: 201 with array of created users (without passwords) or 400 on validation error
*/
app.post('/users/bulk', (req, res) => {
  (async () => {
    const list = req.body;
    if (!Array.isArray(list)) return res.status(400).json({ error: 'Request body must be an array of users' });
    const created = [];
    if (dbConnected && UserModel) {
      for (const item of list) {
        const { name, email, password, role = 'tester' } = item || {};
        if (!name || !email || !password) return res.status(400).json({ error: 'Each user must include name,email,password' });
        const id = await getNextIdModel(UserModel);
        const doc = await UserModel.create({ id, name, email, password, role });
        created.push({ id: doc.id, name: doc.name, email: doc.email, role: doc.role });
      }
      return res.status(201).json(created);
    }
    for (const item of list) {
      const { name, email, password, role = 'tester' } = item || {};
      if (!name || !email || !password) return res.status(400).json({ error: 'Each user must include name,email,password' });
      const user = { id: nextId(users), name, email, password, role };
      users.push(user);
      saveData();
      created.push({ id: user.id, name: user.name, email: user.email, role: user.role });
    }
    return res.status(201).json(created);
  })();
});

/*
Route: PUT /users/:id
Description: Replace user (body JSON)
*/
app.put('/users/:id', (req, res) => {
  (async () => {
    const id = Number(req.params.id);
    const { name, email, password, role } = req.body || {};
    if (!name || !email || !password) return res.status(400).json({ error: 'name,email,password required' });
    if (dbConnected && UserModel) {
      const updated = await UserModel.findOneAndUpdate({ id }, { name, email, password, role: role || 'tester' }, { new: true }).lean();
      if (!updated) return res.status(404).json({ error: 'User not found' });
      return res.json({ id: updated.id, name: updated.name, email: updated.email, role: updated.role });
    }
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) return res.status(404).json({ error: 'User not found' });
    users[idx] = { id, name, email, password, role: role || 'tester' };
    saveData();
    res.json({ id, name, email, role: users[idx].role });
  })();
});

/*
Route: PATCH /users/:id
Description: Partial update
*/
app.patch('/users/:id', (req, res) => {
  (async () => {
    const id = Number(req.params.id);
    const { name, email, password, role } = req.body || {};
    if (dbConnected && UserModel) {
      const existing = await UserModel.findOne({ id });
      if (!existing) return res.status(404).json({ error: 'User not found' });
      if (name) existing.name = name;
      if (email) existing.email = email;
      if (password) existing.password = password;
      if (role) existing.role = role;
      await existing.save();
      return res.json({ id: existing.id, name: existing.name, email: existing.email, role: existing.role });
    }
    const u = users.find(x => x.id === id);
    if (!u) return res.status(404).json({ error: 'User not found' });
    if (name) u.name = name;
    if (email) u.email = email;
    if (password) u.password = password;
    if (role) u.role = role;
    saveData();
    res.json({ id: u.id, name: u.name, email: u.email, role: u.role });
  })();
});

/*
Route: DELETE /users/:id
Description: Delete user
*/
app.delete('/users/:id', (req, res) => {
  (async () => {
    const id = Number(req.params.id);
    if (dbConnected && UserModel) {
      const deleted = await UserModel.findOneAndDelete({ id }).lean();
      if (!deleted) return res.status(404).json({ error: 'User not found' });
      return res.json({
        message: 'User deleted successfully',
        user: { id: deleted.id, name: deleted.name, email: deleted.email, role: deleted.role }
      });
    }
    const idx = users.findIndex(u => u.id === id);
    if (idx === -1) return res.status(404).json({ error: 'User not found' });
    const [deleted] = users.splice(idx, 1);
    saveData();
    res.json({
      message: 'User deleted successfully',
      user: { id: deleted.id, name: deleted.name, email: deleted.email, role: deleted.role }
    });
  })();
});

/*
Route: GET /products
Description: Return static products
*/
app.get('/products', async (req, res) => {
  if (dbConnected && ProductModel) {
    const docs = await ProductModel.find({}, { _id: 0, id: 1, name: 1, price: 1 }).sort({ id: 1 }).lean();
    return res.json(docs);
  }
  res.json(products);
});

/*
Route: GET /products/:id
Description: Path param + query example: /products/1?show=full
*/
app.get('/products/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (dbConnected && ProductModel) {
    const p = await ProductModel.findOne({ id }).lean();
    if (!p) return res.status(404).json({ error: 'Product not found' });
    const show = req.query.show === 'full';
    if (show) return res.json(p);
    return res.json({ id: p.id, name: p.name });
  }
  const idn = Number(req.params.id);
  const p = products.find(x => x.id === idn);
  if (!p) return res.status(404).json({ error: 'Product not found' });
  const show = req.query.show === 'full';
  if (show) return res.json(p);
  return res.json({ id: p.id, name: p.name });
});

/*
Route: POST /products
Description: Create a product (body JSON)
Request Headers: Content-Type: application/json
Body Example: { "name": "New Product", "price": 4.99 }
Response: 201 created product
*/
app.post('/products', (req, res) => {
  (async () => {
    const { name, price } = req.body || {};
    if (!name || typeof price === 'undefined') return res.status(400).json({ error: 'name and price required' });
    if (dbConnected && ProductModel) {
      const id = await getNextIdModel(ProductModel);
      const doc = await ProductModel.create({ id, name, price: Number(price) });
      return res.status(201).json(doc);
    }
    const product = { id: nextId(products), name, price: Number(price) };
    products.push(product);
    saveData();
    res.status(201).json(product);
  })();
});

/*
Route: POST /products/bulk
Description: Create multiple products in one request. Body must be an array of product objects: [{ name, price }, ...]
*/
app.post('/products/bulk', (req, res) => {
  (async () => {
    const list = req.body;
    if (!Array.isArray(list)) return res.status(400).json({ error: 'Request body must be an array of products' });
    const created = [];
    if (dbConnected && ProductModel) {
      for (const item of list) {
        const { name, price } = item || {};
        if (!name || typeof price === 'undefined') return res.status(400).json({ error: 'Each product must include name and price' });
        const id = await getNextIdModel(ProductModel);
        const doc = await ProductModel.create({ id, name, price: Number(price) });
        created.push(doc);
      }
      return res.status(201).json(created);
    }
    for (const item of list) {
      const { name, price } = item || {};
      if (!name || typeof price === 'undefined') return res.status(400).json({ error: 'Each product must include name and price' });
      const product = { id: nextId(products), name, price: Number(price) };
      products.push(product);
      saveData();
      created.push(product);
    }
    res.status(201).json(created);
  })();
});

/*
Route: POST /auth/login
Description: Basic login that checks static credentials and returns a mock token
Request Body: { "email": "saic@example.com", "password": "prduc" }
Response: { "token": "mock-jwt-token", "user": { id, email, name } }
*/
app.post('/auth/login', (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: 'email and password required' });
  const u = users.find(x => x.email === email && x.password === password);
  if (!u) return res.status(401).json({ error: 'Invalid credentials' });
  // mock token
  res.json({ token: 'mock-jwt-token', user: { id: u.id, email: u.email, name: u.name } });
});

/*
Route: GET /headers
Description: Echo selected request headers back
Request: Include custom headers: X-Test: abc
Response: { headers: { 'x-test': 'abc' } }
*/
app.get('/headers', (req, res) => {
  res.json({ headers: { 'x-test': req.get('x-test') || null } });
});

/*
Route: POST /echo
Description: Echo back JSON body and headers
*/
app.post('/echo', (req, res) => {
  res.json({ headers: req.headers, body: req.body });
});

/*
Route: POST /upload
Description: multipart/form-data file upload (single field 'file')
Sample curl:
  curl -F "file=@./file.txt" http://localhost:3000/upload
Response: JSON with original filename and saved path
*/
app.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'file required' });
  res.json({ originalname: req.file.originalname, mimetype: req.file.mimetype, path: req.file.path });
});

/*
Route: POST /webhook
Description: Simple webhook receiver - accepts any content-type
*/
app.post('/webhook', express.raw({ type: '*/*' }), (req, res) => {
  // raw body available at req.body as Buffer
  res.json({ received: true, length: req.body.length });
});

/*
Route: GET /xml
Description: Respond with XML content-type
*/
app.get('/xml', (req, res) => {
  const xml = `<response><status>ok</status><message>XML response</message></response>`;
  res.type('application/xml').send(xml);
});

/*
Route: GET /sse
Description: Server-Sent Events example (keeps connection open)
Visit in browser or curl to observe events
*/
app.get('/sse', (req, res) => {
  res.set({ 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
  res.flushHeaders();
  let counter = 0;
  const iv = setInterval(() => {
    counter += 1;
    res.write(`data: ${JSON.stringify({ time: new Date().toISOString(), count: counter })}\n\n`);
    if (counter >= 5) {
      clearInterval(iv);
      res.write('event: end\ndata: done\n\n');
      res.end();
    }
  }, 1000);
  req.on('close', () => clearInterval(iv));
});

// GraphQL removed: this server exposes REST endpoints only.

/*
WebSocket server is attached to the same HTTP server below.
Clients can connect and send JSON; server echoes messages with timestamp.
*/

const server = http.createServer(app);
const wss = new WebSocket.Server({ server, path: '/ws' });

wss.on('connection', (socket) => {
  socket.send(JSON.stringify({ message: 'welcome', time: new Date().toISOString() }));
  socket.on('message', (msg) => {
    let payload = msg.toString();
    try { payload = JSON.parse(payload); } catch (e) {}
    socket.send(JSON.stringify({ echo: payload, time: new Date().toISOString() }));
  });
});

// Basic OPTIONS route for CORS preflight testing
app.options('*', (req, res) => res.sendStatus(204));

// HEAD example - express handles automatically but we add explicit route
app.head('/ping', (req, res) => res.status(200).end());

// Simple ping
app.get('/', (req, res) => res.send('API testing backend is running'));

const PORT = process.env.PORT || 3000;
server.listen(PORT, async () => {
  console.log(`API testing backend listening on http://localhost:${PORT}`);
  console.log('REST endpoints: /users, /products, /auth/login, /upload, /echo, /headers, /webhook, /xml, /sse');
  // GraphQL removed; REST endpoints only
  console.log('WebSocket: ws://localhost:' + PORT + '/ws');
  // Try to connect to Mongo if URI provided
  await tryConnectMongo();
});
