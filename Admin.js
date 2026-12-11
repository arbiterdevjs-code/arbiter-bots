const SUPABASE_URL = "https://wvdlkublsfwpgziryvex.supabase.co";
const SUPABASE_KEY = "sb_publishable_ktOnMiDs7eoVS1zASvJ9jQ_ls_DJXrY";

const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const $ = (id) => document.getElementById(id);

const loginSection = $("login-section");
const dashboardSection = $("dashboard-section");
const loginForm = $("login-form");

function message(id, text) {
  $(id).textContent = text;
}

function showDashboard(email) {
  loginSection.hidden = true;
  dashboardSection.hidden = false;
  $("admin-email").textContent = email;
}

function showLogin() {
  dashboardSection.hidden = true;
  loginSection.hidden = false;
}

async function verifyAdmin(user) {
  const { data, error } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data || data.role !== "admin") {
    throw new Error("This account is not an administrator.");
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  message("login-message", "Signing in...");

  const email = $("email").value.trim();
  const password = $("password").value;

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    message("login-message", error.message);
    return;
  }

  try {
    await verifyAdmin(data.user);
    showDashboard(data.user.email);
    message("login-message", "");
    await loadDashboard();
  } catch (err) {
    await supabase.auth.signOut();
    showLogin();
    message("login-message", err.message);
  }
});

$("logout-button").addEventListener("click", async () => {
  await supabase.auth.signOut();
  showLogin();
  message("login-message", "You have signed out.");
});

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => {
    const selected = button.dataset.view;

    document.querySelectorAll(".admin-view").forEach((view) => {
      view.hidden = true;
    });

    $(`${selected}-view`).hidden = false;
  });
});

function renderRows(containerId, rows) {
  const container = $(containerId);
  container.replaceChildren();

  if (!rows || rows.length === 0) {
    container.textContent = "No records found.";
    return;
  }

  const table = document.createElement("table");
  const headers = Object.keys(rows[0]);

  const thead = document.createElement("thead");
  const headerRow = document.createElement("tr");

  headers.forEach((header) => {
    const th = document.createElement("th");
    th.textContent = header;
    headerRow.appendChild(th);
  });

  thead.appendChild(headerRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");

  rows.forEach((row) => {
    const tr = document.createElement("tr");

    headers.forEach((header) => {
      const td = document.createElement("td");
      const value = row[header];

      td.textContent =
        value === null || value === undefined
          ? ""
          : typeof value === "object"
            ? JSON.stringify(value)
            : String(value);

      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });

  table.appendChild(tbody);
  container.appendChild(table);
}

async function loadTable(tableName, containerId) {
  const { data, error } = await supabase
    .from(tableName)
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    $(containerId).textContent = `Error: ${error.message}`;
    return [];
  }

  renderRows(containerId, data);
  return data || [];
}

async function loadDashboard() {
  message("dashboard-message", "Loading dashboard...");

  const [users, sessions, transactions] = await Promise.all([
    loadTable("users", "users-list"),
    loadTable("bot_sessions", "sessions-list"),
    loadTable("transactions", "transactions-list")
  ]);

  $("total-users").textContent = users.length;
  $("total-sessions").textContent = sessions.length;
  $("total-transactions").textContent = transactions.length;

  message("dashboard-message", "Dashboard loaded.");
}

async function restoreSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error || !data.session) return;

  try {
    await verifyAdmin(data.session.user);
    showDashboard(data.session.user.email);
    await loadDashboard();
  } catch {
    await supabase.auth.signOut();
    showLogin();
  }
}

restoreSession();
