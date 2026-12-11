
const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");

loginForm.addEventListener("submit", function(event) {
  event.preventDefault();
  loginMessage.textContent = "JavaScript form handler is working!";
});

window.addEventListener("load", function() {
  if (!window.supabase) {
    loginMessage.textContent = "ERROR: Supabase library failed to load.";
  } else {
    loginMessage.textContent = "Supabase library loaded successfully.";
  }
});
