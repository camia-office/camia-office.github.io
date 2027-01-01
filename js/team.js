(function () {
  const officeShell = document.getElementById("office-shell");
  const jumpLinks = document.querySelectorAll('.jump-nav a, .jump-chip, .scroll-hint');
  const memberCards = document.querySelectorAll(".skill-card[data-person]");

  function entered() {
    return document.body.classList.contains("office-entered");
  }

  function setTeamView(on) {
    document.body.classList.toggle("viewing-team", Boolean(on) && entered());
  }

  function updateTeamView() {
    if (!officeShell || !entered()) {
      setTeamView(false);
      return;
    }
    const rect = officeShell.getBoundingClientRect();
    setTeamView(rect.bottom < window.innerHeight * 0.42);
  }

  function scrollToId(id) {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  jumpLinks.forEach((link) => {
    link.addEventListener("click", (ev) => {
      const href = link.getAttribute("href") || "";
      if (!href.startsWith("#")) return;
      ev.preventDefault();
      if (!entered() && window.CAMIA && typeof window.CAMIA.enter === "function") {
        window.CAMIA.enter();
      }
      scrollToId(href.slice(1));
    });
  });

  memberCards.forEach((card) => {
    card.addEventListener("click", () => {
      const id = card.getAttribute("data-person");
      scrollToId("office-shell");
      window.setTimeout(() => {
        if (window.CAMIA && typeof window.CAMIA.open === "function") window.CAMIA.open(id);
      }, 280);
    });
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.addEventListener("keydown", (ev) => {
      if (ev.key === "Enter" || ev.key === " ") {
        ev.preventDefault();
        card.click();
      }
    });
  });

  window.addEventListener("scroll", updateTeamView, { passive: true });
  window.addEventListener("resize", updateTeamView);
  window.addEventListener("camia-office-entered", updateTeamView);
  updateTeamView();
})();
