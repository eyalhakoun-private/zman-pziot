// עמוד הבית — טעינת חדשות מהשרת
const monthsHe = ["ינואר","פברואר","מרץ","אפריל","מאי","יוני","יולי","אוגוסט","ספטמבר","אוקטובר","נובמבר","דצמבר"];

function formatDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return iso;
  return `${d.getDate()} ב${monthsHe[d.getMonth()]} ${d.getFullYear()}`;
}

async function loadNews() {
  const grid = document.getElementById("newsGrid");
  try {
    const res = await fetch("/api/news");
    const items = await res.json();
    if (!items.length) {
      grid.innerHTML = '<p style="color:var(--cream-dim)">אין חדשות כרגע.</p>';
      return;
    }
    grid.innerHTML = items
      .map(
        (n) => `
      <article class="news-card">
        <time>${formatDate(n.date)}</time>
        <h3>${escapeHtml(n.title)}</h3>
        <p>${escapeHtml(n.body)}</p>
      </article>`
      )
      .join("");
  } catch {
    grid.innerHTML = '<p style="color:var(--red-bright)">שגיאה בטעינת החדשות.</p>';
  }
}

function escapeHtml(s = "") {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

loadNews();
