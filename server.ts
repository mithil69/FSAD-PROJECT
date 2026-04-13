import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import Database from "better-sqlite3";
import { createServer as createViteServer } from "vite";
import { WebSocketServer, WebSocket } from "ws";
import QRCode from "qrcode";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, "cafe.db");

// Initialize SQLite Database
const db = new Database(DB_PATH);

// Create Tables
db.exec(`
  CREATE TABLE IF NOT EXISTS cafe_info (
    id INTEGER PRIMARY KEY,
    name TEXT,
    rating REAL,
    reviews INTEGER,
    categories TEXT,
    location TEXT,
    address TEXT,
    phone TEXT,
    website TEXT,
    email TEXT,
    about TEXT,
    offer_title TEXT,
    offer_validity TEXT
  );

  CREATE TABLE IF NOT EXISTS menu_categories (
    id INTEGER PRIMARY KEY,
    category TEXT
  );

  CREATE TABLE IF NOT EXISTS menu_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER,
    name TEXT,
    price TEXT,
    description TEXT,
    image TEXT,
    FOREIGN KEY (category_id) REFERENCES menu_categories(id)
  );

  CREATE TABLE IF NOT EXISTS reservations (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    date TEXT,
    time TEXT,
    guests INTEGER,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    table_number TEXT,
    total_price TEXT,
    status TEXT DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER,
    item_name TEXT,
    price TEXT,
    quantity INTEGER,
    FOREIGN KEY (order_id) REFERENCES orders(id)
  );
`);

