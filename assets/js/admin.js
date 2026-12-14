import { callEdge, clearSession, formatDate, formatTime, getValidToken } from "./api.js";

const view404 = document.getElementById("admin-404");
const shell = document.getElementById("admin-shell");
const alertBox = document.getElementById("adm-alert");
const admMeta = document.getElementById("adm-meta");
const admEmailSb = document.getElementById("adm-email-sb");
const admRelease = document.getElementById("adm-release");
const tbody = document.getElementById("licenses-tbody");
const auditList = document.getElementById("audit-list");
const searchInput = document.getElementById("user-search");
const genResult = document.getElementById("gen-key-result");
const genKeyText = document.getElementById("gen-key-text");

let allLicenses = [];

function showAlert(msg, kind = "error") {
  alertBox.textContent = msg;
  alertBox.className = `alert ${kind}`;
}

function statusMeta(st) {
  if (st === "active") return ["Активна", "green"];
  if (st === "unused") return ["Свободен", "amber"];
  if (st === "revoked" || st === "banned") return ["Отозвана", "red"];
  return [st || "—", "muted"];
}

function renderLicenses() {
  const q = searchInput.value.trim().toLowerCase();
  const filtered = q
    ? allLicenses.filter((l) =>
        (l.nickname || "").toLowerCase().includes(q) ||
        (l.email || "").toLowerCase().includes(q) ||
        (l.key_prefix || "").toLowerCase().includes(q)
      )
    : allLicenses;

  tbody.textContent = "";
  for (const l of filtered) {
    const tr = document.createElement("tr");

    const tdUid = document.createElement("td");
    tdUid.className = "mono";
    tdUid.style.color = "var(--text-muted)";
    tdUid.textContent = l.uid ? `#${String(l.uid).padStart(3, "0")}` : "—";

    const tdUser = document.createElement("td");
    const nameDiv = document.createElement("div");
    nameDiv.style.fontWeight = "500";
    nameDiv.textContent = l.nickname + (l.role === "admin" ? " [admin]" : "");
    const subDiv = document.createElement("div");
    subDiv.className = "mono";
    subDiv.style.fontSize = "11px";
    subDiv.style.color = "var(--text-muted)";
    subDiv.textContent = `${l.key_prefix} · ${l.email || "ожидает регистрации"} · ${l.expires_at ? formatDate(l.expires_at) : (l.duration_days && l.duration_days < 9000 ? `${l.duration_days}д` : "Lifetime")}`;
    tdUser.append(nameDiv, subDiv);

    const tdHw = document.createElement("td");
    tdHw.className = "mono";
    tdHw.style.fontSize = "12px";
    tdHw.style.color = "var(--text-sec)";
    tdHw.textContent = l.hwid_prefix || "—";

    const tdSt = document.createElement("td");
    const [stLabel, stDot] = statusMeta(l.status);
    const badge = document.createElement("span");
    badge.className = "dot-badge";
    const dot = document.createElement("span");
    dot.className = `dot ${stDot}`;
    badge.append(dot, document.createTextNode(stLabel));
    tdSt.appendChild(badge);

    const tdAct = document.createElement("td");
    const actWrap = document.createElement("div");
    actWrap.className = "actions-row";

    if (l.hwid_prefix) {
      const btnHw = document.createElement("button");
      btnHw.type = "button";
      btnHw.className = "btn btn-secondary btn-sm";
      btnHw.textContent = "Сброс HWID";
      btnHw.addEventListener("click", () => adminAction("reset_hwid", l.id, "HWID сброшен."));
      actWrap.appendChild(btnHw);
    }

    if (l.role !== "admin") {
      if (l.status === "revoked" || l.status === "banned") {
        const btnRes = document.createElement("button");
        btnRes.type = "button";
        btnRes.className = "btn btn-secondary btn-sm";
        btnRes.textContent = "Восстановить";
        btnRes.addEventListener("click", () => adminAction("restore_license", l.id, "Лицензия восстановлена."));
        actWrap.appendChild(btnRes);
      } else {
        const btnRev = document.createElement("button");
        btnRev.type = "button";
        btnRev.className = "btn btn-danger btn-sm";
        btnRev.textContent = "Отозвать";
        btnRev.addEventListener("click", () => adminAction("revoke_license", l.id, "Лицензия отозвана (игрок будет кикнут heartbeat)."));
        actWrap.appendChild(btnRev);
      }
    }

    tdAct.appendChild(actWrap);
    tr.append(tdUid, tdUser, tdHw, tdSt, tdAct);
    tbody.appendChild(tr);
  }
}

function renderAudit(logs) {
  auditList.textContent = "";
  for (const row of logs) {
    const div = document.createElement("div");
    div.className = "audit-row";

    const head = document.createElement("div");
    head.className = "audit-head";
    const ev = document.createElement("span");
    ev.className = "mono";
    ev.style.fontSize = "12px";
    ev.style.fontWeight = "500";
    if (row.event_type.includes("revoke") || row.event_type.includes("tamper") || row.event_type.includes("fail")) {
      ev.style.color = "var(--red)";
    } else if (row.event_type.includes("ok") || row.event_type.includes("generated")) {
      ev.style.color = "var(--green)";
    } else {
      ev.style.color = "var(--accent)";
    }
    ev.textContent = row.event_type;

    const tm = document.createElement("span");
    tm.className = "mono";
    tm.style.fontSize = "11px";
    tm.style.color = "var(--text-muted)";
    tm.textContent = formatTime(row.created_at);
    head.append(ev, tm);

    const det = document.createElement("div");
    det.style.fontSize = "12px";
    det.style.color = "var(--text-sec)";
    const dObj = row.details || {};
    det.textContent = Object.entries(dObj)
      .slice(0, 3)
      .map(([k, v]) => `${k}: ${v}`)
      .join(" · ") || (row.hwid_hash ? `hwid: ${row.hwid_hash.slice(0, 12)}...` : "—");

    div.append(head, det);
    auditList.appendChild(div);
  }
}

