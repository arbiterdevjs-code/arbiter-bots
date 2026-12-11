const SUPABASE_URL = "https://wvdlkublsfwpgziryvex.supabase.co";
const SUPABASE_KEY = "sb_publishable_ktOnMiDs7eoVS1zASvJ9jQ_ls_DJXrY";

const $ = id => document.getElementById(id);

let db;

function show(element, text) {
  element.textContent = text;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

async function init() {
  if (!window.supabase?.createClient) {
    show($("login-message"), "Supabase library failed to load.");
    return;
  }

  db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

  const { data, error } = await db.auth.getSession();

  if (error) {
    show($("login-message"), error.message);
    return;
  }

  if (data.session) await verifyAdmin(data.session.user);
}

async function verifyAdmin(user) {
  const { data, error } = await db
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data ||
      !["admin", "owner", "superadmin"].includes(data.role)) {
    await db.auth.signOut();
    $("login-section").hidden = false;
    $("dashboard-section").hidden = true;
    show($("login-message"), "Access denied. Admin account required.");
    return;
  }

  $("login-section").hidden = true;
  $("dashboard-section").hidden = false;
  show($("admin-message"), `Signed in as ${user.email}`);
  await loadDashboard();
}

$("login-form").addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("login-btn");
  button.disabled = true;
  button.textContent = "Signing in...";
  show($("login-message"), "");

  const { data, error } = await db.auth.signInWithPassword({
    email: $("email").value.trim(),
    password: $("password").value
  });

  button.disabled = false;
  button.textContent = "Sign in";

  if (error) {
    show($("login-message"), error.message);
    return;
  }

  await verifyAdmin(data.user);
});

$("logout-btn").addEventListener("click", async () => {
  await db.auth.signOut();
  $("dashboard-section").hidden = true;
  $("login-section").hidden = false;
  $("login-form").reset();
});

async function loadDashboard() {
  await Promise.all([loadUsers(), loadSessions(), loadTransactions()]);
}

async function loadUsers() {
  const table = $("users-table");
  const { data, error } = await db
    .from("users")
    .select("id,username,phone,coins,astrites")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    table.innerHTML = `<tr><td colspan="5">${escapeHTML(error.message)}</td></tr>`;
    return;
  }

  if (!data.length) {
    table.innerHTML = "<tr><td colspan='5'>No users found.</td></tr>";
    return;
  }

  table.innerHTML = data.map(u => `
    <tr>
      <td>${escapeHTML(u.username || "Unknown")}</td>
      <td>${escapeHTML(u.phone || "-")}</td>
      <td>${Number(u.coins || 0).toLocaleString()}</td>
      <td>${Number(u.astrites || 0).toLocaleString()}</td>
      <td>
        <button data-id="${escapeHTML(u.id)}" data-currency="coins">Coins</button>
        <button data-id="${escapeHTML(u.id)}" data-currency="astrites">Astrites</button>
      </td>
    </tr>
  `).join("");

  table.querySelectorAll("button[data-id]").forEach(button => {
    button.addEventListener("click", () =>
      adjustBalance(button.dataset.id, button.dataset.currency)
    );
  });
}

async function adjustBalance(id, currency) {
  const raw = prompt(`Adjustment for ${currency}. Use a negative number to subtract.`);
  if (raw === null) return;

  const amount = Number(raw);
  if (!Number.isSafeInteger(amount) || amount === 0) {
    alert("Enter a valid non-zero whole number.");
    return;
  }

  if (!confirm(`Apply ${amount} ${currency}?`)) return;

  const { data: user, error } = await db
    .from("users")
    .select("coins,astrites")
    .eq("id", id)
    .single();

  if (error) {
    show($("admin-message"), error.message);
    return;
  }

  const next = Number(user[currency] || 0) + amount;
  if (!Number.isSafeInteger(next) || next < 0) {
    alert("Invalid balance.");
    return;
  }

  const { error: updateError } = await db
    .from("users")
    .update({ [currency]: next })
    .eq("id", id);

  if (updateError) {
    show($("admin-message"), updateError.message);
    return;
  }

  const { error: logError } = await db.from("transactions").insert({
    user_id: id,
    amount,
    currency,
    reason: "Admin balance adjustment"
  });

  show($("admin-message"), logError
    ? "Balance updated, but transaction logging failed: " + logError.message
    : "Balance updated successfully."
  );

  await loadUsers();
  await loadTransactions();
}

async function loadSessions() {
  const table = $("sessions-table");
  const { data, error } = await db
    .from("bot_sessions")
    .select("user_id,bot_name,status,created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    table.innerHTML = `<tr><td colspan="4">${escapeHTML(error.message)}</td></tr>`;
    return;
  }

  table.innerHTML = data.length ? data.map(s => `
    <tr>
      <td>${escapeHTML(s.bot_name)}</td>
      <td>${escapeHTML(s.user_id)}</td>
      <td>${escapeHTML(s.status)}</td>
      <td>${escapeHTML(s.created_at)}</td>
    </tr>
  `).join("") : "<tr><td colspan='4'>No sessions found.</td></tr>";
}

async function loadTransactions() {
  const table = $("transactions-table");
  const { data, error } = await db
    .from("transactions")
    .select("user_id,amount,currency,reason,created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    table.innerHTML = `<tr><td colspan="5">${escapeHTML(error.message)}</td></tr>`;
    return;
  }

  table.innerHTML = data.length ? data.map(t => `
    <tr>
      <td>${escapeHTML(t.user_id)}</td>
      <td>${Number(t.amount || 0).toLocaleString()}</td>
      <td>${escapeHTML(t.currency)}</td>
      <td>${escapeHTML(t.reason)}</td>
      <td>${escapeHTML(t.created_at)}</td>
    </tr>
  `).join("") : "<tr><td colspan='5'>No transactions found.</td></tr>";
}

init();
