import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { promises as fs } from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

const DATA_DIR = path.join(__dirname, "data");
const MENU_FILE = path.join(DATA_DIR, "menu.json");
const ORDERS_FILE = path.join(DATA_DIR, "orders.json");

app.use(helmet());
app.use(cors());
app.use(express.json({ limit: "20kb" }));
app.use(morgan("dev"));

async function readJsonFile(filePath, fallbackValue) {
  try {
    const file = await fs.readFile(filePath, "utf-8");
    return JSON.parse(file);
  } catch (error) {
    if (error.code === "ENOENT") {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(filePath, JSON.stringify(fallbackValue, null, 2));
      return fallbackValue;
    }

    throw error;
  }
}

async function writeJsonFile(filePath, data) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

function isValidEmail(email) {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validateOrderPayload(payload) {
  const errors = [];

  if (!payload || typeof payload !== "object") {
    return ["Request body must be a valid JSON object."];
  }

  const { customer_details, items_ordered } = payload;

  if (!customer_details || typeof customer_details !== "object") {
    errors.push("customer_details is required.");
  } else {
    if (!customer_details.name || typeof customer_details.name !== "string") {
      errors.push("customer_details.name is required.");
    }

    if (!isValidEmail(customer_details.email)) {
      errors.push("customer_details.email must be a valid email address.");
    }

    if (!customer_details.phone || typeof customer_details.phone !== "string") {
      errors.push("customer_details.phone is required.");
    }
  }

  if (!Array.isArray(items_ordered) || items_ordered.length === 0) {
    errors.push("items_ordered must be a non-empty array.");
  } else {
    items_ordered.forEach((item, index) => {
      if (!Number.isInteger(item.product_id)) {
        errors.push(`items_ordered[${index}].product_id must be an integer.`);
      }

      if (!Number.isInteger(item.quantity) || item.quantity < 1) {
        errors.push(`items_ordered[${index}].quantity must be an integer greater than 0.`);
      }
    });
  }

  return errors;
}

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Bean & Brew API is running.",
    endpoints: {
      menu: "GET /api/menu",
      order: "POST /api/order"
    }
  });
});

app.get("/api/menu", async (req, res) => {
  try {
    const menu = await readJsonFile(MENU_FILE, []);
    res.json({
      success: true,
      count: menu.length,
      data: menu
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to fetch menu.",
      error: error.message
    });
  }
});

app.post("/api/order", async (req, res) => {
  try {
    const validationErrors = validateOrderPayload(req.body);

    if (validationErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid order data.",
        errors: validationErrors
      });
    }

    const menu = await readJsonFile(MENU_FILE, []);
    const productsById = new Map(menu.map(product => [product.id, product]));

    const orderItems = [];
    let totalPrice = 0;

    for (const item of req.body.items_ordered) {
      const product = productsById.get(item.product_id);

      if (!product) {
        return res.status(400).json({
          success: false,
          message: `Product with id ${item.product_id} does not exist.`
        });
      }

      const lineTotal = Number((product.price * item.quantity).toFixed(2));
      totalPrice += lineTotal;

      orderItems.push({
        product_id: product.id,
        name: product.name,
        quantity: item.quantity,
        unit_price: product.price,
        line_total: lineTotal
      });
    }

    totalPrice = Number(totalPrice.toFixed(2));

    const orders = await readJsonFile(ORDERS_FILE, []);
    const newOrder = {
      id: `ORD-${Date.now()}`,
      customer_details: {
        name: req.body.customer_details.name.trim(),
        email: req.body.customer_details.email.trim().toLowerCase(),
        phone: req.body.customer_details.phone.trim()
      },
      items_ordered: orderItems,
      total_price: totalPrice,
      order_status: "Pending",
      timestamp: new Date().toISOString()
    };

    orders.push(newOrder);
    await writeJsonFile(ORDERS_FILE, orders);

    res.status(201).json({
      success: true,
      message: "Order placed successfully.",
      data: newOrder
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Unable to process order.",
      error: error.message
    });
  }
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found."
  });
});

app.listen(PORT, () => {
  console.log(`Bean & Brew API running on http://localhost:${PORT}`);
});
