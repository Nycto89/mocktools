async function runTool(slug, body) {
  try {
    const res = await fetch(`/tools/${slug}/`, {
      method: "POST",
      headers: {"Content-Type": "application/json", "X-CSRFToken": CSRF},
      body: JSON.stringify(body),
    });
    return await res.json();
  } catch (e) {
    console.error("runTool error:", slug, e);
    return null;
  }
}

async function runToolGeneric(slug, resultKey) {
  const modal = document.getElementById("modal-" + slug);
  const body = {};
  modal.querySelectorAll("[data-field]").forEach(el => {
    if (el.type === "checkbox") body[el.dataset.field] = el.checked;
    else if (el.type === "number") body[el.dataset.field] = el.value !== "" ? Number(el.value) : null;
    else body[el.dataset.field] = el.value;
  });

  const resultEl = document.getElementById("result-" + slug);
  const data = await runTool(slug, body);
  if (!data) return;

  if (data.error) {
    if (resultEl) {
      if (resultEl.tagName === "DIV") {
        resultEl.innerHTML = `<div class="alert alert-danger small py-2">${escHtml(data.error)}</div>`;
      } else {
        resultEl.value = data.error;
      }
    }
    return;
  }

  const value = data[resultKey] !== undefined ? data[resultKey] : "";
  if (resultEl) {
    if (resultEl.tagName === "DIV") resultEl.innerHTML = value;
    else resultEl.value = value;
  }
}

function copyText(id) {
  const el = document.getElementById(id);
  const text = el.value !== undefined ? el.value : el.innerText;
  navigator.clipboard.writeText(text).then(() => {
    const btn = event.target;
    const orig = btn.textContent;
    btn.textContent = "Copied!";
    setTimeout(() => btn.textContent = orig, 1500);
  });
}

function escHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}
