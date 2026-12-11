
const SUPABASE_URL = "https://wvdlkublsfwpgziryvex.supabase.co";
const SUPABASE_KEY = "sb_publishable_ktOnMiDs7eoVS1zASvJ9jQ_ls_DJXrY";

const loginForm = document.getElementById("login-form");
const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginMessage = document.getElementById("login-message");
const dashboardContent = document.getElementById("dashboard-content");
const logoutButton = document.getElementById("logout-button");

// Corrected button selector
const submitButton = loginForm.querySelector("button");

if (!window.supabase) {
  loginMessage.textContent = "Supabase library failed to load.";
  throw new Error("Supabase library is unavailable.");
}

const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

function showLogin() {
  dashboardSection.hidden = true;
  loginSection.hidden = false;
}

function showDashboard(user) {
  loginSection.hidden = true;
  dashboardSection.hidden = false;

  dashboardContent.textContent =
    "Welcome, Administrator. Signed in as: " + user.email;
}

async function verifyAdmin(user) {
  const { data, error } = await supabase
    .from("admin_users")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (error) {
    throw new Error("Admin verification failed: " + error.message);
  }

  if (!data || data.role !== "admin") {
    await supabase.auth.signOut();
    throw new Error("Access denied. Admin account required.");
  }
}

loginForm.addEventListener("submit", async function(event) {
  event.preventDefault();

  loginMessage.textContent = "Signing in...";
  submitButton.disabled = true;

  try {
    const email = document.getElementById("email").value.trim();
    const password = document.getElementById("password").value;

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      throw new Error("Login failed: " + error.message);
    }

    loginMessage.textContent = "Checking administrator access...";

    await verifyAdmin(data.user);

    loginMessage.textContent = "";
    showDashboard(data.user);

  } catch (error) {
    loginMessage.textContent =
      error.message || "Unexpected login error.";
  } finally {
    submitButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async function() {
  const { error } = await supabase.auth.signOut();

  if (error) {
    loginMessage.textContent = error.message;
    return;
  }

  showLogin();
  loginMessage.textContent = "Signed out successfully.";
});

async function restoreSession() {
  try {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;
    if (!data.session) return;

    await verifyAdmin(data.session.user);
    showDashboard(data.session.user);

  } catch (error) {
    showLogin();
    loginMessage.textContent = error.message;
  }
}

restoreSession();