async function adminAction(action, licenseId, successMsg) {
  const { status, data } = await callEdge("trs-web-admin", {
    method: "POST",
    body: { action, license_id: licenseId },
  });
  if (status !== 200 || !data.ok) {
    showAlert(data.error || "Ошибка операции", "error");
    return;
  }
  showAlert(successMsg, "success");
  await loadDashboard();
}

async function loadDashboard() {
  const token = await getValidToken();
  if (!token) {
    view404.classList.remove("hidden");
    return;
  }

  const { status, data } = await callEdge("trs-web-admin", {
    method: "POST",
    body: { action: "dashboard" },
  });

  if (status !== 200 || !data.ok) {
    shell.classList.add("hidden");
    view404.classList.remove("hidden");
    return;
  }

  view404.classList.add("hidden");
  shell.classList.remove("hidden");

  admEmailSb.textContent = data.admin_email;
  admMeta.textContent = `Доступ подтверждён · ${data.admin_email} · Роль проверена в Supabase`;
  if (data.release) {
    admRelease.textContent = `Release ${data.release.version}`;
  }

  document.getElementById("kpi-active").textContent = String(data.stats.active);
  document.getElementById("kpi-unused").textContent = String(data.stats.unused);
  document.getElementById("kpi-revoked").textContent = String(data.stats.revoked);
  document.getElementById("kpi-users").textContent = String(data.stats.total_users);

  allLicenses = data.licenses || [];
  renderLicenses();
  renderAudit(data.audit_logs || []);
}

document.getElementById("gen-key-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("btn-gen-key");
  btn.disabled = true;
  try {
    const duration_days = Number(document.getElementById("gen-days").value);
    const label = document.getElementById("gen-label").value.trim();
    const { status, data } = await callEdge("trs-web-admin", {
      method: "POST",
      body: { action: "generate_key", duration_days, label },
    });
    if (status !== 200 || !data.ok) {
      throw new Error(data.error || "Не удалось создать ключ");
    }
    genKeyText.textContent = data.key;
    genResult.classList.remove("hidden");
    document.getElementById("gen-label").value = "";
    showAlert("Ключ создан. Скопируйте его сейчас — в открытом виде он показывается только один раз.", "success");
    await loadDashboard();
  } catch (err) {
    showAlert(err.message || "Ошибка генерации", "error");
  } finally {
    btn.disabled = false;
  }
});

document.getElementById("btn-copy-key").addEventListener("click", async () => {
  const key = genKeyText.textContent;
  if (!key || key === "—") return;
  await navigator.clipboard.writeText(key);
  showAlert("Ключ скопирован в буфер обмена.", "success");
});

searchInput.addEventListener("input", renderLicenses);
document.getElementById("btn-refresh").addEventListener("click", loadDashboard);
document.getElementById("btn-adm-logout").addEventListener("click", () => {
  clearSession();
  window.location.replace("./index.html");
});

// Custom Obsidian Select controller (portaled to body so glass stacking contexts can never clip it)
const customSelect = document.getElementById("gen-days-select");
const selectTrigger = document.getElementById("gen-days-trigger");
const selectMenu = customSelect ? customSelect.querySelector(".custom-select-menu") : null;
const selectLabel = document.getElementById("gen-days-label");
const selectHidden = document.getElementById("gen-days");
const selectPanel = customSelect ? customSelect.closest(".panel") : null;

function positionSelectMenu() {
  if (!selectTrigger || !selectMenu || !selectMenu.classList.contains("open")) return;
  const r = selectTrigger.getBoundingClientRect();
  selectMenu.style.left = `${r.left}px`;
  selectMenu.style.width = `${r.width}px`;
  const menuH = selectMenu.offsetHeight || 190;
  const spaceBelow = window.innerHeight - r.bottom - 12;
  if (spaceBelow < menuH && r.top > menuH + 12) {
    selectMenu.style.top = `${r.top - menuH - 6}px`;
  } else {
    selectMenu.style.top = `${r.bottom + 6}px`;
  }
}

function setSelectOpen(open) {
  if (!customSelect || !selectTrigger || !selectMenu) return;
  customSelect.classList.toggle("open", open);
  selectMenu.classList.toggle("open", open);
  selectTrigger.setAttribute("aria-expanded", String(open));
  if (selectPanel) selectPanel.classList.toggle("select-open", open);
  if (open) {
    positionSelectMenu();
  }
}

if (customSelect && selectTrigger && selectMenu) {
  document.body.appendChild(selectMenu);

  selectTrigger.addEventListener("click", (e) => {
    e.stopPropagation();
    setSelectOpen(!customSelect.classList.contains("open"));
  });

  selectMenu.querySelectorAll(".custom-select-option").forEach((opt) => {
    opt.addEventListener("click", () => {
      const val = opt.dataset.value;
      const text = opt.querySelector("span").textContent;
      selectHidden.value = val;
      selectLabel.textContent = text;
      selectMenu.querySelectorAll(".custom-select-option").forEach((o) => {
        const sel = o === opt;
        o.classList.toggle("selected", sel);
        o.setAttribute("aria-selected", String(sel));
      });
      setSelectOpen(false);
    });
  });

  window.addEventListener("scroll", positionSelectMenu, { passive: true });
  window.addEventListener("resize", positionSelectMenu, { passive: true });

  document.addEventListener("click", (e) => {
    if (!customSelect.contains(e.target) && !selectMenu.contains(e.target)) {
      setSelectOpen(false);
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      setSelectOpen(false);
    }
  });
}

loadDashboard();
