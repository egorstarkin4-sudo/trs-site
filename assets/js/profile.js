import { callEdge, clearSession, formatDate, getValidToken } from "./api.js";

const alertBox = document.getElementById("profile-alert");
const metaEl = document.getElementById("profile-meta");
const sbNick = document.getElementById("sb-nick");
const sbUid = document.getElementById("sb-uid");
const sbAvatar = document.getElementById("sb-avatar");
const sbRelease = document.getElementById("sb-release");
const navAdmin = document.getElementById("nav-admin");
const btnTopAdmin = document.getElementById("btn-top-admin");

const dotStatus = document.getElementById("dot-status");
const valStatus = document.getElementById("val-status");
const subStatus = document.getElementById("sub-status");
const valHwid = document.getElementById("val-hwid");
const subHwid = document.getElementById("sub-hwid");
const dlVerBadge = document.getElementById("dl-ver-badge");
const dlSha = document.getElementById("dl-sha");
const valKeyPrefix = document.getElementById("val-key-prefix");
const editNick = document.getElementById("edit-nick");
const btnDownload = document.getElementById("btn-download");
const btnSaveNick = document.getElementById("btn-save-nick");

function showAlert(msg, kind = "error") {
  alertBox.textContent = msg;
  alertBox.className = `alert ${kind}`;
}

function logout() {
  clearSession();
  window.location.replace("./index.html");
}

document.getElementById("btn-logout").addEventListener("click", logout);

async function loadProfile() {
  const token = await getValidToken();
  if (!token) {
    window.location.replace("./index.html");
    return;
  }

  const { status, data } = await callEdge("trs-web-profile", { method: "GET" });
  if (status === 401 || !data.ok) {
    logout();
    return;
  }

  const p = data.profile;
  const lic = data.license;
  const rel = data.release;
  const uidStr = String(p.uid).padStart(3, "0");

  sbNick.textContent = p.nickname;
  sbUid.textContent = `${data.is_admin ? "Admin · " : ""}UID #${uidStr}`;
  sbAvatar.textContent = (p.nickname || "T").charAt(0).toUpperCase();
  metaEl.textContent = `${p.nickname} · ${p.email} · UID #${uidStr}`;
  editNick.value = p.nickname;

  if (data.is_admin) {
    navAdmin.classList.remove("hidden");
    btnTopAdmin.classList.remove("hidden");
  }

  if (rel) {
    sbRelease.textContent = `Release ${rel.version}`;
    dlVerBadge.textContent = `Windows x64 · Версия ${rel.version}`;
    dlSha.textContent = rel.min_launcher_sha256
      ? `SHA-256: ${rel.min_launcher_sha256.slice(0, 32)}...`
      : "SHA-256: проверяется лаунчером";
  }

  if (!lic) {
    dotStatus.className = "dot muted";
    valStatus.textContent = "Нет лицензии";
    subStatus.textContent = "Обратитесь к администратору";
  } else if (lic.status === "active") {
    dotStatus.className = "dot green";
    valStatus.textContent = "Активна";
    subStatus.textContent = lic.expires_at ? `До ${formatDate(lic.expires_at)}` : "Навсегда · Lifetime";
  } else {
    dotStatus.className = "dot red";
    valStatus.textContent = lic.status === "revoked" ? "Аннулирована" : lic.status;
    subStatus.textContent = "Доступ к лаунчеру заблокирован";
    btnDownload.disabled = true;
  }

  valHwid.textContent = lic?.hwid_prefix || "Не привязан";
  subHwid.textContent = lic?.hwid_prefix ? "Привязан к устройству" : "Привяжется при первом запуске";
  valKeyPrefix.textContent = lic?.key_prefix || "TRS-••••";
}

btnDownload.addEventListener("click", async () => {
  btnDownload.disabled = true;
  const prev = btnDownload.textContent;
  btnDownload.textContent = "Генерация ссылки...";
  try {
    const { status, data } = await callEdge("trs-web-profile", {
      method: "POST",
      body: { action: "download_launcher" },
    });
    if (status !== 200 || !data.ok || !data.url) {
      throw new Error(data.error || "Не удалось получить ссылку на скачивание");
    }
    showAlert("Временная подписанная ссылка (60с) готова — загрузка началась.", "success");
    window.location.href = data.url;
  } catch (err) {
    showAlert(err.message || "Ошибка скачивания", "error");
  } finally {
    btnDownload.textContent = prev;
    btnDownload.disabled = false;
  }
});

document.getElementById("nick-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  btnSaveNick.disabled = true;
  try {
    const { status, data } = await callEdge("trs-web-profile", {
      method: "POST",
      body: { action: "update_nick", nickname: editNick.value.trim() },
    });
    if (status !== 200 || !data.ok) {
      throw new Error(data.error || "Ошибка сохранения ника");
    }
    showAlert("Никнейм обновлён.", "success");
    await loadProfile();
  } catch (err) {
    showAlert(err.message || "Ошибка", "error");
  } finally {
    btnSaveNick.disabled = false;
  }
});

loadProfile();
