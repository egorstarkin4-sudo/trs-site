import { callEdge, getValidToken, signInWithPassword } from "./api.js";

let mode = "login";

const tabLogin = document.getElementById("tab-login");
const tabRegister = document.getElementById("tab-register");
const heading = document.getElementById("auth-heading");
const wrapKey = document.getElementById("wrap-key");
const wrapNick = document.getElementById("wrap-nick");
const inputKey = document.getElementById("input-key");
const inputNick = document.getElementById("input-nick");
const inputEmail = document.getElementById("input-email");
const inputPass = document.getElementById("input-password");
const btnSubmit = document.getElementById("btn-submit");
const alertBox = document.getElementById("auth-alert");
const hintText = document.getElementById("auth-hint");
const form = document.getElementById("auth-form");

function showAlert(msg, kind = "error") {
  alertBox.textContent = msg;
  alertBox.className = `alert ${kind}`;
}

function hideAlert() {
  alertBox.className = "alert hidden";
  alertBox.textContent = "";
}

function setMode(next) {
  mode = next;
  hideAlert();
  const isReg = mode === "register";
  tabLogin.classList.toggle("active", !isReg);
  tabRegister.classList.toggle("active", isReg);
  tabLogin.setAttribute("aria-selected", String(!isReg));
  tabRegister.setAttribute("aria-selected", String(isReg));

  wrapKey.classList.toggle("hidden", !isReg);
  wrapNick.classList.toggle("hidden", !isReg);
  inputKey.required = isReg;
  inputNick.required = isReg;

  heading.textContent = isReg ? "Создание аккаунта" : "Вход в аккаунт";
  btnSubmit.textContent = isReg ? "Активировать ключ и войти" : "Войти";
  inputPass.autocomplete = isReg ? "new-password" : "current-password";
  hintText.textContent = isReg
    ? "Ключ одноразовый: он создаёт аккаунт и сразу активирует лицензию для лаунчера."
    : "Нет аккаунта? Переключитесь на «Регистрация» и введите ключ, выданный администратором.";
}

tabLogin.addEventListener("click", () => setMode("login"));
tabRegister.addEventListener("click", () => setMode("register"));

// Redirect to profile if already signed in
(async () => {
  const token = await getValidToken();
  if (token) {
    window.location.replace("./profile.html");
  }
})();

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  hideAlert();
  btnSubmit.disabled = true;

  const email = inputEmail.value.trim();
  const password = inputPass.value;

  try {
    if (mode === "register") {
      const key = inputKey.value.trim();
      const nickname = inputNick.value.trim();
      const { status, data } = await callEdge("trs-web-register", {
        method: "POST",
        auth: false,
        body: { key, nickname, email, password },
      });
      if (status !== 200 || !data.ok) {
        throw new Error(data.error || "Ошибка регистрации");
      }
      showAlert("Аккаунт создан и ключ активирован. Выполняем вход...", "success");
    }

    await signInWithPassword(email, password);
    window.location.replace("./profile.html");
  } catch (err) {
    showAlert(err.message || "Ошибка авторизации", "error");
    btnSubmit.disabled = false;
  }
});
