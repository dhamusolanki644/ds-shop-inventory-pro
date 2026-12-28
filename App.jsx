import { useEffect, useMemo, useRef, useState } from "react";

const API_URL = "http://localhost:5000";
const RUPEE = "\u20B9";
const AUTH_KEY = "store_auth_user";
const BUY_LOG_KEY = "store_buy_logs_v2";
const SELL_LOG_KEY = "store_sell_logs_v2";
const MASTER_KEY = "store_masters_v1";

const SHOP_DETAILS = {
  name: "DS Shop",
  tagline: "Quality Retail & Wholesale Store",
  address: "Udaipur, Rajasthan",
  phone: "+91 98290 00000",
  gst: "GSTIN: 08ABCDE1234F1Z5",
};

const DEFAULT_CATEGORIES = [
  "General",
  "Groceries",
  "Electronics",
  "Stationery",
  "Beverages",
  "Personal Care",
];

const DEFAULT_SUPPLIERS = [
  "Local Supplier",
  "Metro Wholesale",
  "Prime Distributors",
];

const SAMPLE_PRODUCTS = [
  {
    sku: "ELEC-301",
    name: "Fast Charger 80w",
    category: "Electronics",
    supplier: "Metro Wholesale",
    costPrice: 620,
    price: 850,
    quantity: 12,
    soldCount: 4,
    purchasedQty: 16,
    lowStockThreshold: 4,
  },
  {
    sku: "GEN-601",
    name: "Chocolate",
    category: "General",
    supplier: "Local Supplier",
    costPrice: 70,
    price: 100,
    quantity: 25,
    soldCount: 10,
    purchasedQty: 35,
    lowStockThreshold: 6,
  },
  {
    sku: "GROC-101",
    name: "Basmati Rice 5kg",
    category: "Groceries",
    supplier: "Prime Distributors",
    costPrice: 430,
    price: 540,
    quantity: 8,
    soldCount: 6,
    purchasedQty: 14,
    lowStockThreshold: 5,
  },
  {
    sku: "CARE-501",
    name: "Bath Soap 125g",
    category: "Personal Care",
    supplier: "Prime Distributors",
    costPrice: 38,
    price: 55,
    quantity: 0,
    soldCount: 12,
    purchasedQty: 12,
    lowStockThreshold: 5,
  },
];

const emptyForm = {
  sku: "",
  name: "",
  category: "General",
  supplier: "Local Supplier",
  costPrice: "",
  price: "",
  quantity: "10",
  lowStockThreshold: "5",
};

const MONTH_MAP = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function readStorageArray(key) {
  try {
    const raw = localStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function readMasters() {
  try {
    const raw = localStorage.getItem(MASTER_KEY);
    if (!raw) {
      return { categories: DEFAULT_CATEGORIES, suppliers: DEFAULT_SUPPLIERS };
    }
    const parsed = JSON.parse(raw);
    return {
      categories:
        Array.isArray(parsed.categories) && parsed.categories.length
          ? parsed.categories
          : DEFAULT_CATEGORIES,
      suppliers:
        Array.isArray(parsed.suppliers) && parsed.suppliers.length
          ? parsed.suppliers
          : DEFAULT_SUPPLIERS,
    };
  } catch {
    return { categories: DEFAULT_CATEGORIES, suppliers: DEFAULT_SUPPLIERS };
  }
}

function getPurchasedQty(item) {
  const qty = Number(item.quantity || 0);
  const sold = Number(item.soldCount || 0);
  const explicit = Number(item.purchasedQty);
  if (!Number.isNaN(explicit) && explicit >= qty + sold) {
    return explicit;
  }
  return qty + sold;
}

function getCostPrice(item) {
  const explicitCost = Number(item.costPrice);
  if (!Number.isNaN(explicitCost) && explicitCost > 0) {
    return explicitCost;
  }
  return Number(item.price || 0);
}

function formatDateTime(isoOrText) {
  if (!isoOrText) return "-";
  const d = new Date(isoOrText);
  if (Number.isNaN(d.getTime())) return String(isoOrText);
  return d.toLocaleString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDateOnly(d) {
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function toIsoDateKey(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseCompleteDateQuery(raw) {
  const s = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/,/g, " ")
    .replace(/\s+/g, " ");

  // 1. YYYY-MM-DD or YYYY/MM/DD
  let m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    const y = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const d = Number(m[3]);
    const dt = new Date(y, mo, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo && dt.getDate() === d) {
      return dt;
    }
  }

  // 2. DD-MM-YYYY or DD/MM/YYYY or DD.MM.YYYY
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]) - 1;
    const y = Number(m[3]);
    const dt = new Date(y, mo, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo && dt.getDate() === d) {
      return dt;
    }
  }

  // 3. 19 Dec 2026 / 19 December 2026
  m = s.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/);
  if (m && Object.prototype.hasOwnProperty.call(MONTH_MAP, m[2])) {
    const d = Number(m[1]);
    const mo = MONTH_MAP[m[2]];
    const y = Number(m[3]);
    const dt = new Date(y, mo, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo && dt.getDate() === d) {
      return dt;
    }
  }

  // 4. Dec 19 2026 / December 19 2026
  m = s.match(/^([a-z]+)\s+(\d{1,2})\s+(\d{4})$/);
  if (m && Object.prototype.hasOwnProperty.call(MONTH_MAP, m[1])) {
    const mo = MONTH_MAP[m[1]];
    const d = Number(m[2]);
    const y = Number(m[3]);
    const dt = new Date(y, mo, d);
    if (dt.getFullYear() === y && dt.getMonth() === mo && dt.getDate() === d) {
      return dt;
    }
  }

  return null;
}

