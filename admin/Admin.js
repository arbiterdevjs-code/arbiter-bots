
const SUPABASE_URL = "https://wvdlkublsfwpgziryvex.supabase.co";
const SUPABASE_KEY = "sb_publishable_ktOnMiDs7eoVS1zASvJ9jQ_ls_DJXrY";

const supabase = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_KEY
);

const loginSection = document.getElementById("login-section");
const dashboardSection = document.getElementById("dashboard-section");
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");
const dashboardContent = document.getElementById("dashboard-content");
const logoutButton = document.getElementById("logout-button");

async function checkAdmin(user) {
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

function showDashboard(user) {
  loginSection.hidden = true;
  dashboardSection.hidden = false;

  dashboardContent.innerHTML = `
    <h2>Overview</h2>
    <p>Welcome, Administrator.</p>
    <p>Signed in as: ${user.email}</p>
    <p>ARBITER BOTS admin panel is connected to Supabase.</p>
  `;
}

function showLogin() {
  dashboardSection.hidden = true;
  loginSection.hidden = false;
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  loginMessage.textContent = "Signing in...";

  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password
  });

  if (error) {
    loginMessage.textContent = error.message;
    return;
  }

  try {
    await checkAdmin(data.user);
    loginMessage.textContent = "";
    showDashboard(data.user);
  } catch (error) {
    loginMessage.textContent = error.message;
  }
});

logoutButton.addEventListener("click", async () => {
  await supabase.auth.signOut();
  showLogin();
  loginMessage.textContent = "You have signed out.";
});

async function restoreSession() {
  const { data, error } = await supabase.auth.getSession();

  if (error) {
    loginMessage.textContent = error.message;
    return;
  }

  if (!data.session) return;

  try {
    await checkAdmin(data.session.user);
    showDashboard(data.session.user);
  } catch (error) {
    showLogin();
    loginMessage.textContent = error.message;
  }
}

restoreSession();
