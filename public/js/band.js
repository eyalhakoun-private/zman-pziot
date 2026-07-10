// אזור הלהקה — לוח הופעות (מוגן)
const monthsHe = ["ינו","פבר","מרץ","אפר","מאי","יוני","יולי","אוג","ספט","אוק","נוב","דצמ"];
const typeClass = { "חזרה": "badge--rehearsal", "פסטיבל": "badge--festival" };

function escapeHtml(s = "") {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function loadSchedule() {
  const list = document.getElementById("scheduleList");
  try {
    const res = await fetch("/api/schedule");
    if (res.status === 401) { window.location.href = "/login.html"; return; }
    const items = await res.json();
    if (!items.length) {
      list.innerHTML = '<p style="color:var(--cream-dim)">אין אירועים בלוח. הוסיפו את הראשון!</p>';
      return;
    }
    list.innerHTML = items
      .map((ev) => {
        const d = new Date(ev.date);
        const day = isNaN(d) ? "?" : d.getDate();
        const mon = isNaN(d) ? "" : monthsHe[d.getMonth()];
        const badge = typeClass[ev.type] || "";
        const meta = [ev.time, ev.location].filter(Boolean).join(" · ");
        return `
        <div class="event-card">
          <div class="event-date"><div class="day">${day}</div><div class="month">${mon}</div></div>
          <div class="event-body">
            <span class="badge ${badge}">${escapeHtml(ev.type || "אירוע")}</span>
            <h3>${escapeHtml(ev.title)}</h3>
            ${meta ? `<div class="event-meta">${escapeHtml(meta)}</div>` : ""}
            ${ev.notes ? `<div class="event-notes">${escapeHtml(ev.notes)}</div>` : ""}
          </div>
          <button class="btn btn--danger" data-id="${ev.id}">מחיקה</button>
        </div>`;
      })
      .join("");

    list.querySelectorAll(".btn--danger").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (!confirm("למחוק את האירוע?")) return;
        await fetch(`/api/schedule/${btn.dataset.id}`, { method: "DELETE" });
        loadSchedule();
      });
    });
  } catch {
    list.innerHTML = '<p style="color:var(--red-bright)">שגיאה בטעינת הלוח.</p>';
  }
}

// טופס הוספה
const addForm = document.getElementById("addForm");
document.getElementById("toggleAdd").addEventListener("click", () => addForm.classList.toggle("open"));
document.getElementById("cancelAdd").addEventListener("click", () => addForm.classList.remove("open"));

addForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    date: document.getElementById("f_date").value,
    time: document.getElementById("f_time").value,
    title: document.getElementById("f_title").value,
    location: document.getElementById("f_location").value,
    type: document.getElementById("f_type").value,
    notes: document.getElementById("f_notes").value,
  };
  const res = await fetch("/api/schedule", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (res.ok) {
    addForm.reset();
    addForm.classList.remove("open");
    loadSchedule();
  } else {
    alert("שגיאה בשמירה — ודאו שמילאתם תאריך וכותרת.");
  }
});

// התנתקות
document.getElementById("logoutBtn").addEventListener("click", async (e) => {
  e.preventDefault();
  await fetch("/api/logout", { method: "POST" });
  window.location.href = "/";
});

loadSchedule();
