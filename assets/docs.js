(function () {
  const root = document.documentElement;
  const themeBtn = document.getElementById("theme-btn");
  const menuBtn = document.getElementById("menu-btn");
  const sidebar = document.getElementById("sidebar");
  const searchInput = document.getElementById("doc-search");
  const navLinks = Array.from(document.querySelectorAll(".nav-link"));
  const sections = Array.from(document.querySelectorAll(".doc-section"));

  function setTheme(next) {
    root.setAttribute("data-theme", next);
    localStorage.setItem("atlass_docs_theme", next);
    themeBtn.textContent = next === "dark" ? "☀ Light" : "🌙 Dark";
  }

  setTheme(localStorage.getItem("atlass_docs_theme") || "dark");
  themeBtn.addEventListener("click", () => {
    setTheme(root.getAttribute("data-theme") === "dark" ? "light" : "dark");
  });

  menuBtn.addEventListener("click", () => sidebar.classList.toggle("open"));
  navLinks.forEach((a) => a.addEventListener("click", () => sidebar.classList.remove("open")));

  // Copy command buttons
  document.querySelectorAll(".copy-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const target = document.getElementById(btn.dataset.copy);
      if (!target) return;
      try {
        await navigator.clipboard.writeText(target.textContent || "");
        const prev = btn.textContent;
        btn.textContent = "Copied!";
        setTimeout(() => { btn.textContent = prev; }, 1400);
      } catch {
        btn.textContent = "Copy failed";
      }
    });
  });

  // Search filter across sections
  searchInput.addEventListener("input", () => {
    const q = searchInput.value.trim().toLowerCase();
    sections.forEach((sec) => {
      const match = !q || (sec.textContent || "").toLowerCase().includes(q);
      sec.classList.toggle("hidden-by-search", !match);
    });
  });

  // Active link on scroll
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        navLinks.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#" + entry.target.id));
      }
    });
  }, { rootMargin: "-20% 0px -65% 0px" });
  sections.forEach((s) => obs.observe(s));

  // Lightweight safe Markdown-to-DOM renderer (escapes HTML first)
  function esc(str) {
    return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function inlineMd(str) {
    let out = esc(str);
    out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
    out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
    out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+|[A-Za-z0-9_./#-]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
    return out;
  }

  function renderMarkdown(md) {
    const lines = md.replace(/\r\n/g, "\n").split("\n");
    const html = [];
    let inCode = false;
    let codeBuf = [];
    let inList = false;
    let tableRows = [];

    function flushList() {
      if (inList) { html.push("</ul>"); inList = false; }
    }
    function flushTable() {
      if (!tableRows.length) return;
      html.push("<table><thead><tr>");
      tableRows[0].forEach((cell) => html.push(`<th>${inlineMd(cell)}</th>`));
      html.push("</tr></thead><tbody>");
      tableRows.slice(2).forEach((row) => {
        html.push("<tr>");
        row.forEach((cell) => html.push(`<td>${inlineMd(cell)}</td>`));
        html.push("</tr>");
      });
      html.push("</tbody></table>");
      tableRows = [];
    }

    for (const line of lines) {
      if (line.startsWith("```")) {
        flushList(); flushTable();
        if (!inCode) {
          inCode = true;
          codeBuf = [];
        } else {
          html.push(`<pre><code>${esc(codeBuf.join("\n"))}</code></pre>`);
          inCode = false;
        }
        continue;
      }
      if (inCode) { codeBuf.push(line); continue; }

      if (/^\|.+\|$/.test(line.trim())) {
        flushList();
        const cells = line.trim().slice(1, -1).split("|").map((c) => c.trim());
        tableRows.push(cells);
        continue;
      } else {
        flushTable();
      }

      if (/^---+$/.test(line.trim())) { flushList(); html.push("<hr/>"); continue; }
      const h = line.match(/^(#{1,4})\s+(.*)$/);
      if (h) {
        flushList();
        const lvl = h[1].length;
        html.push(`<h${lvl}>${inlineMd(h[2])}</h${lvl}>`);
        continue;
      }
      const li = line.match(/^[-*]\s+(.*)$/);
      if (li) {
        if (!inList) { html.push("<ul>"); inList = true; }
        html.push(`<li>${inlineMd(li[1])}</li>`);
        continue;
      }
      flushList();
      if (line.trim() === "") continue;
      if (line.startsWith("> ")) {
        html.push(`<blockquote class="note">${inlineMd(line.slice(2))}</blockquote>`);
      } else {
        html.push(`<p>${inlineMd(line)}</p>`);
      }
    }
    flushList(); flushTable();
    return html.join("\n");
  }

  const viewer = document.getElementById("md-viewer");
  const viewerName = document.getElementById("viewer-filename");
  const viewerRaw = document.getElementById("viewer-raw-link");
  const tabs = Array.from(document.querySelectorAll(".tab-btn"));

  async function loadManual(path) {
    viewerName.textContent = path;
    viewerRaw.href = path;
    viewer.textContent = "Loading " + path + "…";
    try {
      const resp = await fetch(path);
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      const txt = await resp.text();
      viewer.innerHTML = renderMarkdown(txt);
    } catch (err) {
      viewer.innerHTML = `<p>Could not preview <code>${esc(path)}</code> offline. Open <a href="${esc(path)}">${esc(path)}</a> directly.</p>`;
    }
  }

  tabs.forEach((btn) => {
    btn.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      btn.classList.add("active");
      loadManual(btn.dataset.doc);
    });
  });

  loadManual("docs/USER_MANUAL.md");
})();
