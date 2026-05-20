# Bean & Brew

Premium boutique coffee shop mini web application.

## Project Structure

bean-and-brew/
├── frontend/
│   └── index.html
└── backend/
    ├── package.json
    ├── server.js
    └── data/
        ├── menu.json
        └── orders.json

## Run Frontend

Open `frontend/index.html` directly in your browser.

## Run Backend

```bash
cd backend
npm install
npm start
```

API will run on:

```text
http://localhost:5000
```

## API Routes

### GET /api/menu

Returns menu items.

### POST /api/order

Example body:

```json
{
  "customer_details": {
    "name": "Raveesha Denuwan",
    "email": "customer@example.com",
    "phone": "+94771234567"
  },
  "items_ordered": [
    { "product_id": 1, "quantity": 2 },
    { "product_id": 3, "quantity": 1 }
  ]
}
```
