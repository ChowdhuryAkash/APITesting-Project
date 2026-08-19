# API Testing Backend

Single-file Express app providing many types of endpoints for API testing. Data is static/in-memory; no database.

Quick start:

```bash
cd "d:\API esing Prjec pracice"
npm install
node index.js
```

Main endpoints:

- GET /users, GET /users/:id, POST /users, PUT/PATCH/DELETE /users/:id
- GET /products, GET /products/:id
- POST /auth/login (use email: saic@example.com password: prduc)
- GET /headers, POST /echo
- POST /upload (multipart file -> field name `file`)
- POST /webhook (raw body)
- GET /xml (returns XML)
- GET /sse (server-sent events)
- WebSocket server at ws://localhost:3000/ws (echo)
 - POST /users/bulk (create multiple users; body: JSON array of user objects)

See `index.js` for detailed request/response examples and documentation comments.

## Request & Response Examples

Below are example request bodies, headers, and sample responses for the main endpoints. Use these when testing with curl, Postman, or similar tools.

### POST /users
```json
{
	"name": "New User",
	"email": "new@example.com",
	"password": "prduc",
	"role": "tester"
}
```

## MongoDB Atlas setup

This project can connect to MongoDB Atlas to persist `users` and `products`.

1. Create a MongoDB user and note the username and password.
2. Get your cluster connection string (e.g. `cluster0.xyz.mongodb.net`).
3. Set `MONGODB_URI`, for example in PowerShell:

```powershell
$env:MONGODB_URI = "mongodb+srv://akashaboutstudy_db_user:JatuAiHjAO1Semkz@<your-cluster-host>/study_db?retryWrites=true&w=majority"
```

Replace `<your-cluster-host>` with your cluster host and `study_db` with the database name you want.

4. Restart the server (`node index.js`). On first connect the server will seed the database using the current static data.

Notes:
- The repository does not store credentials. Use environment variables or a secrets manager.
- If `MONGODB_URI` is not set, the server falls back to local JSON file persistence (`data.json`).
- Response (201):
```json
{ "id": 6, "name": "New User", "email": "new@example.com", "role": "tester" }
```

### POST /users/bulk
- Headers: `Content-Type: application/json`
- Body: JSON array of user objects (multiple users in a single request)
```json
[
	{ "name": "Eve", "email": "eve@example.com", "password": "prduc", "role": "tester" },
	{ "name": "Frank", "email": "frank@example.com", "password": "prduc", "role": "developer" }
]
```
- Response (201): array of created users without passwords
```json
[
	{ "id": 7, "name": "Eve", "email": "eve@example.com", "role": "tester" },
	{ "id": 8, "name": "Frank", "email": "frank@example.com", "role": "developer" }
]
```

### POST /auth/login
- Headers: `Content-Type: application/json`
- Body:
```json
{ "email": "saic@example.com", "password": "prduc" }
```
- Response (200):
```json
{ "token": "mock-jwt-token", "user": { "id": 1, "email": "saic@example.com", "name": "Saic User" } }
```

### POST /upload
- Content-type: `multipart/form-data`
- Field name: `file`
- curl example:
```bash
curl -F "file=@./example.txt" http://localhost:3000/upload
```
- Response (200):
```json
{ "originalname": "example.txt", "mimetype": "text/plain", "path": "uploads/XXXXX" }
```

### POST /webhook
- Accepts any raw body (useful for webhook testing)
- Example header: `Content-Type: application/json` or `text/xml`
- Raw JSON body example:
```json
{ "event": "order.created", "id": "ord_123", "amount": 19.99 }
```
- Response (200):
```json
{ "received": true, "length": 57 }
```

### POST /products
- Headers: `Content-Type: application/json`
- Body:
```json
{ "name": "New Product", "price": 4.99 }
```
- Response (201):
```json
{ "id": 3, "name": "New Product", "price": 4.99 }
```

### POST /products/bulk
- Headers: `Content-Type: application/json`
- Body: JSON array of product objects
```json
[
	{ "name": "Small Widget", "price": 2.5 },
	{ "name": "Large Widget", "price": 9.99 }
]
```
- Response (201): array of created products
```json
[
	{ "id": 4, "name": "Small Widget", "price": 2.5 },
	{ "id": 5, "name": "Large Widget", "price": 9.99 }
]
```

### POST /echo
- Headers: `Content-Type: application/json`
- Body: any JSON payload; server echoes back `headers` and `body`
```json
{ "message": "hello", "items": [1,2,3] }
```
- Response (200): example structure
```json
{ "headers": { /* request headers echoed */ }, "body": { "message": "hello", "items": [1,2,3] } }
```

### PUT /users/:id
- Headers: `Content-Type: application/json`
- Body: full replacement of user object
```json
{ "name": "Updated Name", "email": "updated@example.com", "password": "prduc", "role": "tester" }
```
- Response (200): updated user (without password)

### PATCH /users/:id
- Headers: `Content-Type: application/json`
- Body: partial fields to update
```json
{ "name": "Partial Name" }
```
- Response (200): updated user (without password)

Notes:
- Default seeded credential for login testing: email `saic@example.com`, password `prduc`.
- All responses are JSON unless otherwise noted (XML endpoint `/xml`).
- For multipart upload use the `file` field name.

"# APITesting-Project" 