// Seed Initial Data if empty
const cafeCount = db.prepare("SELECT COUNT(*) as count FROM cafe_info").get() as { count: number };
if (cafeCount.count === 0) {
  db.prepare(`
    INSERT INTO cafe_info (name, rating, reviews, categories, location, address, phone, website, email, about, offer_title, offer_validity)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    "Café Aarnav", 4.9, 128, "Café, Bakery, Filter Coffee", "KPHB 7th Phase, Hyderabad",
    "Plot No. 45, Near Forum Mall, KPHB 7th Phase, Hyderabad", "+91 98765 43210", "cafeaarnav.in", "hello@cafeaarnav.in",
    "Café Aarnav has been serving Hyderabad's best filter coffee since 2018. Now at KPHB 7th Phase, we offer a cosy neighbourhood spot with wooden interiors, free WiFi, and a curated menu of South Indian beverages and freshly baked pastries.",
    "Weekend Special — Buy 2 Get 1 Free on all pastries", "Valid today & tomorrow · No code needed · Dine-in only"
  );
}

const categories = [
  { id: 1, name: "Filter Coffee & Tea" },
  { id: 2, name: "Breakfast Specials" },
  { id: 3, name: "Cakes & Pastries" },
  { id: 4, name: "Snacks & More" },
  { id: 5, name: "Fresh Juices" },
  { id: 6, name: "Milkshakes" }
];

for (const cat of categories) {
  db.prepare("INSERT OR IGNORE INTO menu_categories (id, category) VALUES (?, ?)").run(cat.id, cat.name);
}

const items = [
  [1, "Signature Filter Coffee", "₹45", "Traditional South Indian decoction with frothed milk.", "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=400&h=300"],
  [1, "Ginger Cardamom Tea", "₹35", "Freshly brewed tea with a kick of ginger and aroma of cardamom.", "https://images.unsplash.com/photo-1594631252845-29fc4586c562?auto=format&fit=crop&w=400&h=300"],
  [1, "Cold Coffee with Ice Cream", "₹90", "Chilled coffee blended with vanilla ice cream.", "https://images.unsplash.com/photo-1461023058943-07fcbe16d735?auto=format&fit=crop&w=400&h=300"],
  [2, "Ghee Podi Idli", "₹80", "Soft idlis tossed in spicy gunpowder and pure ghee.", "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=400&h=300"],
  [2, "Plain Idli (2 pcs)", "₹50", "Steamed rice cakes served with sambar and chutney.", "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?auto=format&fit=crop&w=400&h=300"],
  [2, "Medu Vada (2 pcs)", "₹60", "Crispy deep-fried lentil donuts.", "https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=400&h=300"],
  [2, "Masala Dosa", "₹90", "Crispy crepe filled with spiced potato mash.", "https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=400&h=300"],
  [2, "Poori Sabji (3 pcs)", "₹85", "Deep-fried wheat bread served with potato curry.", "https://images.unsplash.com/photo-1626132646529-5003375a9b12?auto=format&fit=crop&w=400&h=300"],
  [2, "Onion Rava Dosa", "₹110", "Crispy semolina crepe topped with finely chopped onions.", "https://images.unsplash.com/photo-1630383249896-424e482df921?auto=format&fit=crop&w=400&h=300"],
  [2, "Mysore Bajji (4 pcs)", "₹70", "Fluffy and deep-fried flour dumplings served with chutney.", "https://images.unsplash.com/photo-1606491956689-2ea866880c84?auto=format&fit=crop&w=400&h=300"],
  [3, "Chocolate Truffle Slice", "₹120", "Rich and decadent dark chocolate cake.", "https://images.unsplash.com/photo-1578985545062-69928b1d9587?auto=format&fit=crop&w=400&h=300"],
  [3, "Blueberry Cheesecake", "₹150", "Creamy cheesecake topped with fresh blueberry compote.", "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?auto=format&fit=crop&w=400&h=300"],
  [3, "Fruit Salad with Ice Cream", "₹130", "Seasonal fresh fruits served with a scoop of vanilla.", "https://images.unsplash.com/photo-1519996529931-28324d5a630e?auto=format&fit=crop&w=400&h=300"],
  [4, "Veg Grilled Sandwich", "₹110", "Fresh vegetables and green chutney grilled to perfection.", "https://images.unsplash.com/photo-1528735602780-2552fd46c7af?auto=format&fit=crop&w=400&h=300"],
  [5, "Mango Juice", "₹70", "Freshly squeezed seasonal mango juice.", "https://images.unsplash.com/photo-1536599018102-9f803c140fc1?auto=format&fit=crop&w=400&h=300"],
  [5, "Watermelon Juice", "₹60", "Refreshing chilled watermelon juice.", "https://images.unsplash.com/photo-1563227812-0ea4c22e6cc8?auto=format&fit=crop&w=400&h=300"],
  [5, "Orange Juice", "₹80", "Freshly squeezed orange juice rich in Vitamin C.", "https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&fit=crop&w=400&h=300"],
  [6, "Oreo Milkshake", "₹110", "Creamy shake blended with Oreo cookies and chocolate.", "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=400&h=300"],
  [6, "Chocolate Milkshake", "₹100", "Rich chocolate shake topped with chocolate chips.", "https://images.unsplash.com/photo-1541658016709-827b58629d7d?auto=format&fit=crop&w=400&h=300"],
  [6, "Vanilla Milkshake", "₹90", "Classic creamy vanilla bean milkshake.", "https://images.unsplash.com/photo-1572490122747-3968b75cc699?auto=format&fit=crop&w=400&h=300"]
];

for (const item of items) {
  const existing = db.prepare("SELECT id FROM menu_items WHERE name = ?").get(item[1]) as { id: number } | undefined;
  if (!existing) {
    db.prepare("INSERT INTO menu_items (category_id, name, price, description, image) VALUES (?, ?, ?, ?, ?)").run(...item);
  } else {
    // Update all fields for existing items to match new high-quality ones and descriptions
    db.prepare("UPDATE menu_items SET price = ?, description = ?, image = ? WHERE name = ?").run(item[2], item[3], item[4], item[1]);
  }
}

// Force update location for existing database
db.prepare("UPDATE cafe_info SET name = ?, location = ?, address = ?, about = ? WHERE id = 1").run(
  "Café Aarnav",
  "KPHB 7th Phase, Hyderabad",
  "Plot No. 45, Near Forum Mall, KPHB 7th Phase, Hyderabad",
  "Café Aarnav has been serving Hyderabad's best filter coffee since 2018. Now at KPHB 7th Phase, we offer a cosy neighbourhood spot with wooden interiors, free WiFi, and a curated menu of South Indian beverages and freshly baked pastries."
);

// Remove deleted items from database
db.prepare("DELETE FROM menu_items WHERE name = ?").run("Cheese Garlic Bread");

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // --- API Routes ---

  // Get Cafe Info
  app.get("/api/cafe-info", (req, res) => {
    const info = db.prepare("SELECT * FROM cafe_info LIMIT 1").get();
    res.json(info);
  });

  // Get Menu
  app.get("/api/menu", (req, res) => {
    const categories = db.prepare("SELECT * FROM menu_categories").all() as any[];
    const menu = categories.map(cat => {
      const items = db.prepare("SELECT * FROM menu_items WHERE category_id = ?").all(cat.id);
      return { ...cat, items };
    });
    res.json(menu);
  });

  // Add Menu Item
  app.post("/api/menu", (req, res) => {
    const { category, name, price, description, image } = req.body;
    
    if (!category || !name || !price || !description || !image) {
      return res.status(400).json({ error: "Missing required fields: category, name, price, description, image" });
    }

    // URL Validation for image
    const urlPattern = /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([\/\w .-]*)*\/?$/;
    if (!urlPattern.test(image)) {
      return res.status(400).json({ error: "Invalid image URL format. Must be a valid http or https URL." });
    }

    try {
      // Check if category exists
      let cat = db.prepare("SELECT id FROM menu_categories WHERE category = ?").get(category) as { id: number } | undefined;
      
      let categoryId: number;
      if (!cat) {
        // Create category if it doesn't exist
        const result = db.prepare("INSERT INTO menu_categories (category) VALUES (?)").run(category);
        categoryId = result.lastInsertRowid as number;
      } else {
        categoryId = cat.id;
      }

      // Insert menu item
      db.prepare("INSERT INTO menu_items (category_id, name, price, description, image) VALUES (?, ?, ?, ?, ?)").run(
        categoryId, name, price, description, image
      );

      res.json({ success: true, message: "Menu item added successfully!" });
    } catch (err) {
      console.error("Error adding menu item:", err);
      res.status(500).json({ error: "Internal server error" });
    }
  });

  // Create Reservation
  app.post("/api/reservations", (req, res) => {
    const { name, date, time, guests } = req.body;
    if (!name || !date || !time || !guests) {
      return res.status(400).json({ error: "Missing required fields" });
    }
    db.prepare("INSERT INTO reservations (name, date, time, guests) VALUES (?, ?, ?, ?)").run(name, date, time, guests);
    res.json({ success: true, message: "Reservation confirmed!" });
  });

  // Create Order
  app.post("/api/orders", (req, res) => {
    const { tableNumber, items, totalPrice } = req.body;
    
    if (!tableNumber || !items || items.length === 0) {
      return res.status(400).json({ error: "Missing table number or items" });
    }

    const transaction = db.transaction(() => {
      const orderResult = db.prepare("INSERT INTO orders (table_number, total_price) VALUES (?, ?)").run(tableNumber, totalPrice);
      const orderId = orderResult.lastInsertRowid;

      const insertItem = db.prepare("INSERT INTO order_items (order_id, item_name, price, quantity) VALUES (?, ?, ?, ?)");
      for (const item of items) {
        insertItem.run(orderId, item.name, item.price, item.quantity);
      }
      return orderId;
    });

    try {
      const orderId = transaction();
      res.json({ success: true, orderId, message: "Order placed successfully!" });
    } catch (err) {
      console.error("Order Error:", err);
      res.status(500).json({ error: "Failed to place order" });
    }
  });

  // Update Order Status (Admin)
  const clients = new Map<number, Set<WebSocket>>();

  app.post("/api/orders/:id/status", (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    
    try {
      db.prepare("UPDATE orders SET status = ? WHERE id = ?").run(status, id);
      
      // Broadcast to subscribers
      const orderId = parseInt(id);
      const subscribers = clients.get(orderId);
      if (subscribers) {
        const payload = JSON.stringify({ type: 'status_update', orderId, status });
        subscribers.forEach(client => {
          if (client.readyState === WebSocket.OPEN) {
            client.send(payload);
          }
        });
      }
      
      res.json({ success: true });
    } catch (err) {
      console.error("Status Update Error:", err);
      res.status(500).json({ error: "Failed to update status" });
    }
  });

  // Generate QR Code
  app.get("/api/qr-code", async (req, res) => {
    const table = req.query.table as string;
    const protocol = req.headers['x-forwarded-proto'] || 'http';
    const host = req.headers.host;
    const baseUrl = `${protocol}://${host}`;
    const targetUrl = table ? `${baseUrl}?table=${table}` : baseUrl;

    try {
      const qrDataUrl = await QRCode.toDataURL(targetUrl, {
        color: {
          dark: '#d97706', // cafe-orange
          light: '#ffffff'
        },
        width: 400,
        margin: 2
      });
      
      const base64Data = qrDataUrl.replace(/^data:image\/png;base64,/, "");
      const img = Buffer.from(base64Data, 'base64');

      res.writeHead(200, {
        'Content-Type': 'image/png',
        'Content-Length': img.length
      });
      res.end(img);
    } catch (err) {
      console.error("QR Error:", err);
      res.status(500).send("Failed to generate QR code");
    }
  });

  // --- Admin Dashboard (HTML) ---
  app.get("/admin", (req, res) => {
    const reservations = db.prepare("SELECT * FROM reservations ORDER BY created_at DESC").all() as any[];
    const orders = db.prepare(`
      SELECT o.*, GROUP_CONCAT(oi.item_name || ' (x' || oi.quantity || ')', ', ') as items
      FROM orders o
      JOIN order_items oi ON o.id = oi.order_id
      GROUP BY o.id
      ORDER BY o.created_at DESC
    `).all() as any[];
    
    const resRows = reservations.map(r => `
      <tr style="border-bottom: 1px solid #eee;">
        <td style="padding: 12px;">${r.id}</td>
        <td style="padding: 12px; font-weight: bold;">${r.name}</td>
        <td style="padding: 12px;">${r.date}</td>
        <td style="padding: 12px;">${r.time}</td>
        <td style="padding: 12px;">${r.guests}</td>
        <td style="padding: 12px; color: #666; font-size: 0.8em;">${r.created_at}</td>
      </tr>
    `).join("");

    const orderRows = orders.map(o => `
      <tr style="border-bottom: 1px solid #eee;">
        <td style="padding: 12px;">#${o.id}</td>
        <td style="padding: 12px; font-weight: bold; color: #d97706;">Table ${o.table_number}</td>
        <td style="padding: 12px; max-width: 300px;">${o.items}</td>
        <td style="padding: 12px; font-weight: bold;">${o.total_price}</td>
        <td style="padding: 12px;">
          <div style="display: flex; flex-direction: column; gap: 4px;">
            <span style="background: #fff7ed; color: #9a3412; padding: 4px 8px; border-radius: 4px; font-size: 0.8em; text-align: center; font-weight: bold;">${o.status.toUpperCase()}</span>
            <select onchange="updateStatus(${o.id}, this.value)" style="font-size: 0.7em; padding: 2px; border-radius: 4px; border: 1px solid #ddd;">
              <option value="pending" ${o.status === 'pending' ? 'selected' : ''}>Pending</option>
              <option value="preparing" ${o.status === 'preparing' ? 'selected' : ''}>Preparing</option>
              <option value="ready" ${o.status === 'ready' ? 'selected' : ''}>Ready</option>
              <option value="delivered" ${o.status === 'delivered' ? 'selected' : ''}>Delivered</option>
            </select>
          </div>
        </td>
        <td style="padding: 12px; color: #666; font-size: 0.8em;">${o.created_at}</td>
      </tr>
    `).join("");

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Café Aarnav Admin</title>
        <style>
          body { font-family: -apple-system, system-ui, sans-serif; padding: 40px; background: #f9f9f9; color: #2d241e; }
          .container { max-width: 1100px; margin: 0 auto; }
          .section { background: white; padding: 40px; border-radius: 24px; box-shadow: 0 4px 20px rgba(0,0,0,0.05); margin-bottom: 40px; }
          h1 { font-family: serif; color: #d97706; margin-bottom: 10px; }
          h2 { font-family: serif; color: #2d241e; margin-bottom: 20px; border-bottom: 2px solid #fff7ed; padding-bottom: 10px; }
          table { width: 100%; border-collapse: collapse; }
          th { text-align: left; background: #fffbeb; color: #92400e; padding: 12px; font-size: 0.75em; text-transform: uppercase; letter-spacing: 0.05em; }
          .badge { background: #d97706; color: white; padding: 2px 8px; border-radius: 10px; font-size: 0.7em; vertical-align: middle; margin-left: 10px; }
        </style>
      </head>
      <body>
        <div class="container">
          <header style="margin-bottom: 40px; text-align: center;">
            <h1>Café Aarnav Management</h1>
            <p style="color: #71665f;">Real-time dashboard for orders and reservations</p>
          </header>

          <div class="section">
            <h2>Active Orders <span class="badge">${orders.length}</span></h2>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Table</th>
                  <th>Items</th>
                  <th>Total</th>
                  <th>Status</th>
                  <th>Time</th>
                </tr>
              </thead>
              <tbody>
                ${orderRows || '<tr><td colspan="6" style="padding: 40px; text-align: center; color: #999;">No orders yet.</td></tr>'}
              </tbody>
            </table>
          </div>

          <div class="section" style="text-align: center;">
            <h2>Menu QR Code Generator</h2>
            <p style="color: #666; margin-bottom: 20px;">Generate table-specific QR codes for your customers to scan and order instantly.</p>
            <div style="display: flex; justify-content: center; align-items: center; gap: 20px; flex-wrap: wrap;">
              <div style="background: #fffbeb; padding: 20px; border-radius: 16px; border: 2px dashed #d97706;">
                <img id="qrImage" src="/api/qr-code" style="width: 200px; height: 200px; display: block; margin-bottom: 10px;" />
                <p id="qrLabel" style="font-weight: bold; color: #d97706;">General Menu</p>
              </div>
              <div style="text-align: left; max-width: 300px;">
                <label style="display: block; font-size: 0.8em; font-weight: bold; margin-bottom: 5px;">Table Number (Optional)</label>
                <input type="text" id="tableInput" placeholder="e.g. 5" style="width: 100%; padding: 10px; border-radius: 8px; border: 1px solid #ddd; margin-bottom: 15px;" />
                <button onclick="generateQR()" style="width: 100%; background: #d97706; color: white; border: none; padding: 12px; border-radius: 8px; font-weight: bold; cursor: pointer;">Generate Table QR</button>
                <button onclick="window.print()" style="width: 100%; background: white; color: #d97706; border: 1px solid #d97706; padding: 10px; border-radius: 8px; font-weight: bold; cursor: pointer; margin-top: 10px;">Print QR Code</button>
              </div>
            </div>
          </div>

          <div class="section">
            <h2>Upcoming Reservations <span class="badge">${reservations.length}</span></h2>
            <table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Customer</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Guests</th>
                  <th>Booked At</th>
                </tr>
              </thead>
              <tbody>
                ${resRows || '<tr><td colspan="6" style="padding: 40px; text-align: center; color: #999;">No reservations yet.</td></tr>'}
              </tbody>
            </table>
          </div>
        </div>
        <script>
          function generateQR() {
            const table = document.getElementById('tableInput').value;
            const img = document.getElementById('qrImage');
            const label = document.getElementById('qrLabel');
            img.src = '/api/qr-code' + (table ? '?table=' + table : '');
            label.innerText = table ? 'Table ' + table : 'General Menu';
          }

          async function updateStatus(orderId, status) {
            try {
              const res = await fetch(\`/api/orders/\${orderId}/status\`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status })
              });
              if (res.ok) {
                window.location.reload();
              }
            } catch (err) {
              alert('Failed to update status');
            }
          }

          // Auto-refresh every 30 seconds
          setTimeout(() => window.location.reload(), 30000);
        </script>
      </body>
      </html>
    `;
    res.send(html);
  });

  // Root redirect to admin
  app.get("/admin-info", (req, res) => {
    res.send(`
      <div style="font-family: sans-serif; text-align: center; padding: 100px;">
        <h1>Café Aarnav API Service</h1>
        <p>This is a pure backend service.</p>
        <a href="/admin" style="color: #d97706; font-weight: bold;">Go to Admin Dashboard</a>
      </div>
    `);
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, "0.0.0.0", () => {
    console.log(`Backend API running on http://localhost:${PORT}`);
  });

  // WebSocket Server
  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    let currentOrderId: number | null = null;

    ws.on('message', (message) => {
      try {
        const data = JSON.parse(message.toString());
        if (data.type === 'subscribe' && data.orderId) {
          const orderId = parseInt(data.orderId);
          currentOrderId = orderId;
          if (!clients.has(orderId)) clients.set(orderId, new Set());
          clients.get(orderId)!.add(ws);
          console.log(`Client subscribed to order #${orderId}`);
        }
      } catch (err) {
        console.error("WS Message Error:", err);
      }
    });

    ws.on('close', () => {
      if (currentOrderId && clients.has(currentOrderId)) {
        clients.get(currentOrderId)!.delete(ws);
        if (clients.get(currentOrderId)!.size === 0) {
          clients.delete(currentOrderId);
        }
      }
    });
  });
}

startServer();
