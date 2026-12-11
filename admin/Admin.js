const SUPABASE_URL = "https://wvdlkublsfwpgziryvex.supabase.co";
const SUPABASE_KEY = "sb_publishable_ktOnMiDs7eoVS1zASvJ9jQ_ls_DJXrY";

const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const adminMessage = document.getElementById("admin-message");

let supabaseClient;
let currentUser;

function message(element, text) {
  element.textContent = text;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

async function initialize() {
  if (!window.supabase?.createClient) {
    message(loginMessage, "Unable to load Supabase. Check your connection.");
    return;
  }

  supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
  );

  const { data, error } = await supabaseClient.auth.getSession();

  if (error) {
    message(loginMessage, error.message);
    return;
  }

  if (data.session) {
    await verifyAdmin(data.session.user);
  }
}

async function verifyAdmin(user) {
  const { data, error } = await supabaseClient
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error || !data || !["admin", "owner", "superadmin"].includes(data.role)) {
    await supabaseClient.auth.signOut();
    loginSection.hidden = false;
    dashboardSection.hidden = true;
    message(loginMessage, "Access denied. Administrator account required.");
    return;
  }

  currentUser = user;
  loginSection.hidden = true;
  dashboardSection.hidden = false;
  message(adminMessage, `Signed in as ${user.email}`);
  await loadDashboard();
}

loginForm.addEventListener("submit", async event => {
  event.preventDefault();

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  const button = document.getElementById("login-btn");
  button.disabled = true;
  button.textContent = "Signing in...";
  message(loginMessage, "");

  const { data, error } = await supabaseClient.auth.signInWithPassword({
    email,
    password
  });

  button.disabled = false;
  button.textContent = "Sign in";

  if (error) {
    message(loginMessage, error.message);
    return;
  }

  await verifyAdmin(data.user);
});

document.getElementById("logout-btn").addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  currentUser = null;
  dashboardSection.hidden = true;
  loginSection.hidden = false;
  loginForm.reset();
  message(loginMessage, "Signed out.");
});

async function loadDashboard() {
  await Promise.all([
    loadUsers(),
    loadSessions(),
    loadTransactions()
  ]);
}

async function loadUsers() {
  const table = document.getElementById("users-table");
  table.innerHTML = "<tr><td colspan='5'>Loading...</td></tr>";

  const { data, error } = await supabaseClient
    .from("users")
    .select("id, username, phone, coins, astrites")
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

  table.innerHTML = data.map(user => `
    <tr>
      <td>${escapeHTML(user.username || "Unknown")}</td>
      <td>${escapeHTML(user.phone || "-")}</td>
      <td>${Number(user.coins || 0).toLocaleString()}</td>
      <td>${Number(user.astrites || 0).toLocaleString()}</td>
      <td>
        <button type="button" data-user="${escapeHTML(user.id)}"
          data-currency="coins">Coins</button>
        <button type="button" data-user="${escapeHTML(user.id)}"
          data-currency="astrites">Astrites</button>
      </td>
    </tr>
  `).join("");

  table.querySelectorAll("button[data-user]").forEach(button => {
    button.addEventListener("click", () => adjustBalance(
      button.dataset.user,
      button.dataset.currency
    ));
  });
}

async function adjustBalance(userId, currency) {
  const raw = prompt(`Enter adjustment for ${currency} (use negative number to subtract):`);

  if (raw === null) return;

  const amount = Number(raw);

  if (!Number.isSafeInteger(amount) || amount === 0) {
    alert("Enter a valid non-zero whole number.");
    return;
  }

  if (!confirm(`Apply ${amount} ${currency} to this user?`)) return;

  const { data: user, error: readError } = await supabaseClient
    .from("users")
    .select("coins, astrites")
    .eq("id", userId)
    .single();

  if (readError) {
    message(adminMessage, readError.message);
    return;
  }

  const nextBalance = Number(user[currency] || 0) + amount;

  if (!Number.isSafeInteger(nextBalance) || nextBalance < 0) {
    alert("This adjustment would create an invalid balance.");
    return;
  }

  const { error: updateError } = await supabaseClient
    .from("users")
    .update({ [currency]: nextBalance })
    .eq("id", userId);

  if (updateError) {
    message(adminMessage, updateError.message);
    return;
  }

  const { error: transactionError } = await supabaseClient
    .from("transactions")
    .insert({
      user_id: userId,
      amount,
      currency,
      reason: "Admin balance adjustment"
    });

  if (transactionError) {
    message(adminMessage,
      "Balance updated, but transaction logging failed: " + transactionError.message
    );
  } else {
    message(adminMessage, "Balance updated successfully.");
  }

  await loadUsers();
  await loadTransactions();
}

async function loadSessions() {
  const table = document.getElementById("sessions-table");

  const { data, error } = await supabaseClient
    .from("bot_sessions")
    .select("id, user_id, bot_name, status, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    table.innerHTML = `<tr><td colspan="4">${escapeHTML(error.message)}</td></tr>`;
    return;
  }

  table.innerHTML = data.length ? data.map(session => `
    <tr>
      <td>${escapeHTML(session.bot_name)}</td>
      <td>${escapeHTML(session.user_id)}</td>
      <td>${escapeHTML(session.status)}</td>
      <td>${escapeHTML(session.created_at)}</td>
    </tr>
  `).join("") : "<tr><td colspan='4'>No sessions found.</td></tr>";
}

async function loadTransactions() {
  const table = document.getElementById("transactions-table");

  const { data, error } = await supabaseClient
    .from("transactions")
    .select("user_id, amount, currency, reason, created_at")
    .order("created_at", { ascending: false })
    .limit(20);

  if (error) {
    table.innerHTML = `<tr><td colspan="5">${escapeHTML(error.message)}</td></tr>`;
    return;
  }

  table.innerHTML = data.length ? data.map(transaction => `
    <tr>
      <td>${escapeHTML(transaction.user_id)}</td>
      <td>${Number(transaction.amount || 0).toLocaleString()}</td>
      <td>${escapeHTML(transaction.currency)}</td>
      <td>${escapeHTML(transaction.reason)}</td>
      <td>${escapeHTML(transaction.created_at)}</td>
    </tr>
  `).join("") : "<tr><td colspan='5'>No transactions found.</td></tr>";
}

initialize();
                                        