function isSameCalendarDay(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function getSalesByPeriod(logs, period, customDate) {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastYear = now.getFullYear() - 1;

  return logs.filter((entry) => {
    const d = new Date(entry.date);
    if (Number.isNaN(d.getTime())) return false;
    if (period === "EXACT_DATE" && customDate) {
      return isSameCalendarDay(d, customDate);
    }
    if (period === "TODAY") return isSameCalendarDay(d, now);
    if (period === "YESTERDAY") return isSameCalendarDay(d, yesterday);
    if (period === "LAST_MONTH") {
      return (
        d.getFullYear() === lastMonthDate.getFullYear() &&
        d.getMonth() === lastMonthDate.getMonth()
      );
    }
    if (period === "LAST_YEAR") return d.getFullYear() === lastYear;
    return false;
  });
}

const ui = {
  page: {
    minHeight: "100vh",
    background: "#0f172a",
    color: "#e2e8f0",
    fontFamily: "system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
    padding: "20px",
    boxSizing: "border-box",
  },
  container: {
    maxWidth: "1260px",
    margin: "0 auto",
  },
  card: {
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: "14px",
    padding: "16px",
    marginBottom: "16px",
  },
  btnPrimary: {
    background: "#4f46e5",
    color: "#fff",
    border: "none",
    borderRadius: "8px",
    padding: "8px 14px",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "13px",
  },
  btnLight: {
    background: "#f8fafc",
    color: "#0f172a",
    border: "none",
    borderRadius: "8px",
    padding: "8px 14px",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "13px",
  },
  btnGhost: {
    background: "#0f172a",
    color: "#cbd5e1",
    border: "1px solid #334155",
    borderRadius: "8px",
    padding: "8px 14px",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "13px",
  },
  btnDanger: {
    background: "#fee2e2",
    color: "#991b1b",
    border: "none",
    borderRadius: "8px",
    padding: "8px 14px",
    cursor: "pointer",
    fontWeight: 600,
    fontSize: "13px",
  },
  input: {
    background: "#0f172a",
    color: "#f1f5f9",
    border: "1px solid #334155",
    borderRadius: "8px",
    padding: "8px 12px",
    fontSize: "13px",
    outline: "none",
    width: "100%",
    boxSizing: "border-box",
  },
  badgeGreen: {
    display: "inline-block",
    background: "rgba(16,185,129,0.16)",
    color: "#6ee7b7",
    border: "1px solid rgba(16,185,129,0.35)",
    borderRadius: "999px",
    padding: "3px 10px",
    fontSize: "12px",
    margin: "3px",
  },
  badgeRed: {
    display: "inline-block",
    background: "rgba(239,68,68,0.16)",
    color: "#fca5a5",
    border: "1px solid rgba(239,68,68,0.35)",
    borderRadius: "999px",
    padding: "3px 10px",
    fontSize: "12px",
    margin: "3px",
  },
  badgeBlue: {
    display: "inline-block",
    background: "rgba(59,130,246,0.16)",
    color: "#93c5fd",
    border: "1px solid rgba(59,130,246,0.35)",
    borderRadius: "999px",
    padding: "3px 10px",
    fontSize: "12px",
    margin: "3px",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "13px",
  },
  th: {
    textAlign: "left",
    padding: "10px",
    borderBottom: "1px solid #334155",
    color: "#94a3b8",
    fontWeight: 600,
  },
  td: {
    padding: "10px",
    borderBottom: "1px solid #1f2937",
    verticalAlign: "middle",
  },
};

export default function App() {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(AUTH_KEY);
      if (!saved) return null;
      const parsed = JSON.parse(saved);
      return parsed ? { ...parsed, role: parsed.role || "Admin" } : null;
    } catch {
      return null;
    }
  });

  const [email, setEmail] = useState("admin@store.com");
  const [password, setPassword] = useState("password123");
  const [loginError, setLoginError] = useState("");
  const [loggingIn, setLoggingIn] = useState(false);

  const [activeTab, setActiveTab] = useState("INVENTORY");

  const [masters, setMasters] = useState(() => readMasters());
  const [newCategory, setNewCategory] = useState("");
  const [newSupplier, setNewSupplier] = useState("");

  const [products, setProducts] = useState([]);
  const [buyLogs, setBuyLogs] = useState(() => readStorageArray(BUY_LOG_KEY));
  const [sellLogs, setSellLogs] = useState(() => readStorageArray(SELL_LOG_KEY));

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm);

  const [buyMode, setBuyMode] = useState("EXISTING");
  const [buyProductId, setBuyProductId] = useState("");
  const [buyNewName, setBuyNewName] = useState("");
  const [buyNewSku, setBuyNewSku] = useState("");
  const [buyCategory, setBuyCategory] = useState("General");
  const [buySupplier, setBuySupplier] = useState("Local Supplier");
  const [buyCostRate, setBuyCostRate] = useState("");
  const [buySellPrice, setBuySellPrice] = useState("");
  const [buyQty, setBuyQty] = useState("5");
  const [buyPaidAmt, setBuyPaidAmt] = useState("");
  const [buyLowLimit, setBuyLowLimit] = useState("5");
  const [buyDate, setBuyDate] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );

  const [sellProductId, setSellProductId] = useState("");
  const [sellQty, setSellQty] = useState("1");
  const [sellCustomer, setSellCustomer] = useState("Walk-in Customer");
  const [sellPaymentType, setSellPaymentType] = useState("PAID");
  const [sellDate, setSellDate] = useState(() =>
    new Date().toISOString().slice(0, 16)
  );
  const [billCart, setBillCart] = useState([]);
  const [receiptBill, setReceiptBill] = useState(null);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [stockFilter, setStockFilter] = useState("All");
  const [status, setStatus] = useState("Connecting to Store API...");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);

  const [chatInput, setChatInput] = useState("");
  const [chatDatePicker, setChatDatePicker] = useState(() =>
    toIsoDateKey(new Date())
  );
  const [chatMessages, setChatMessages] = useState([
    {
      id: "welcome-1",
      sender: "bot",
      type: "text",
      text: "Namaste! Product, Customer, Bill No, Total Stock, Available Products, Today/Yesterday/Last Month/Last Year Sell, ya koi bhi complete date (jaise 19-12-2026 ya 2026-12-19) type karein!",
      time: new Date().toISOString(),
    },
  ]);
  const chatEndRef = useRef(null);

  useEffect(() => {
    try {
      localStorage.setItem(BUY_LOG_KEY, JSON.stringify(buyLogs));
    } catch {
      // ignore
    }
  }, [buyLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(SELL_LOG_KEY, JSON.stringify(sellLogs));
    } catch {
      // ignore
    }
  }, [sellLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(MASTER_KEY, JSON.stringify(masters));
    } catch {
      // ignore
    }
  }, [masters]);

  useEffect(() => {
    if (activeTab === "CHAT") {
      chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [chatMessages, activeTab]);

  function flash(msg) {
    setNotice(msg);
    setTimeout(() => {
      setNotice((prev) => (prev === msg ? "" : prev));
    }, 2800);
  }

  async function handleLogin(e) {
    e.preventDefault();
    setLoginError("");
    setLoggingIn(true);
    try {
      const res = await fetch(`${API_URL}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await res.json();
      if (!res.ok || !data.user) {
        setLoginError(data.error || "Login fail ho gaya.");
        return;
      }
      const cleanUser = {
        name: data.user.name || "Store Manager",
        email: data.user.email || email.trim(),
        role: data.user.role || "Admin",
      };
      localStorage.setItem(AUTH_KEY, JSON.stringify(cleanUser));
      setUser(cleanUser);
    } catch {
      setLoginError("Backend (http://localhost:5000) se connect nahi ho pa raha.");
    } finally {
      setLoggingIn(false);
    }
  }

  function handleLogout() {
    localStorage.removeItem(AUTH_KEY);
    setUser(null);
    setEditingId(null);
  }

  function syncDefaultSelections(list) {
    if (!Array.isArray(list) || list.length === 0) return;
    if (!buyProductId || !list.some((x) => x._id === buyProductId)) {
      setBuyProductId(list[0]._id);
    }
    if (!sellProductId || !list.some((x) => x._id === sellProductId)) {
      const firstAvail = list.find((x) => Number(x.quantity || 0) > 0) || list[0];
      setSellProductId(firstAvail._id);
    }
  }

  async function loadAll() {
    setError("");
    try {
      const [m, p] = await Promise.all([
        fetch(`${API_URL}/api/message`),
        fetch(`${API_URL}/api/products`),
      ]);
      if (m.ok) {
        const mData = await m.json();
        setStatus(mData.text);
      }
      if (p.ok) {
        const pData = await p.json();
        if (Array.isArray(pData)) {
          setProducts(pData);
          syncDefaultSelections(pData);
        }
      }
    } catch {
      setError("Backend (http://localhost:5000) se connect nahi ho pa raha.");
    }
  }

  useEffect(() => {
    if (user) {
      loadAll();
    }
  }, [user]);

  function handleAddMasterCategory(e) {
    e.preventDefault();
    const clean = newCategory.trim();
    if (!clean) return;
    if (masters.categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      setError("Yeh category pehle se maujood hai.");
      return;
    }
    setMasters((prev) => ({
      ...prev,
      categories: [...prev.categories, clean],
    }));
    setNewCategory("");
    flash(`Category added: ${clean}`);
  }

  function handleAddMasterSupplier(e) {
    e.preventDefault();
    const clean = newSupplier.trim();
    if (!clean) return;
    if (masters.suppliers.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setError("Yeh supplier pehle se maujood hai.");
      return;
    }
    setMasters((prev) => ({
      ...prev,
      suppliers: [...prev.suppliers, clean],
    }));
    setNewSupplier("");
    flash(`Supplier added: ${clean}`);
  }

  function recordPurchaseLog(entry) {
    const totalAmount = Number(entry.qty || 0) * Number(entry.rate || 0);
    const paidAmount =
      entry.paidAmount !== undefined && entry.paidAmount !== ""
        ? Math.min(totalAmount, Math.max(0, Number(entry.paidAmount)))
        : totalAmount;
    const dueAmount = Math.max(0, totalAmount - paidAmount);

    const record = {
      id: `buy-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      productId: entry.productId || "",
      sku: entry.sku || "-",
      name: entry.name,
      category: entry.category || "General",
      supplier: entry.supplier || "Local Supplier",
      qty: Number(entry.qty || 0),
      rate: Number(entry.rate || 0),
      totalAmount,
      paidAmount,
      dueAmount,
      date: entry.date || new Date().toISOString(),
    };
    setBuyLogs((prev) => [record, ...prev]);
  }

  function recordSaleLog(entry) {
    const totalAmount = Number(entry.qty || 0) * Number(entry.rate || 0);
    const isUdhaar = entry.paymentType === "UDHAAR";
    const record = {
      id: `sell-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      billNo: entry.billNo || `INV-${String(Date.now()).slice(-5)}`,
      productId: entry.productId || "",
      sku: entry.sku || "-",
      name: entry.name,
      category: entry.category || "General",
      customer: entry.customer || "Walk-in Customer",
      paymentType: isUdhaar ? "UDHAAR" : "PAID",
      dueAmount: isUdhaar ? totalAmount : 0,
      qty: Number(entry.qty || 0),
      rate: Number(entry.rate || 0),
      totalAmount,
      date: entry.date || new Date().toISOString(),
    };
    setSellLogs((prev) => [record, ...prev]);
  }

  async function handleSeedSamples() {
    setError("");
    setLoading(true);
    const created = [];
    const seededBuys = [];
    const seededSells = [];
    const nowIso = new Date().toISOString();

    const existingKeys = new Set(
      products.map((p) =>
        `${String(p.sku || "").trim().toLowerCase()}|${String(p.name || "")
          .trim()
          .toLowerCase()}`
      )
    );

    try {
      for (const item of SAMPLE_PRODUCTS) {
        const key = `${item.sku.toLowerCase()}|${item.name.toLowerCase()}`;
        if (
          existingKeys.has(key) ||
          products.some(
            (p) => p.name.trim().toLowerCase() === item.name.toLowerCase()
          )
        ) {
          continue;
        }

        const payload = {
          ...item,
          purchasedQty: getPurchasedQty(item),
        };
        let savedItem = null;
        try {
          const res = await fetch(`${API_URL}/api/products`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          });
          if (res.ok) {
            savedItem = await res.json();
          }
        } catch {
          // fallback
        }
        if (!savedItem) {
          savedItem = {
            ...payload,
            _id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          };
        }
        created.push(savedItem);

        const purQty = getPurchasedQty(savedItem);
        const cRate = getCostPrice(savedItem);
        if (purQty > 0) {
          seededBuys.push({
            id: `seed-b-${savedItem._id}-${Math.random().toString(36).slice(2, 5)}`,
            productId: savedItem._id,
            sku: savedItem.sku || "-",
            name: savedItem.name,
            category: savedItem.category || "General",
            supplier: savedItem.supplier || "Local Supplier",
            qty: purQty,
            rate: cRate,
            totalAmount: purQty * cRate,
            paidAmount: purQty * cRate,
            dueAmount: 0,
            date: nowIso,
          });
        }
        const sQty = Number(savedItem.soldCount || 0);
        if (sQty > 0) {
          seededSells.push({
            id: `seed-s-${savedItem._id}-${Math.random().toString(36).slice(2, 5)}`,
            billNo: `INV-${Math.floor(10000 + Math.random() * 90000)}`,
            productId: savedItem._id,
            sku: savedItem.sku || "-",
            name: savedItem.name,
            category: savedItem.category || "General",
            customer: "Walk-in Customer",
            paymentType: "PAID",
            dueAmount: 0,
            qty: sQty,
            rate: Number(savedItem.price || 0),
            totalAmount: sQty * Number(savedItem.price || 0),
            date: nowIso,
          });
        }
      }

      if (created.length === 0) {
        flash("Sample products pehle se add hain (duplicate skip kiya gaya).");
        return;
      }

      setProducts((prev) => {
        const next = [...created, ...prev];
        syncDefaultSelections(next);
        return next;
      });
      setBuyLogs((prev) => [...seededBuys, ...prev]);
      setSellLogs((prev) => [...seededSells, ...prev]);
      flash(`${created.length} naye sample products add ho gaye.`);
    } finally {
      setLoading(false);
    }
  }

  const totalPurchaseAmount = useMemo(() => {
    if (buyLogs.length > 0) {
      return buyLogs.reduce((sum, b) => sum + Number(b.totalAmount || 0), 0);
    }
    return products.reduce(
      (sum, p) => sum + getCostPrice(p) * getPurchasedQty(p),
      0
    );
  }, [buyLogs, products]);

  const totalSupplierDue = useMemo(
    () => buyLogs.reduce((sum, b) => sum + Number(b.dueAmount || 0), 0),
    [buyLogs]
  );

  const totalPurchaseUnits = useMemo(() => {
    if (buyLogs.length > 0) {
      return buyLogs.reduce((sum, b) => sum + Number(b.qty || 0), 0);
    }
    return products.reduce((sum, p) => sum + getPurchasedQty(p), 0);
  }, [buyLogs, products]);

  const totalSoldUnits = useMemo(
    () => products.reduce((sum, p) => sum + Number(p.soldCount || 0), 0),
    [products]
  );

  const totalSalesRevenue = useMemo(() => {
    if (sellLogs.length > 0) {
      return sellLogs.reduce((sum, s) => sum + Number(s.totalAmount || 0), 0);
    }
    return products.reduce(
      (sum, p) => sum + Number(p.price || 0) * Number(p.soldCount || 0),
      0
    );
  }, [sellLogs, products]);

  const totalCustomerUdhaar = useMemo(
    () => sellLogs.reduce((sum, s) => sum + Number(s.dueAmount || 0), 0),
    [sellLogs]
  );

  const grossProfit = useMemo(
    () =>
      products.reduce((sum, p) => {
        const sold = Number(p.soldCount || 0);
        return sum + sold * (Number(p.price || 0) - getCostPrice(p));
      }, 0),
    [products]
  );

  const availableProducts = useMemo(
    () => products.filter((x) => Number(x.quantity || 0) > 0),
    [products]
  );

  const outOfStockProducts = useMemo(
    () => products.filter((x) => Number(x.quantity || 0) === 0),
    [products]
  );

  const availableUnitsTotal = useMemo(
    () => availableProducts.reduce((s, p) => s + Number(p.quantity || 0), 0),
    [availableProducts]
  );

  const totalStockCostValue = useMemo(
    () =>
      products.reduce(
        (s, p) => s + Number(p.quantity || 0) * getCostPrice(p),
        0
      ),
    [products]
  );

  const totalStockSellValue = useMemo(
    () =>
      products.reduce(
        (s, p) => s + Number(p.quantity || 0) * Number(p.price || 0),
        0
      ),
    [products]
  );

  const visible = useMemo(() => {
    return products.filter((x) => {
      const qty = Number(x.quantity || 0);
      const sold = Number(x.soldCount || 0);
      const thr = Number(x.lowStockThreshold ?? 5);
      const okCat = categoryFilter === "All" || x.category === categoryFilter;
      const okStock =
        stockFilter === "All" ||
        (stockFilter === "AVAILABLE" && qty > 0) ||
        (stockFilter === "SOLD" && sold > 0) ||
        (stockFilter === "LOW" && qty > 0 && qty <= thr) ||
        (stockFilter === "OUT" && qty === 0);
      const q = search.trim().toLowerCase();
      const okQ =
        !q ||
        x.name.toLowerCase().includes(q) ||
        String(x.sku || "").toLowerCase().includes(q) ||
        x.category.toLowerCase().includes(q) ||
        String(x.supplier || "").toLowerCase().includes(q);
      return okCat && okStock && okQ;
    });
  }, [products, search, categoryFilter, stockFilter]);

  const customerList = useMemo(() => {
    const names = new Set();
    sellLogs.forEach((s) => {
      if (s.customer) names.add(s.customer);
    });
    return Array.from(names);
  }, [sellLogs]);

  async function handleAdd(e) {
    e.preventDefault();
    setError("");
    if (!form.name.trim()) {
      setError("Please enter a product name.");
      return;
    }
    const qtyNum = Math.max(0, Number(form.quantity || 0));
    const sellPriceNum = Math.max(0, Number(form.price || 0));
    const costNum =
      form.costPrice !== "" ? Math.max(0, Number(form.costPrice)) : sellPriceNum;
    const lowLimitNum = Math.max(0, Number(form.lowStockThreshold ?? 5));

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sku: form.sku.trim(),
          name: form.name.trim(),
          category: form.category,
          supplier: form.supplier.trim() || "Local Supplier",
          costPrice: costNum,
          price: sellPriceNum,
          quantity: qtyNum,
          soldCount: 0,
          purchasedQty: qtyNum,
          lowStockThreshold: lowLimitNum,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Product add nahi ho paya.");
        return;
      }
      const enriched = {
        ...data,
        costPrice: data.costPrice ?? costNum,
        lowStockThreshold: data.lowStockThreshold ?? lowLimitNum,
      };
      setProducts((prev) => {
        const next = [enriched, ...prev];
        syncDefaultSelections(next);
        return next;
      });
      if (qtyNum > 0) {
        recordPurchaseLog({
          productId: enriched._id,
          sku: enriched.sku || form.sku.trim() || "-",
          name: enriched.name,
          category: enriched.category,
          supplier: enriched.supplier || "Local Supplier",
          qty: qtyNum,
          rate: costNum,
          paidAmount: qtyNum * costNum,
          date: new Date().toISOString(),
        });
      }
      setForm(emptyForm);
      flash(`Added: ${enriched.name}`);
    } catch {
      setError("Insert request fail ho gayi.");
    } finally {
      setLoading(false);
    }
  }

  function startEdit(item) {
    setEditingId(item._id);
    setEditForm({
      sku: item.sku || "",
      name: item.name || "",
      category: item.category || "General",
      supplier: item.supplier || "Local Supplier",
      costPrice: String(getCostPrice(item)),
      price: String(item.price ?? ""),
      quantity: String(item.quantity ?? 0),
      lowStockThreshold: String(item.lowStockThreshold ?? 5),
    });
  }

  async function handleSaveEdit(id) {
    setError("");
    setLoading(true);
    try {
      const payload = {
        sku: editForm.sku.trim(),
        name: editForm.name.trim(),
        category: editForm.category,
        supplier: editForm.supplier.trim() || "Local Supplier",
        costPrice: Math.max(0, Number(editForm.costPrice || 0)),
        price: Math.max(0, Number(editForm.price || 0)),
        quantity: Math.max(0, Number(editForm.quantity || 0)),
        lowStockThreshold: Math.max(0, Number(editForm.lowStockThreshold ?? 5)),
      };
      const res = await fetch(`${API_URL}/api/products/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const updated = await res.json();
        setProducts((prev) =>
          prev.map((x) => (x._id === id ? { ...x, ...updated, ...payload } : x))
        );
      } else {
        setProducts((prev) =>
          prev.map((x) => (x._id === id ? { ...x, ...payload } : x))
        );
      }
      setEditingId(null);
      flash("Product updated.");
    } catch {
      setError("Update fail ho gaya.");
    } finally {
      setLoading(false);
    }
  }

  async function handleDelete(id) {
    setError("");
    try {
      await fetch(`${API_URL}/api/products/${id}`, { method: "DELETE" });
    } catch {
      // ignore local fallback
    }
    setProducts((prev) => prev.filter((x) => x._id !== id));
    flash("Product deleted.");
  }

  async function handleBuySubmit(e) {
    e.preventDefault();
    setError("");
    const qtyNum = Math.max(1, Number(buyQty || 1));
    const chosenDate = buyDate
      ? new Date(buyDate).toISOString()
      : new Date().toISOString();
    const lowLimitNum = Math.max(0, Number(buyLowLimit ?? 5));

    setLoading(true);
    try {
      if (buyMode === "NEW") {
        if (!buyNewName.trim()) {
          setError("Product Name likhein.");
          return;
        }
        const costNum = Math.max(0, Number(buyCostRate || 0));
        const sellNum =
          buySellPrice !== "" ? Math.max(0, Number(buySellPrice)) : costNum;
        const totalCost = qtyNum * costNum;

        const res = await fetch(`${API_URL}/api/products`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            sku: buyNewSku.trim(),
            name: buyNewName.trim(),
            category: buyCategory,
            supplier: buySupplier.trim() || "Local Supplier",
            costPrice: costNum,
            price: sellNum,
            quantity: qtyNum,
            soldCount: 0,
            purchasedQty: qtyNum,
            lowStockThreshold: lowLimitNum,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setError(data.error || "Purchase save nahi ho paya.");
          return;
        }
        const enriched = {
          ...data,
          costPrice: data.costPrice ?? costNum,
          lowStockThreshold: data.lowStockThreshold ?? lowLimitNum,
        };
        setProducts((prev) => {
          const next = [enriched, ...prev];
          syncDefaultSelections(next);
          return next;
        });
        recordPurchaseLog({
          productId: enriched._id,
          sku: enriched.sku || buyNewSku.trim() || "-",
          name: enriched.name,
          category: enriched.category,
          supplier: enriched.supplier || buySupplier.trim() || "Local Supplier",
          qty: qtyNum,
          rate: costNum,
          paidAmount: buyPaidAmt !== "" ? Number(buyPaidAmt) : totalCost,
          date: chosenDate,
        });
        setBuyNewName("");
        setBuyNewSku("");
        setBuyCostRate("");
        setBuySellPrice("");
        setBuyPaidAmt("");
        setBuyQty("5");
        flash(`Purchased ${qtyNum}x ${enriched.name}`);
      } else {
        const target = products.find((p) => p._id === buyProductId);
        if (!target) {
          setError("Product chunein.");
          return;
        }
        const costNum =
          buyCostRate !== ""
            ? Math.max(0, Number(buyCostRate))
            : getCostPrice(target);
        const sellNum =
          buySellPrice !== ""
            ? Math.max(0, Number(buySellPrice))
            : Number(target.price || 0);
        const totalCost = qtyNum * costNum;
        const nextQty = Number(target.quantity || 0) + qtyNum;
        const nextPurchased = getPurchasedQty(target) + qtyNum;

        const res = await fetch(`${API_URL}/api/products/${target._id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            quantity: nextQty,
            purchasedQty: nextPurchased,
            costPrice: costNum,
            price: sellNum,
            lowStockThreshold: lowLimitNum,
            supplier: buySupplier.trim() || target.supplier || "Local Supplier",
          }),
        });
        if (!res.ok) {
          setError("Purchase stock update nahi ho paya.");
          return;
        }
        const updated = await res.json();
        const enriched = {
          ...updated,
          costPrice: updated.costPrice ?? costNum,
          lowStockThreshold: updated.lowStockThreshold ?? lowLimitNum,
        };
        setProducts((prev) =>
          prev.map((x) => (x._id === target._id ? enriched : x))
        );
        recordPurchaseLog({
          productId: target._id,
          sku: enriched.sku || "-",
          name: enriched.name,
          category: enriched.category || "General",
          supplier: buySupplier.trim() || enriched.supplier || "Local Supplier",
          qty: qtyNum,
          rate: costNum,
          paidAmount: buyPaidAmt !== "" ? Number(buyPaidAmt) : totalCost,
          date: chosenDate,
        });
        setBuyCostRate("");
        setBuySellPrice("");
        setBuyPaidAmt("");
        setBuyQty("5");
        flash(`Purchased +${qtyNum} ${enriched.name}`);
      }
    } catch {
      setError("Purchase request fail ho gayi.");
    } finally {
      setLoading(false);
    }
  }

  function handleAddToBillCart() {
    setError("");
    const target = products.find((p) => p._id === sellProductId);
    const qtyNum = Math.max(1, Number(sellQty || 1));
    if (!target) {
      setError("Bill mein add karne ke liye product chunein.");
      return;
    }
    const avail = Number(target.quantity || 0);
    const alreadyInCart = billCart
      .filter((c) => c.productId === target._id)
      .reduce((s, c) => s + c.qty, 0);

    if (avail < alreadyInCart + qtyNum) {
      setError(
        `${target.name} ke sirf ${avail} units available hain (cart mein ${alreadyInCart} pehle se hain).`
      );
      return;
    }

    setBillCart((prev) => {
      const idx = prev.findIndex((c) => c.productId === target._id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + qtyNum };
        return copy;
      }
      return [
        ...prev,
        {
          productId: target._id,
          sku: target.sku || "-",
          name: target.name,
          category: target.category || "General",
          rate: Number(target.price || 0),
          qty: qtyNum,
        },
      ];
    });
    setSellQty("1");
    flash(`${qtyNum}x ${target.name} bill mein add hua.`);
  }

  function handleRemoveCartItem(productId) {
    setBillCart((prev) => prev.filter((c) => c.productId !== productId));
  }

  async function handleCheckoutBill(e) {
    e.preventDefault();
    setError("");
    let itemsToSell = billCart;
    if (itemsToSell.length === 0) {
      const target = products.find((p) => p._id === sellProductId);
      const qtyNum = Math.max(1, Number(sellQty || 1));
      if (!target) {
        setError("Kam se kam ek product chunein ya bill mein add karein.");
        return;
      }
      if (Number(target.quantity || 0) < qtyNum) {
        setError(`${target.name} ke sirf ${target.quantity} units available hain.`);
        return;
      }
      itemsToSell = [
        {
          productId: target._id,
          sku: target.sku || "-",
          name: target.name,
          category: target.category || "General",
          rate: Number(target.price || 0),
          qty: qtyNum,
        },
      ];
    }

    const billNo = `INV-${String(Date.now()).slice(-5)}`;
    const chosenDate = sellDate
      ? new Date(sellDate).toISOString()
      : new Date().toISOString();
    const customerName = sellCustomer.trim() || "Walk-in Customer";

    setLoading(true);
    try {
      const updatedMap = new Map();
      for (const line of itemsToSell) {
        const prod = products.find((p) => p._id === line.productId);
        if (!prod) continue;
        const curQty = Number(prod.quantity || 0);
        if (curQty < line.qty) {
          setError(`${prod.name} ka stock kam hai (${curQty} available).`);
          return;
        }
        const nextQty = curQty - line.qty;
        const nextSold = Number(prod.soldCount || 0) + line.qty;

        try {
          const res = await fetch(`${API_URL}/api/products/${prod._id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              quantity: nextQty,
              soldCount: nextSold,
              purchasedQty: getPurchasedQty(prod),
            }),
          });
          if (res.ok) {
            const saved = await res.json();
            updatedMap.set(prod._id, {
              ...saved,
              costPrice: saved.costPrice ?? getCostPrice(prod),
              lowStockThreshold:
                saved.lowStockThreshold ?? (prod.lowStockThreshold ?? 5),
            });
          } else {
            updatedMap.set(prod._id, {
              ...prod,
              quantity: nextQty,
              soldCount: nextSold,
            });
          }
        } catch {
          updatedMap.set(prod._id, {
            ...prod,
            quantity: nextQty,
            soldCount: nextSold,
          });
        }

        recordSaleLog({
          billNo,
          productId: prod._id,
          sku: prod.sku || "-",
          name: prod.name,
          category: prod.category || "General",
          customer: customerName,
          paymentType: sellPaymentType,
          qty: line.qty,
          rate: line.rate,
          date: chosenDate,
        });
      }

      setProducts((prev) =>
        prev.map((p) => (updatedMap.has(p._id) ? updatedMap.get(p._id) : p))
      );

      const grandTotal = itemsToSell.reduce(
        (sum, l) => sum + Number(l.qty) * Number(l.rate),
        0
      );

      setReceiptBill({
        billNo,
        customer: customerName,
        paymentType: sellPaymentType,
        date: chosenDate,
        items: itemsToSell.map((l) => ({
          name: l.name,
          sku: l.sku || "-",
          qty: l.qty,
          rate: l.rate,
          total: l.qty * l.rate,
        })),
        grandTotal,
      });

      setBillCart([]);
      setSellQty("1");
      flash(`Bill ${billNo} generated for ${customerName}`);
    } finally {
      setLoading(false);
    }
  }

  function handleExportCSV() {
    const headers = [
      "SKU",
      "Name",
      "Category",
      "Supplier",
      "CostPrice",
      "SellPrice",
      "PurchasedQty",
      "SoldQty",
      "AvailableQty",
    ];
    const rows = products.map((p) => [
      p.sku || "",
      `"${String(p.name || "").replace(/"/g, '""')}"`,
      p.category || "",
      p.supplier || "",
      getCostPrice(p),
      Number(p.price || 0),
      getPurchasedQty(p),
      Number(p.soldCount || 0),
      Number(p.quantity || 0),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `ds-shop-inventory-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function buildReceiptObject(billNo) {
    const lines = sellLogs.filter((s) => s.billNo === billNo);
    if (lines.length === 0) return null;
    const first = lines[0];
    const grandTotal = lines.reduce(
      (sum, l) => sum + Number(l.totalAmount || l.qty * l.rate),
      0
    );
    return {
      billNo,
      customer: first.customer || "Walk-in Customer",
      paymentType: first.paymentType || "PAID",
      date: first.date,
      items: lines.map((l) => ({
        name: l.name,
        sku: l.sku || "-",
        qty: Number(l.qty || 0),
        rate: Number(l.rate || 0),
        total: Number(l.totalAmount || l.qty * l.rate),
      })),
      grandTotal,
    };
  }

  function openReceiptByBillNo(billNo) {
    const obj = buildReceiptObject(billNo);
    if (obj) setReceiptBill(obj);
  }

  function buildPeriodSellReport(period, title, customDate = null) {
    const rows = getSalesByPeriod(sellLogs, period, customDate);
    const totalQty = rows.reduce((s, r) => s + Number(r.qty || 0), 0);
    const totalAmount = rows.reduce(
      (s, r) => s + Number(r.totalAmount || r.qty * r.rate),
      0
    );
    const dueAmount = rows.reduce((s, r) => s + Number(r.dueAmount || 0), 0);
    const paidAmount = Math.max(0, totalAmount - dueAmount);

    // Group into complete Customer Bill Receipts
    const billsMap = new Map();
    for (const r of rows) {
      const bNo = r.billNo || `NO-BILL-${r.id}`;
      if (!billsMap.has(bNo)) {
        billsMap.set(bNo, {
          billNo: bNo,
          customer: r.customer || "Walk-in Customer",
          paymentType: r.paymentType || "PAID",
          date: r.date,
          dueAmount: 0,
          grandTotal: 0,
          items: [],
        });
      }
      const bill = billsMap.get(bNo);
      const lineAmt = Number(r.totalAmount || r.qty * r.rate);
      bill.grandTotal += lineAmt;
      bill.dueAmount += Number(r.dueAmount || 0);
      bill.items.push({
        name: r.name,
        sku: r.sku || "-",
        qty: Number(r.qty || 0),
        rate: Number(r.rate || 0),
        total: lineAmt,
      });
    }

    const receipts = Array.from(billsMap.values());

    const productMap = new Map();
    for (const r of rows) {
      const key = r.name || "Item";
      const cur = productMap.get(key) || { name: key, qty: 0, amount: 0 };
      cur.qty += Number(r.qty || 0);
      cur.amount += Number(r.totalAmount || r.qty * r.rate);
      productMap.set(key, cur);
    }

    return {
      period,
      title,
      totalBills: receipts.length,
      totalQty,
      totalAmount,
      paidAmount,
      dueAmount,
      productSummary: Array.from(productMap.values()),
      receipts,
      rows: rows.slice(0, 20),
    };
  }

  function processChatQuery(rawText) {
    const query = rawText.trim();
    if (!query) return;

    const userMsg = {
      id: `u-${Date.now()}`,
      sender: "user",
      type: "text",
      text: query,
      time: new Date().toISOString(),
    };

    const q = query.toLowerCase();
    const responses = [];
    const parsedExactDate = parseCompleteDateQuery(query);

    if (parsedExactDate) {
      const label = formatDateOnly(parsedExactDate);
      responses.push({
        id: `b-date-${Date.now()}`,
        sender: "bot",
        type: "periodSell",
        data: buildPeriodSellReport(
          "EXACT_DATE",
          `Sales & Receipts on ${label}`,
          parsedExactDate
        ),
        time: new Date().toISOString(),
      });
    } else if (
      q === "today sell" ||
      q === "today products sell" ||
      q === "today sales" ||
      q === "today"
    ) {
      responses.push({
        id: `b-today-${Date.now()}`,
        sender: "bot",
        type: "periodSell",
        data: buildPeriodSellReport("TODAY", "Today Products Sell"),
        time: new Date().toISOString(),
      });
    } else if (
      q === "yesterday sell" ||
      q === "yestday products sell" ||
      q === "yesterday products sell" ||
      q === "yestday" ||
      q === "yesterday"
    ) {
      responses.push({
        id: `b-yest-${Date.now()}`,
        sender: "bot",
        type: "periodSell",
        data: buildPeriodSellReport("YESTERDAY", "Yesterday Products Sell"),
        time: new Date().toISOString(),
      });
    } else if (
      q === "last month sell" ||
      q === "last month" ||
      q === "pichla mahina"
    ) {
      responses.push({
        id: `b-lmonth-${Date.now()}`,
        sender: "bot",
        type: "periodSell",
        data: buildPeriodSellReport("LAST_MONTH", "Last Month Sell"),
        time: new Date().toISOString(),
      });
    } else if (
      q === "last year sell" ||
      q === "last year" ||
      q === "pichla saal"
    ) {
      responses.push({
        id: `b-lyear-${Date.now()}`,
        sender: "bot",
        type: "periodSell",
        data: buildPeriodSellReport("LAST_YEAR", "Last Year Sell"),
        time: new Date().toISOString(),
      });
    } else if (
      q === "available products" ||
      q === "available product" ||
      q === "available" ||
      q === "available stock" ||
      q === "in stock"
    ) {
      const availCostVal = availableProducts.reduce(
        (s, p) => s + Number(p.quantity || 0) * getCostPrice(p),
        0
      );
      const availSellVal = availableProducts.reduce(
        (s, p) => s + Number(p.quantity || 0) * Number(p.price || 0),
        0
      );
      responses.push({
        id: `b-avail-${Date.now()}`,
        sender: "bot",
        type: "availableProducts",
        data: {
          count: availableProducts.length,
          totalUnits: availableUnitsTotal,
          costValue: availCostVal,
          sellValue: availSellVal,
          items: availableProducts,
        },
        time: new Date().toISOString(),
      });
    } else if (
      q === "total stock" ||
      q === "stock" ||
      q === "all stock" ||
      q === "all products" ||
      q === "inventory"
    ) {
      responses.push({
        id: `b-tstock-${Date.now()}`,
        sender: "bot",
        type: "totalStock",
        data: {
          totalProducts: products.length,
          availableItems: availableProducts.length,
          outItems: outOfStockProducts.length,
          availableUnitsTotal,
          totalPurchaseUnits,
          totalSoldUnits,
          totalStockCostValue,
          totalStockSellValue,
          items: products,
        },
        time: new Date().toISOString(),
      });
    } else if (q === "summary" || q === "report" || q === "shop summary") {
      responses.push({
        id: `b-sum-${Date.now()}`,
        sender: "bot",
        type: "summary",
        data: {
          totalProducts: products.length,
          totalPurchaseUnits,
          totalPurchaseAmount,
          totalSoldUnits,
          totalSalesRevenue,
          availableUnitsTotal,
          availableItems: availableProducts.length,
          outCount: outOfStockProducts.length,
          grossProfit,
          totalCustomerUdhaar,
          totalSupplierDue,
        },
        time: new Date().toISOString(),
      });
    } else if (q === "low stock" || q === "low") {
      const lows = products.filter(
        (p) =>
          Number(p.quantity || 0) > 0 &&
          Number(p.quantity || 0) <= Number(p.lowStockThreshold ?? 5)
      );
      responses.push({
        id: `b-low-${Date.now()}`,
        sender: "bot",
        type: "productList",
        title: `Low Stock Products (${lows.length})`,
        items: lows,
        time: new Date().toISOString(),
      });
    } else if (q === "out of stock" || q === "out") {
      responses.push({
        id: `b-out-${Date.now()}`,
        sender: "bot",
        type: "productList",
        title: `Out of Stock Products (${outOfStockProducts.length})`,
        items: outOfStockProducts,
        time: new Date().toISOString(),
      });
    } else if (q === "udhaar" || q === "due" || q === "udhaar list") {
      const dueSales = sellLogs.filter((s) => Number(s.dueAmount || 0) > 0);
      if (dueSales.length === 0) {
        responses.push({
          id: `b-no-due-${Date.now()}`,
          sender: "bot",
          type: "text",
          text: "Koi pending customer udhaar nahi hai. Sabhi bills PAID hain!",
          time: new Date().toISOString(),
        });
      } else {
        responses.push({
          id: `b-due-${Date.now()}`,
          sender: "bot",
          type: "udhaarList",
          items: dueSales,
          totalDue: totalCustomerUdhaar,
          time: new Date().toISOString(),
        });
      }
    } else {
      const matchedProducts = products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          String(p.sku || "").toLowerCase().includes(q) ||
          String(p.category || "").toLowerCase().includes(q)
      );

      const matchedSales = sellLogs.filter(
        (s) =>
          String(s.customer || "").toLowerCase().includes(q) ||
          String(s.billNo || "").toLowerCase() === q
      );

      if (matchedProducts.length > 0) {
        const productCards = matchedProducts.map((p) => {
          const pQty = getPurchasedQty(p);
          const sQty = Number(p.soldCount || 0);
          const aQty = Number(p.quantity || 0);
          const cRate = getCostPrice(p);
          const sRate = Number(p.price || 0);
          const pBuys = buyLogs.filter(
            (b) =>
              b.productId === p._id ||
              b.name.toLowerCase() === p.name.toLowerCase()
          );
          const pSells = sellLogs.filter(
            (s) =>
              s.productId === p._id ||
              s.name.toLowerCase() === p.name.toLowerCase()
          );
          return {
            product: p,
            purchasedQty: pQty,
            purchasedAmount: pQty * cRate,
            soldQty: sQty,
            soldAmount: sQty * sRate,
            availableQty: aQty,
            costRate: cRate,
            sellRate: sRate,
            profit: sQty * (sRate - cRate),
            buyHistory: pBuys.slice(0, 5),
            sellHistory: pSells.slice(0, 5),
          };
        });

        responses.push({
          id: `b-prod-${Date.now()}`,
          sender: "bot",
          type: "productDetail",
          items: productCards,
          time: new Date().toISOString(),
        });
      }

      if (matchedSales.length > 0) {
        const byCustomer = new Map();
        for (const s of matchedSales) {
          const cName = s.customer || "Walk-in Customer";
          if (!byCustomer.has(cName)) {
            byCustomer.set(cName, {
              customer: cName,
              totalQty: 0,
              totalAmount: 0,
              paidAmount: 0,
              dueAmount: 0,
              billsMap: new Map(),
            });
          }
          const entry = byCustomer.get(cName);
          const lineAmt = Number(s.totalAmount || s.qty * s.rate);
          const due = Number(s.dueAmount || 0);
          entry.totalQty += Number(s.qty || 0);
          entry.totalAmount += lineAmt;
          entry.dueAmount += due;
          entry.paidAmount += Math.max(0, lineAmt - due);

          const bNo = s.billNo || "UNKNOWN";
          if (!entry.billsMap.has(bNo)) {
            entry.billsMap.set(bNo, {
              billNo: bNo,
              date: s.date,
              paymentType: s.paymentType || "PAID",
              total: 0,
              items: [],
            });
          }
          const bill = entry.billsMap.get(bNo);
          bill.total += lineAmt;
          bill.items.push(s);
        }

        const customerCards = Array.from(byCustomer.values()).map((c) => ({
          ...c,
          bills: Array.from(c.billsMap.values()),
        }));

        responses.push({
          id: `b-cust-${Date.now() + 1}`,
          sender: "bot",
          type: "customerDetail",
          items: customerCards,
          time: new Date().toISOString(),
        });
      }

      if (matchedProducts.length === 0 && matchedSales.length === 0) {
        responses.push({
          id: `b-none-${Date.now()}`,
          sender: "bot",
          type: "text",
          text: `"${query}" ke naam se koi Product ya Customer nahi mila. Complete date (jaise 19-12-2026 ya 2026-12-19) ya quick buttons try karein.`,
          time: new Date().toISOString(),
        });
      }
    }

    setChatMessages((prev) => [...prev, userMsg, ...responses]);
    setChatInput("");
  }

  function handleChatSubmit(e) {
    e.preventDefault();
    processChatQuery(chatInput);
  }

  if (!user) {
    return (
      <div
        style={{
          ...ui.page,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <form
          onSubmit={handleLogin}
          style={{ ...ui.card, width: "100%", maxWidth: "380px" }}
        >
          <h2 style={{ margin: "0 0 6px" }}>{SHOP_DETAILS.name}</h2>
          <p style={{ margin: "0 0 18px", color: "#94a3b8", fontSize: "13px" }}>
            Inventory Pro Login
          </p>
          {loginError && (
            <div
              style={{
                background: "rgba(239,68,68,0.15)",
                color: "#fca5a5",
                padding: "8px 10px",
                borderRadius: "8px",
                fontSize: "13px",
                marginBottom: "12px",
              }}
            >
              {loginError}
            </div>
          )}
          <label style={{ fontSize: "12px", color: "#cbd5e1" }}>Email</label>
          <input
            style={{ ...ui.input, margin: "6px 0 12px" }}
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <label style={{ fontSize: "12px", color: "#cbd5e1" }}>Password</label>
          <input
            style={{ ...ui.input, margin: "6px 0 16px" }}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          <button
            type="submit"
            disabled={loggingIn}
            style={{ ...ui.btnPrimary, width: "100%", padding: "10px" }}
          >
            {loggingIn ? "Logging in..." : "Login"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={ui.page}>
      <div style={ui.container}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "12px",
            marginBottom: "16px",
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "24px" }}>
              {SHOP_DETAILS.name} — Inventory Pro
            </h1>
            <div style={{ fontSize: "12px", color: "#94a3b8", marginTop: "4px" }}>
              {user.name} ({user.role}) • {status}
            </div>
            <div style={{ marginTop: "8px", display: "flex", gap: "8px", flexWrap: "wrap" }}>
              <span style={ui.badgeBlue}>
                Total Purchased: {RUPEE}
                {totalPurchaseAmount.toLocaleString("en-IN")} ({totalPurchaseUnits} units)
              </span>
              <span style={ui.badgeGreen}>
                Sales Revenue: {RUPEE}
                {totalSalesRevenue.toLocaleString("en-IN")} ({totalSoldUnits} units)
              </span>
              <span style={ui.badgeGreen}>
                Gross Profit: {RUPEE}
                {grossProfit.toLocaleString("en-IN")}
              </span>
            </div>
          </div>

          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            <button style={ui.btnLight} onClick={handleSeedSamples} disabled={loading}>
              Load Sample Products
            </button>
            <button style={ui.btnLight} onClick={handleExportCSV}>
              Export CSV
            </button>
            <button style={ui.btnGhost} onClick={loadAll}>
              Refresh
            </button>
            <button style={ui.btnDanger} onClick={handleLogout}>
              Logout
            </button>
          </div>
        </div>

        {error && (
          <div
            style={{
              background: "rgba(239,68,68,0.18)",
              border: "1px solid rgba(239,68,68,0.4)",
              color: "#fecaca",
              padding: "10px 14px",
              borderRadius: "10px",
              marginBottom: "12px",
              fontSize: "13px",
            }}
          >
            {error}
          </div>
        )}
        {notice && (
          <div
            style={{
              background: "rgba(16,185,129,0.18)",
              border: "1px solid rgba(16,185,129,0.4)",
              color: "#a7f3d0",
              padding: "10px 14px",
              borderRadius: "10px",
              marginBottom: "12px",
              fontSize: "13px",
            }}
          >
            {notice}
          </div>
        )}

        <div
          style={{
            ...ui.card,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: "10px",
            padding: "10px 14px",
          }}
        >
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {[
              { id: "INVENTORY", label: "Inventory Dashboard" },
              {
                id: "BUY",
                label: `Buy Dashboard (${RUPEE}${totalPurchaseAmount.toLocaleString("en-IN")})`,
              },
              {
                id: "SELL",
                label: `Sell & Bill (${RUPEE}${totalSalesRevenue.toLocaleString("en-IN")})`,
              },
              { id: "MASTERS", label: "Suppliers & Categories" },
              { id: "CHAT", label: "Chat Board" },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                style={activeTab === tab.id ? ui.btnPrimary : ui.btnGhost}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div style={{ fontSize: "12px", color: "#94a3b8" }}>
            Available: {availableProducts.length} | Out of Stock:{" "}
            {outOfStockProducts.length}
          </div>
        </div>

        {/* =================== CHAT BOARD TAB =================== */}
        {activeTab === "CHAT" && (
          <div
            style={{
              ...ui.card,
              display: "flex",
              flexDirection: "column",
              height: "72vh",
              minHeight: "520px",
              padding: "0",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                padding: "14px 16px",
                borderBottom: "1px solid #334155",
                background: "#0f172a",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                flexWrap: "wrap",
                gap: "10px",
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: "15px" }}>
                  DS Shop Smart Chat Board
                </div>
                <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                  Type Date (19-12-2026 / 2026-12-19), Today/Yesterday/Last Month/Last Year Sell, Product, Customer, Total Stock
                </div>
              </div>
              <div style={{ display: "flex", gap: "8px", alignItems: "center", flexWrap: "wrap" }}>
                <input
                  type="date"
                  value={chatDatePicker}
                  onChange={(e) => setChatDatePicker(e.target.value)}
                  style={{ ...ui.input, width: "auto", padding: "6px 10px" }}
                />
                <button
                  style={ui.btnPrimary}
                  onClick={() => {
                    if (chatDatePicker) processChatQuery(chatDatePicker);
                  }}
                >
                  Date Sales
                </button>
                <button
                  style={ui.btnGhost}
                  onClick={() =>
                    setChatMessages([
                      {
                        id: `reset-${Date.now()}`,
                        sender: "bot",
                        type: "text",
                        text: "Chat clear ho gayi hai. Koi bhi date ya option search karein!",
                        time: new Date().toISOString(),
                      },
                    ])
                  }
                >
                  Clear Chat
                </button>
              </div>
            </div>

            <div
              style={{
                padding: "10px 14px",
                borderBottom: "1px solid #334155",
                display: "flex",
                gap: "6px",
                flexWrap: "wrap",
                background: "#162032",
              }}
            >
              {[
                "Today Sell",
                "Yesterday Sell",
                "Last Month Sell",
                "Last Year Sell",
                "Total Stock",
                "Available Products",
                "Summary",
                "Low Stock",
                "Out of Stock",
                "Udhaar List",
              ].map((chip) => (
                <button
                  key={chip}
                  onClick={() => processChatQuery(chip)}
                  style={{
                    ...ui.btnGhost,
                    padding: "4px 10px",
                    fontSize: "12px",
                    borderRadius: "999px",
                    borderColor: chip.includes("Sell")
                      ? "#38bdf8"
                      : chip === "Total Stock"
                      ? "#6366f1"
                      : chip === "Available Products"
                      ? "#10b981"
                      : "#334155",
                    color: chip.includes("Sell")
                      ? "#7dd3fc"
                      : chip === "Total Stock"
                      ? "#c7d2fe"
                      : chip === "Available Products"
                      ? "#6ee7b7"
                      : "#cbd5e1",
                  }}
                >
                  {chip}
                </button>
              ))}
              {products.slice(0, 2).map((p) => (
                <button
                  key={p._id}
                  onClick={() => processChatQuery(p.name)}
                  style={{
                    background: "rgba(59,130,246,0.15)",
                    color: "#93c5fd",
                    border: "1px solid rgba(59,130,246,0.35)",
                    padding: "4px 10px",
                    fontSize: "12px",
                    borderRadius: "999px",
                    cursor: "pointer",
                  }}
                >
                  {p.name}
                </button>
              ))}
              {customerList.slice(0, 2).map((c) => (
                <button
                  key={c}
                  onClick={() => processChatQuery(c)}
                  style={{
                    background: "rgba(16,185,129,0.15)",
                    color: "#6ee7b7",
                    border: "1px solid rgba(16,185,129,0.35)",
                    padding: "4px 10px",
                    fontSize: "12px",
                    borderRadius: "999px",
                    cursor: "pointer",
                  }}
                >
                  Customer: {c}
                </button>
              ))}
            </div>

            <div
              style={{
                flex: 1,
                overflowY: "auto",
                padding: "16px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              {chatMessages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    alignSelf: msg.sender === "user" ? "flex-end" : "flex-start",
                    maxWidth: msg.sender === "user" ? "75%" : "95%",
                  }}
                >
                  <div
                    style={{
                      background:
                        msg.sender === "user" ? "#4f46e5" : "#0f172a",
                      border:
                        msg.sender === "user"
                          ? "none"
                          : "1px solid #334155",
                      borderRadius: "12px",
                      padding: "12px 14px",
                      fontSize: "13px",
                      lineHeight: 1.5,
                    }}
                  >
                    {msg.type === "text" && <div>{msg.text}</div>}

                    {/* Period & Exact Date Sales Report with Complete Customer Bill Receipts */}
                    {msg.type === "periodSell" && (
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: "8px", color: "#7dd3fc" }}>
                          {msg.data.title}
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                            gap: "8px",
                            marginBottom: "12px",
                          }}
                        >
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Bills / Qty</div>
                            <div style={{ fontWeight: 700, color: "#93c5fd" }}>
                              {msg.data.totalBills} bills • {msg.data.totalQty} units
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Total Sell</div>
                            <div style={{ fontWeight: 700, color: "#6ee7b7" }}>
                              {RUPEE}
                              {msg.data.totalAmount.toLocaleString("en-IN")}
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Paid / Udhaar</div>
                            <div style={{ fontWeight: 700 }}>
                              {RUPEE}
                              {msg.data.paidAmount.toLocaleString("en-IN")} /{" "}
                              <span style={{ color: "#fca5a5" }}>
                                {RUPEE}
                                {msg.data.dueAmount.toLocaleString("en-IN")}
                              </span>
                            </div>
                          </div>
                        </div>

                        {msg.data.receipts.length === 0 ? (
                          <div style={{ color: "#94a3b8", fontSize: "12px" }}>
                            Is date/period mein koi sale ya customer bill nahi mila.
                          </div>
                        ) : (
                          <>
                            <div style={{ fontSize: "12px", color: "#94a3b8", marginBottom: "4px" }}>
                              Product-wise Sold:
                            </div>
                            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "12px" }}>
                              {msg.data.productSummary.map((ps) => (
                                <span key={ps.name} style={ui.badgeBlue}>
                                  {ps.name}: {ps.qty} ({RUPEE}
                                  {ps.amount.toLocaleString("en-IN")})
                                </span>
                              ))}
                            </div>

                            <div style={{ fontSize: "12px", fontWeight: 700, color: "#e2e8f0", marginBottom: "8px" }}>
                              Customer Bill Receipts ({msg.data.receipts.length}):
                            </div>

                            <div
                              style={{
                                display: "grid",
                                gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
                                gap: "10px",
                              }}
                            >
                              {msg.data.receipts.map((rc) => (
                                <div
                                  key={rc.billNo}
                                  style={{
                                    background: "#ffffff",
                                    color: "#0f172a",
                                    borderRadius: "10px",
                                    padding: "12px",
                                    border: "1px solid #cbd5e1",
                                  }}
                                >
                                  <div
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                      borderBottom: "1px dashed #cbd5e1",
                                      paddingBottom: "6px",
                                      marginBottom: "6px",
                                    }}
                                  >
                                    <div>
                                      <div style={{ fontWeight: 700, fontSize: "13px" }}>
                                        {SHOP_DETAILS.name} • {rc.billNo}
                                      </div>
                                      <div style={{ fontSize: "11px", color: "#475569" }}>
                                        Customer: <strong>{rc.customer}</strong>
                                      </div>
                                    </div>
                                    <span
                                      style={{
                                        fontSize: "10px",
                                        fontWeight: 700,
                                        padding: "2px 7px",
                                        borderRadius: "999px",
                                        background:
                                          rc.paymentType === "UDHAAR"
                                            ? "#fee2e2"
                                            : "#d1fae5",
                                        color:
                                          rc.paymentType === "UDHAAR"
                                            ? "#991b1b"
                                            : "#065f46",
                                      }}
                                    >
                                      {rc.paymentType}
                                    </span>
                                  </div>

                                  <div style={{ fontSize: "11px", color: "#64748b", marginBottom: "6px" }}>
                                    {formatDateTime(rc.date)}
                                  </div>

                                  {rc.items.map((it, idx) => (
                                    <div
                                      key={idx}
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        fontSize: "12px",
                                        padding: "2px 0",
                                      }}
                                    >
                                      <span>
                                        {it.name} × {it.qty} (@{RUPEE}
                                        {it.rate})
                                      </span>
                                      <strong>
                                        {RUPEE}
                                        {it.total.toLocaleString("en-IN")}
                                      </strong>
                                    </div>
                                  ))}

                                  <div
                                    style={{
                                      borderTop: "1px dashed #cbd5e1",
                                      marginTop: "6px",
                                      paddingTop: "6px",
                                      display: "flex",
                                      justifyContent: "space-between",
                                      alignItems: "center",
                                      fontSize: "13px",
                                      fontWeight: 700,
                                    }}
                                  >
                                    <span>
                                      Total: {RUPEE}
                                      {rc.grandTotal.toLocaleString("en-IN")}
                                    </span>
                                    <button
                                      onClick={() => setReceiptBill(rc)}
                                      style={{
                                        ...ui.btnPrimary,
                                        padding: "3px 9px",
                                        fontSize: "11px",
                                      }}
                                    >
                                      Print Receipt
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {msg.type === "availableProducts" && (
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: "8px", color: "#6ee7b7" }}>
                          Available Products in Shop ({msg.data.count} items)
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                            gap: "8px",
                            marginBottom: "12px",
                          }}
                        >
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Total Available Qty</div>
                            <div style={{ fontWeight: 700, color: "#6ee7b7" }}>
                              {msg.data.totalUnits} units
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Value (Cost Price)</div>
                            <div style={{ fontWeight: 700 }}>
                              {RUPEE}
                              {msg.data.costValue.toLocaleString("en-IN")}
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Value (Sell Price)</div>
                            <div style={{ fontWeight: 700, color: "#6ee7b7" }}>
                              {RUPEE}
                              {msg.data.sellValue.toLocaleString("en-IN")}
                            </div>
                          </div>
                        </div>

                        <div style={{ overflowX: "auto" }}>
                          <table style={{ ...ui.table, fontSize: "12px" }}>
                            <thead>
                              <tr>
                                <th style={{ ...ui.th, padding: "6px" }}>Product</th>
                                <th style={{ ...ui.th, padding: "6px" }}>Buy</th>
                                <th style={{ ...ui.th, padding: "6px" }}>Sold</th>
                                <th style={{ ...ui.th, padding: "6px" }}>Available</th>
                                <th style={{ ...ui.th, padding: "6px", textAlign: "right" }}>Sell Val</th>
                              </tr>
                            </thead>
                            <tbody>
                              {msg.data.items.map((p) => {
                                const avail = Number(p.quantity || 0);
                                const val = avail * Number(p.price || 0);
                                return (
                                  <tr key={p._id}>
                                    <td style={{ ...ui.td, padding: "6px" }}>
                                      <strong>{p.name}</strong>{" "}
                                      <span style={{ color: "#64748b", fontSize: "11px" }}>
                                        ({p.sku || "-"})
                                      </span>
                                    </td>
                                    <td style={{ ...ui.td, padding: "6px", color: "#93c5fd" }}>
                                      {getPurchasedQty(p)}
                                    </td>
                                    <td style={{ ...ui.td, padding: "6px", color: "#cbd5e1" }}>
                                      {Number(p.soldCount || 0)}
                                    </td>
                                    <td
                                      style={{
                                        ...ui.td,
                                        padding: "6px",
                                        fontWeight: 700,
                                        color: "#6ee7b7",
                                      }}
                                    >
                                      {avail}
                                    </td>
                                    <td style={{ ...ui.td, padding: "6px", textAlign: "right" }}>
                                      {RUPEE}
                                      {val.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {msg.type === "totalStock" && (
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: "8px", color: "#c7d2fe" }}>
                          Total Stock Report ({msg.data.totalProducts} Products)
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))",
                            gap: "8px",
                            marginBottom: "12px",
                          }}
                        >
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Available Units</div>
                            <div style={{ fontWeight: 700, color: "#6ee7b7" }}>
                              {msg.data.availableUnitsTotal} units
                            </div>
                            <div style={{ fontSize: "11px", color: "#64748b" }}>
                              {msg.data.availableItems} in stock | {msg.data.outItems} out
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Total Buy / Sold</div>
                            <div style={{ fontWeight: 700, color: "#93c5fd" }}>
                              Buy: {msg.data.totalPurchaseUnits} | Sold: {msg.data.totalSoldUnits}
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Stock Value (Cost)</div>
                            <div style={{ fontWeight: 700 }}>
                              {RUPEE}
                              {msg.data.totalStockCostValue.toLocaleString("en-IN")}
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Stock Value (Sell)</div>
                            <div style={{ fontWeight: 700, color: "#6ee7b7" }}>
                              {RUPEE}
                              {msg.data.totalStockSellValue.toLocaleString("en-IN")}
                            </div>
                          </div>
                        </div>

                        <div style={{ overflowX: "auto" }}>
                          <table style={{ ...ui.table, fontSize: "12px" }}>
                            <thead>
                              <tr>
                                <th style={{ ...ui.th, padding: "6px" }}>Product</th>
                                <th style={{ ...ui.th, padding: "6px" }}>Buy</th>
                                <th style={{ ...ui.th, padding: "6px" }}>Sold</th>
                                <th style={{ ...ui.th, padding: "6px" }}>Available</th>
                                <th style={{ ...ui.th, padding: "6px", textAlign: "right" }}>Stock Val</th>
                              </tr>
                            </thead>
                            <tbody>
                              {msg.data.items.map((p) => {
                                const avail = Number(p.quantity || 0);
                                const val = avail * Number(p.price || 0);
                                return (
                                  <tr key={p._id}>
                                    <td style={{ ...ui.td, padding: "6px" }}>
                                      <strong>{p.name}</strong>{" "}
                                      <span style={{ color: "#64748b", fontSize: "11px" }}>
                                        ({p.sku || "-"})
                                      </span>
                                    </td>
                                    <td style={{ ...ui.td, padding: "6px", color: "#93c5fd" }}>
                                      {getPurchasedQty(p)}
                                    </td>
                                    <td style={{ ...ui.td, padding: "6px", color: "#6ee7b7" }}>
                                      {Number(p.soldCount || 0)}
                                    </td>
                                    <td
                                      style={{
                                        ...ui.td,
                                        padding: "6px",
                                        fontWeight: 700,
                                        color: avail === 0 ? "#fca5a5" : "#f8fafc",
                                      }}
                                    >
                                      {avail}
                                    </td>
                                    <td style={{ ...ui.td, padding: "6px", textAlign: "right" }}>
                                      {RUPEE}
                                      {val.toLocaleString("en-IN")}
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {msg.type === "summary" && (
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: "8px", color: "#93c5fd" }}>
                          Shop Complete Summary
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                            gap: "8px",
                          }}
                        >
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Total Products</div>
                            <div style={{ fontWeight: 700 }}>{msg.data.totalProducts}</div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Total Purchased</div>
                            <div style={{ fontWeight: 700, color: "#93c5fd" }}>
                              {msg.data.totalPurchaseUnits} units ({RUPEE}
                              {msg.data.totalPurchaseAmount.toLocaleString("en-IN")})
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Total Sold</div>
                            <div style={{ fontWeight: 700, color: "#6ee7b7" }}>
                              {msg.data.totalSoldUnits} units ({RUPEE}
                              {msg.data.totalSalesRevenue.toLocaleString("en-IN")})
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Available Now</div>
                            <div style={{ fontWeight: 700 }}>
                              {msg.data.availableUnitsTotal} units ({msg.data.availableItems} items)
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Gross Profit</div>
                            <div style={{ fontWeight: 700, color: "#6ee7b7" }}>
                              {RUPEE}
                              {msg.data.grossProfit.toLocaleString("en-IN")}
                            </div>
                          </div>
                          <div style={{ background: "#1e293b", padding: "8px", borderRadius: "8px" }}>
                            <div style={{ fontSize: "11px", color: "#94a3b8" }}>Customer Udhaar</div>
                            <div style={{ fontWeight: 700, color: "#fca5a5" }}>
                              {RUPEE}
                              {msg.data.totalCustomerUdhaar.toLocaleString("en-IN")}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {msg.type === "productDetail" && (
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: "8px", color: "#93c5fd" }}>
                          Product Details Found ({msg.items.length})
                        </div>
                        {msg.items.map((item) => {
                          const p = item.product;
                          const isOut = item.availableQty === 0;
                          const isLow =
                            !isOut &&
                            item.availableQty <= Number(p.lowStockThreshold ?? 5);
                          return (
                            <div
                              key={p._id}
                              style={{
                                background: "#1e293b",
                                border: "1px solid #334155",
                                borderRadius: "10px",
                                padding: "12px",
                                marginBottom: "10px",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  flexWrap: "wrap",
                                  gap: "8px",
                                  marginBottom: "8px",
                                }}
                              >
                                <div>
                                  <div style={{ fontSize: "15px", fontWeight: 700 }}>
                                    {p.name}{" "}
                                    <span style={{ fontSize: "12px", color: "#94a3b8" }}>
                                      ({p.sku || "NO-SKU"})
                                    </span>
                                  </div>
                                  <div style={{ fontSize: "12px", color: "#94a3b8" }}>
                                    Category: {p.category} • Supplier: {p.supplier || "Local Supplier"}
                                  </div>
                                </div>
                                <span
                                  style={
                                    isOut
                                      ? ui.badgeRed
                                      : isLow
                                      ? ui.badgeBlue
                                      : ui.badgeGreen
                                  }
                                >
                                  {isOut
                                    ? "Out of Stock"
                                    : isLow
                                    ? `Low Stock (${item.availableQty})`
                                    : `Available (${item.availableQty})`}
                                </span>
                              </div>

                              <div
                                style={{
                                  display: "grid",
                                  gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))",
                                  gap: "8px",
                                  marginBottom: "8px",
                                }}
                              >
                                <div style={{ background: "#0f172a", padding: "8px", borderRadius: "6px" }}>
                                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>Buy (Purchased)</div>
                                  <div style={{ fontWeight: 700, color: "#93c5fd" }}>
                                    {item.purchasedQty} units
                                  </div>
                                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                                    {RUPEE}{item.purchasedAmount.toLocaleString("en-IN")} (@{RUPEE}{item.costRate})
                                  </div>
                                </div>
                                <div style={{ background: "#0f172a", padding: "8px", borderRadius: "6px" }}>
                                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>Sold</div>
                                  <div style={{ fontWeight: 700, color: "#6ee7b7" }}>
                                    {item.soldQty} units
                                  </div>
                                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                                    {RUPEE}{item.soldAmount.toLocaleString("en-IN")} (@{RUPEE}{item.sellRate})
                                  </div>
                                </div>
                                <div style={{ background: "#0f172a", padding: "8px", borderRadius: "6px" }}>
                                  <div style={{ fontSize: "11px", color: "#94a3b8" }}>Available Now</div>
                                  <div style={{ fontWeight: 700, color: isOut ? "#fca5a5" : "#fff" }}>
                                    {item.availableQty} units
                                  </div>
                                  <div style={{ fontSize: "11px", color: "#64748b" }}>
                                    Profit: {RUPEE}{item.profit.toLocaleString("en-IN")}
                                  </div>
                                </div>
                              </div>

                              {item.sellHistory.length > 0 && (
                                <div style={{ fontSize: "12px", color: "#cbd5e1", marginTop: "6px" }}>
                                  <div style={{ color: "#94a3b8", marginBottom: "4px" }}>
                                    Recent Sales:
                                  </div>
                                  {item.sellHistory.map((s) => (
                                    <div key={s.id} style={{ display: "flex", justifyContent: "space-between", padding: "2px 0" }}>
                                      <span>
                                        • {s.customer} — {s.qty}x ({s.paymentType}) • {formatDateTime(s.date)}
                                      </span>
                                      <button
                                        onClick={() => openReceiptByBillNo(s.billNo)}
                                        style={{
                                          background: "transparent",
                                          border: "none",
                                          color: "#93c5fd",
                                          cursor: "pointer",
                                          textDecoration: "underline",
                                          fontSize: "12px",
                                        }}
                                      >
                                        Receipt ({s.billNo})
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {msg.type === "customerDetail" && (
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: "8px", color: "#6ee7b7" }}>
                          Customer Details Found ({msg.items.length})
                        </div>
                        {msg.items.map((cust) => (
                          <div
                            key={cust.customer}
                            style={{
                              background: "#1e293b",
                              border: "1px solid #334155",
                              borderRadius: "10px",
                              padding: "12px",
                              marginBottom: "10px",
                            }}
                          >
                            <div
                              style={{
                                display: "flex",
                                justifyContent: "space-between",
                                flexWrap: "wrap",
                                gap: "8px",
                                marginBottom: "8px",
                              }}
                            >
                              <div style={{ fontSize: "15px", fontWeight: 700 }}>
                                {cust.customer}
                              </div>
                              <div>
                                <span style={ui.badgeBlue}>
                                  {cust.bills.length} Bills | {cust.totalQty} Qty
                                </span>
                                <span style={ui.badgeGreen}>
                                  Paid: {RUPEE}{cust.paidAmount.toLocaleString("en-IN")}
                                </span>
                                {cust.dueAmount > 0 && (
                                  <span style={ui.badgeRed}>
                                    Udhaar: {RUPEE}{cust.dueAmount.toLocaleString("en-IN")}
                                  </span>
                                )}
                              </div>
                            </div>

                            {cust.bills.map((bill) => (
                              <div
                                key={bill.billNo}
                                style={{
                                  background: "#0f172a",
                                  border: "1px solid #334155",
                                  borderRadius: "8px",
                                  padding: "10px",
                                  marginBottom: "8px",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                    flexWrap: "wrap",
                                    gap: "6px",
                                    marginBottom: "6px",
                                  }}
                                >
                                  <div>
                                    <strong style={{ color: "#93c5fd" }}>{bill.billNo}</strong>{" "}
                                    <span style={{ fontSize: "11px", color: "#94a3b8" }}>
                                      • {formatDateTime(bill.date)} • {bill.paymentType}
                                    </span>
                                  </div>
                                  <button
                                    onClick={() => openReceiptByBillNo(bill.billNo)}
                                    style={{
                                      ...ui.btnPrimary,
                                      padding: "4px 10px",
                                      fontSize: "11px",
                                    }}
                                  >
                                    View Bill Receipt
                                  </button>
                                </div>
                                {bill.items.map((line) => (
                                  <div
                                    key={line.id}
                                    style={{
                                      display: "flex",
                                      justifyContent: "space-between",
                                      fontSize: "12px",
                                      color: "#e2e8f0",
                                      padding: "2px 0",
                                    }}
                                  >
                                    <span>
                                      {line.name} × {line.qty} (@{RUPEE}{line.rate})
                                    </span>
                                    <span>
                                      {RUPEE}
                                      {Number(line.totalAmount || line.qty * line.rate).toLocaleString("en-IN")}
                                    </span>
                                  </div>
                                ))}
                                <div
                                  style={{
                                    borderTop: "1px dashed #334155",
                                    marginTop: "6px",
                                    paddingTop: "4px",
                                    display: "flex",
                                    justifyContent: "space-between",
                                    fontWeight: 700,
                                    fontSize: "12px",
                                  }}
                                >
                                  <span>Bill Total</span>
                                  <span>
                                    {RUPEE}
                                    {bill.total.toLocaleString("en-IN")}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    )}

                    {msg.type === "productList" && (
                      <div>
                        <div style={{ fontWeight: 700, marginBottom: "6px" }}>{msg.title}</div>
                        {msg.items.length === 0 ? (
                          <div style={{ color: "#94a3b8" }}>Koi product is list mein nahi hai.</div>
                        ) : (
                          msg.items.map((p) => (
                            <div key={p._id} style={{ padding: "3px 0", fontSize: "12px" }}>
                              • <strong>{p.name}</strong> ({p.sku || "-"}) — Available:{" "}
                              <span style={{ color: Number(p.quantity) === 0 ? "#fca5a5" : "#93c5fd" }}>
                                {p.quantity}
                              </span>{" "}
                              | Sold: {p.soldCount || 0} | Buy: {getPurchasedQty(p)}
                            </div>
                          ))
                        )}
                      </div>
                    )}

                    {msg.type === "udhaarList" && (
                      <div>
                        <div style={{ fontWeight: 700, color: "#fca5a5", marginBottom: "6px" }}>
                          Pending Udhaar (Total: {RUPEE}
                          {msg.totalDue.toLocaleString("en-IN")})
                        </div>
                        {msg.items.map((s) => (
                          <div
                            key={s.id}
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              fontSize: "12px",
                              padding: "3px 0",
                            }}
                          >
                            <span>
                              • <strong>{s.customer}</strong> — {s.name} ({s.qty}x) • {s.billNo}
                            </span>
                            <span style={{ color: "#fca5a5" }}>
                              {RUPEE}{Number(s.dueAmount).toLocaleString("en-IN")}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: "10px",
                      color: "#64748b",
                      marginTop: "3px",
                      textAlign: msg.sender === "user" ? "right" : "left",
                    }}
                  >
                    {formatDateTime(msg.time)}
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form
              onSubmit={handleChatSubmit}
              style={{
                padding: "12px 14px",
                borderTop: "1px solid #334155",
                background: "#0f172a",
                display: "flex",
                gap: "8px",
              }}
            >
              <input
                style={{ ...ui.input, flex: 1 }}
                placeholder="Date likhein (19-12-2026 / 2026-12-19), Today Sell, Product ya Customer..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button type="submit" style={ui.btnPrimary}>
                Send
              </button>
            </form>
          </div>
        )}

        {/* =================== INVENTORY TAB =================== */}
        {activeTab === "INVENTORY" && (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "12px",
                marginBottom: "16px",
              }}
            >
              <div style={ui.card}>
                <div style={{ fontSize: "12px", color: "#94a3b8" }}>Total Purchased</div>
                <div style={{ fontSize: "20px", fontWeight: 700, color: "#60a5fa", marginTop: "4px" }}>
                  {totalPurchaseUnits} units ({RUPEE}
                  {totalPurchaseAmount.toLocaleString("en-IN")})
                </div>
              </div>
              <div style={ui.card}>
                <div style={{ fontSize: "12px", color: "#94a3b8" }}>Total Sold</div>
                <div style={{ fontSize: "20px", fontWeight: 700, color: "#34d399", marginTop: "4px" }}>
                  {totalSoldUnits} units ({RUPEE}
                  {totalSalesRevenue.toLocaleString("en-IN")})
                </div>
              </div>
              <div style={ui.card}>
                <div style={{ fontSize: "12px", color: "#94a3b8" }}>Available in Shop</div>
                <div style={{ fontSize: "20px", fontWeight: 700, color: "#f8fafc", marginTop: "4px" }}>
                  {availableUnitsTotal} units ({availableProducts.length} items)
                </div>
              </div>
              <div style={ui.card}>
                <div style={{ fontSize: "12px", color: "#94a3b8" }}>Out of Stock</div>
                <div style={{ fontSize: "20px", fontWeight: 700, color: "#f87171", marginTop: "4px" }}>
                  {outOfStockProducts.length} products
                </div>
              </div>
            </div>

            <form onSubmit={handleAdd} style={ui.card}>
              <div style={{ fontWeight: 700, marginBottom: "10px" }}>Add New Product</div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: "10px",
                }}
              >
                <input
                  style={ui.input}
                  placeholder="SKU (optional)"
                  value={form.sku}
                  onChange={(e) => setForm({ ...form, sku: e.target.value })}
                />
                <input
                  style={ui.input}
                  placeholder="Product Name *"
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  required
                />
                <select
                  style={ui.input}
                  value={form.category}
                  onChange={(e) => setForm({ ...form, category: e.target.value })}
                >
                  {masters.categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  style={ui.input}
                  value={form.supplier}
                  onChange={(e) => setForm({ ...form, supplier: e.target.value })}
                >
                  {masters.suppliers.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
                <input
                  style={ui.input}
                  type="number"
                  placeholder="Cost Price"
                  value={form.costPrice}
                  onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                />
                <input
                  style={ui.input}
                  type="number"
                  placeholder="Sell Price"
                  value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })}
                />
                <input
                  style={ui.input}
                  type="number"
                  placeholder="Qty"
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                />
                <button type="submit" style={ui.btnPrimary} disabled={loading}>
                  Add Product
                </button>
              </div>
            </form>

            <div
              style={{
                ...ui.card,
                display: "grid",
                gridTemplateColumns: "2fr 1fr 1fr",
                gap: "10px",
              }}
            >
              <input
                style={ui.input}
                placeholder="Search by name, SKU, category, supplier..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                style={ui.input}
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
              >
                <option value="All">All Categories</option>
                {masters.categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select
                style={ui.input}
                value={stockFilter}
                onChange={(e) => setStockFilter(e.target.value)}
              >
                <option value="All">All Stock</option>
                <option value="AVAILABLE">Available</option>
                <option value="SOLD">Sold Items</option>
                <option value="LOW">Low Stock</option>
                <option value="OUT">Out of Stock</option>
              </select>
            </div>

            <div style={{ ...ui.card, overflowX: "auto" }}>
              <table style={ui.table}>
                <thead>
                  <tr>
                    <th style={ui.th}>SKU</th>
                    <th style={ui.th}>Product</th>
                    <th style={ui.th}>Category</th>
                    <th style={ui.th}>Cost / Sell</th>
                    <th style={ui.th}>Purchased</th>
                    <th style={ui.th}>Sold</th>
                    <th style={ui.th}>Available</th>
                    <th style={ui.th}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((item) => {
                    const isEdit = editingId === item._id;
                    return (
                      <tr key={item._id}>
                        <td style={ui.td}>{item.sku || "-"}</td>
                        <td style={ui.td}>
                          {isEdit ? (
                            <input
                              style={ui.input}
                              value={editForm.name}
                              onChange={(e) =>
                                setEditForm({ ...editForm, name: e.target.value })
                              }
                            />
                          ) : (
                            <strong>{item.name}</strong>
                          )}
                        </td>
                        <td style={ui.td}>{item.category}</td>
                        <td style={ui.td}>
                          {RUPEE}
                          {getCostPrice(item)} / {RUPEE}
                          {Number(item.price || 0)}
                        </td>
                        <td style={ui.td}>{getPurchasedQty(item)}</td>
                        <td style={ui.td}>{Number(item.soldCount || 0)}</td>
                        <td style={ui.td}>
                          {isEdit ? (
                            <input
                              style={ui.input}
                              type="number"
                              value={editForm.quantity}
                              onChange={(e) =>
                                setEditForm({
                                  ...editForm,
                                  quantity: e.target.value,
                                })
                              }
                            />
                          ) : (
                            <span
                              style={
                                Number(item.quantity || 0) === 0
                                  ? ui.badgeRed
                                  : ui.badgeGreen
                              }
                            >
                              {Number(item.quantity || 0)}
                            </span>
                          )}
                        </td>
                        <td style={ui.td}>
                          {isEdit ? (
                            <div style={{ display: "flex", gap: "6px" }}>
                              <button
                                style={ui.btnPrimary}
                                onClick={() => handleSaveEdit(item._id)}
                              >
                                Save
                              </button>
                              <button
                                style={ui.btnGhost}
                                onClick={() => setEditingId(null)}
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div style={{ display: "flex", gap: "6px" }}>
                              <button
                                style={ui.btnGhost}
                                onClick={() => startEdit(item)}
                              >
                                Edit
                              </button>
                              <button
                                style={ui.btnDanger}
                                onClick={() => handleDelete(item._id)}
                              >
                                Delete
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {visible.length === 0 && (
                    <tr>
                      <td style={{ ...ui.td, textAlign: "center", color: "#94a3b8" }} colSpan={8}>
                        No products found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* =================== BUY TAB =================== */}
        {activeTab === "BUY" && (
          <div style={ui.card}>
            <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "12px" }}>
              <h3 style={{ margin: 0 }}>Purchase Stock</h3>
              <div style={{ display: "flex", gap: "8px" }}>
                <button
                  style={buyMode === "EXISTING" ? ui.btnPrimary : ui.btnGhost}
                  onClick={() => setBuyMode("EXISTING")}
                >
                  Existing Product
                </button>
                <button
                  style={buyMode === "NEW" ? ui.btnPrimary : ui.btnGhost}
                  onClick={() => setBuyMode("NEW")}
                >
                  New Product
                </button>
              </div>
            </div>
            <form
              onSubmit={handleBuySubmit}
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                gap: "10px",
              }}
            >
              {buyMode === "EXISTING" ? (
                <select
                  style={ui.input}
                  value={buyProductId}
                  onChange={(e) => setBuyProductId(e.target.value)}
                >
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} (Avail: {p.quantity})
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <input
                    style={ui.input}
                    placeholder="Product Name *"
                    value={buyNewName}
                    onChange={(e) => setBuyNewName(e.target.value)}
                  />
                  <input
                    style={ui.input}
                    placeholder="SKU"
                    value={buyNewSku}
                    onChange={(e) => setBuyNewSku(e.target.value)}
                  />
                </>
              )}
              <input
                style={ui.input}
                type="number"
                placeholder="Qty"
                value={buyQty}
                onChange={(e) => setBuyQty(e.target.value)}
              />
              <input
                style={ui.input}
                type="number"
                placeholder="Cost Rate"
                value={buyCostRate}
                onChange={(e) => setBuyCostRate(e.target.value)}
              />
              <input
                style={ui.input}
                type="number"
                placeholder="Sell Price"
                value={buySellPrice}
                onChange={(e) => setBuySellPrice(e.target.value)}
              />
              <input
                style={ui.input}
                type="number"
                placeholder="Paid Amount (optional)"
                value={buyPaidAmt}
                onChange={(e) => setBuyPaidAmt(e.target.value)}
              />
              <select
                style={ui.input}
                value={buySupplier}
                onChange={(e) => setBuySupplier(e.target.value)}
              >
                {masters.suppliers.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <input
                style={ui.input}
                type="datetime-local"
                value={buyDate}
                onChange={(e) => setBuyDate(e.target.value)}
              />
              <button type="submit" style={ui.btnPrimary} disabled={loading}>
                Save Purchase
              </button>
            </form>
            <div style={{ marginTop: "12px", fontSize: "12px", color: "#94a3b8" }}>
              Supplier Due Total: {RUPEE}
              {totalSupplierDue.toLocaleString("en-IN")}
            </div>
          </div>
        )}

        {/* =================== SELL & BILL TAB =================== */}
        {activeTab === "SELL" && (
          <div style={ui.card}>
            <h3 style={{ margin: "0 0 12px" }}>Create Bill & Sell</h3>
            <form onSubmit={handleCheckoutBill}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                  gap: "10px",
                  marginBottom: "12px",
                }}
              >
                <select
                  style={ui.input}
                  value={sellProductId}
                  onChange={(e) => setSellProductId(e.target.value)}
                >
                  {products.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} — {RUPEE}
                      {p.price} (Avail: {p.quantity})
                    </option>
                  ))}
                </select>
                <input
                  style={ui.input}
                  type="number"
                  min="1"
                  value={sellQty}
                  onChange={(e) => setSellQty(e.target.value)}
                  placeholder="Qty"
                />
                <button
                  type="button"
                  style={ui.btnLight}
                  onClick={handleAddToBillCart}
                >
                  + Add to Cart
                </button>
                <input
                  style={ui.input}
                  placeholder="Customer Name"
                  value={sellCustomer}
                  onChange={(e) => setSellCustomer(e.target.value)}
                />
                <select
                  style={ui.input}
                  value={sellPaymentType}
                  onChange={(e) => setSellPaymentType(e.target.value)}
                >
                  <option value="PAID">PAID</option>
                  <option value="UDHAAR">UDHAAR</option>
                </select>
                <input
                  style={ui.input}
                  type="datetime-local"
                  value={sellDate}
                  onChange={(e) => setSellDate(e.target.value)}
                />
              </div>

              {billCart.length > 0 && (
                <div style={{ marginBottom: "12px" }}>
                  <table style={ui.table}>
                    <thead>
                      <tr>
                        <th style={ui.th}>Product</th>
                        <th style={ui.th}>Qty</th>
                        <th style={ui.th}>Rate</th>
                        <th style={ui.th}>Total</th>
                        <th style={ui.th}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {billCart.map((c) => (
                        <tr key={c.productId}>
                          <td style={ui.td}>{c.name}</td>
                          <td style={ui.td}>{c.qty}</td>
                          <td style={ui.td}>
                            {RUPEE}
                            {c.rate}
                          </td>
                          <td style={ui.td}>
                            {RUPEE}
                            {c.qty * c.rate}
                          </td>
                          <td style={ui.td}>
                            <button
                              type="button"
                              style={ui.btnDanger}
                              onClick={() => handleRemoveCartItem(c.productId)}
                            >
                              Remove
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <button type="submit" style={ui.btnPrimary} disabled={loading}>
                Complete Sale & Generate Bill
              </button>
            </form>

            <div style={{ marginTop: "12px", fontSize: "12px", color: "#94a3b8" }}>
              Total Customer Udhaar: {RUPEE}
              {totalCustomerUdhaar.toLocaleString("en-IN")}
            </div>
          </div>
        )}

        {/* =================== MASTERS TAB =================== */}
        {activeTab === "MASTERS" && (
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
              gap: "16px",
            }}
          >
            <div style={ui.card}>
              <h3 style={{ margin: "0 0 10px" }}>Categories</h3>
              <form
                onSubmit={handleAddMasterCategory}
                style={{ display: "flex", gap: "8px", marginBottom: "12px" }}
              >
                <input
                  style={ui.input}
                  placeholder="New category..."
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                />
                <button type="submit" style={ui.btnPrimary}>
                  Add
                </button>
              </form>
              <div>
                {masters.categories.map((c) => (
                  <span key={c} style={ui.badgeBlue}>
                    {c}
                  </span>
                ))}
              </div>
            </div>

            <div style={ui.card}>
              <h3 style={{ margin: "0 0 10px" }}>Suppliers</h3>
              <form
                onSubmit={handleAddMasterSupplier}
                style={{ display: "flex", gap: "8px", marginBottom: "12px" }}
              >
                <input
                  style={ui.input}
                  placeholder="New supplier..."
                  value={newSupplier}
                  onChange={(e) => setNewSupplier(e.target.value)}
                />
                <button type="submit" style={ui.btnPrimary}>
                  Add
                </button>
              </form>
              <div>
                {masters.suppliers.map((s) => (
                  <span key={s} style={ui.badgeGreen}>
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* =================== RECEIPT MODAL =================== */}
        {receiptBill && (
          <div
            style={{
              position: "fixed",
              inset: 0,
              background: "rgba(0,0,0,0.7)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 9999,
              padding: "16px",
            }}
            onClick={() => setReceiptBill(null)}
          >
            <div
              style={{
                background: "#ffffff",
                color: "#0f172a",
                borderRadius: "12px",
                padding: "20px",
                width: "100%",
                maxWidth: "420px",
                boxShadow: "0 20px 40px rgba(0,0,0,0.4)",
              }}
              onClick={(e) => e.stopPropagation()}
            >
              <div style={{ textAlign: "center", borderBottom: "1px dashed #cbd5e1", paddingBottom: "10px" }}>
                <h2 style={{ margin: 0 }}>{SHOP_DETAILS.name}</h2>
                <div style={{ fontSize: "12px", color: "#475569" }}>
                  {SHOP_DETAILS.tagline}
                </div>
                <div style={{ fontSize: "11px", color: "#64748b" }}>
                  {SHOP_DETAILS.address} • {SHOP_DETAILS.phone}
                </div>
                <div style={{ fontSize: "11px", color: "#64748b" }}>
                  {SHOP_DETAILS.gst}
                </div>
              </div>

              <div style={{ fontSize: "12px", padding: "10px 0", borderBottom: "1px dashed #cbd5e1" }}>
                <div>
                  <strong>Bill No:</strong> {receiptBill.billNo}
                </div>
                <div>
                  <strong>Customer:</strong> {receiptBill.customer}
                </div>
                <div>
                  <strong>Date:</strong> {formatDateTime(receiptBill.date)}
                </div>
                <div>
                  <strong>Payment:</strong>{" "}
                  <span
                    style={{
                      fontWeight: 700,
                      color:
                        receiptBill.paymentType === "UDHAAR"
                          ? "#dc2626"
                          : "#059669",
                    }}
                  >
                    {receiptBill.paymentType}
                  </span>
                </div>
              </div>

              <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "12px", margin: "10px 0" }}>
                <thead>
                  <tr style={{ borderBottom: "1px solid #e2e8f0", textAlign: "left" }}>
                    <th style={{ padding: "4px 0" }}>Item</th>
                    <th style={{ padding: "4px 0" }}>Qty</th>
                    <th style={{ padding: "4px 0" }}>Rate</th>
                    <th style={{ padding: "4px 0", textAlign: "right" }}>Amt</th>
                  </tr>
                </thead>
                <tbody>
                  {receiptBill.items.map((it, idx) => (
                    <tr key={idx}>
                      <td style={{ padding: "4px 0" }}>{it.name}</td>
                      <td style={{ padding: "4px 0" }}>{it.qty}</td>
                      <td style={{ padding: "4px 0" }}>
                        {RUPEE}
                        {it.rate}
                      </td>
                      <td style={{ padding: "4px 0", textAlign: "right" }}>
                        {RUPEE}
                        {it.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div
                style={{
                  borderTop: "1px dashed #cbd5e1",
                  paddingTop: "8px",
                  display: "flex",
                  justifyContent: "space-between",
                  fontSize: "16px",
                  fontWeight: 700,
                }}
              >
                <span>Grand Total</span>
                <span>
                  {RUPEE}
                  {Number(receiptBill.grandTotal || 0).toLocaleString("en-IN")}
                </span>
              </div>

              <div style={{ display: "flex", gap: "8px", marginTop: "16px" }}>
                <button
                  style={{ ...ui.btnPrimary, flex: 1 }}
                  onClick={() => window.print()}
                >
                  Print Receipt
                </button>
                <button
                  style={{ ...ui.btnGhost, flex: 1 }}
                  onClick={() => setReceiptBill(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
