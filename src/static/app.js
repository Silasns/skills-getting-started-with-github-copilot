document.addEventListener("DOMContentLoaded", () => {
  const activitiesList = document.getElementById("activities-list");
  const activitySelect = document.getElementById("activity");
  const signupForm = document.getElementById("signup-form");
  const messageDiv = document.getElementById("message");

  // utilitário para escapar HTML (pequena proteção XSS)
  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  // utilitário para gerar iniciais a partir do email/nome
  function getInitials(str) {
    const local = String(str).split("@")[0];
    const parts = local.split(/[.\-_ ]+/).filter(Boolean);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("");
    return initials || local[0]?.toUpperCase() || "?";
  }

  // Function to fetch activities from API
  async function fetchActivities() {
    try {
      const response = await fetch("/activities", { cache: "no-store" });
      const activities = await response.json();

      // Clear loading message and select options
      activitiesList.innerHTML = "";
      activitySelect.innerHTML =
        '<option value="">-- Select an activity --</option>';

      // Populate activities list
      Object.entries(activities).forEach(([name, details]) => {
        const activityCard = document.createElement("div");
        activityCard.className = "activity-card";
        // store activity name to assist delegated handlers
        activityCard.dataset.activity = name;

        const spotsLeft =
          details.max_participants - details.participants.length;

        // Build participants HTML with badge design and "mostrar mais" toggle
        let participantsHTML = "";
        if (!details.participants || details.participants.length === 0) {
          participantsHTML =
            '<p class="participants-none"><em>No participants yet</em></p>';
        } else {
          const maxVisible = 5;
          const total = details.participants.length;
          const visible = details.participants.slice(0, maxVisible);
          const extra = details.participants.slice(maxVisible);

          const visibleBadges = visible
            .map(
              (p) =>
                `<span class="participant-badge" data-email="${escapeHtml(
                  p
                )}" title="${escapeHtml(
                  p
                )}"><span class="participant-initials">${escapeHtml(
                  getInitials(p)
                )}</span><span class="participant-name">${escapeHtml(
                  p
                )}</span><button type="button" class="participant-delete" aria-label="Remove participant">✖</button></span>`
            )
            .join("");

          let extraHTML = "";
          if (extra.length) {
            const extraBadges = extra
              .map(
                (p) =>
                  `<span class="participant-badge" data-email="${escapeHtml(
                    p
                  )}" title="${escapeHtml(
                    p
                  )}"><span class="participant-initials">${escapeHtml(
                    getInitials(p)
                  )}</span><span class="participant-name">${escapeHtml(
                    p
                  )}</span><button type="button" class="participant-delete" aria-label="Remove participant">✖</button></span>`
              )
              .join("");
            extraHTML = `<div class="participants-extra hidden">${extraBadges}<button type="button" class="toggle-participants hide">Mostrar menos</button></div>`;
          }

          const moreButton =
            extra.length > 0
              ? `<button type="button" class="toggle-participants show-more" aria-expanded="false">+${extra.length} mais</button>`
              : "";

          participantsHTML = `<div class="participants-container">${visibleBadges}${moreButton}${extraHTML}</div>`;
        }

        activityCard.innerHTML = `
          <h4>${escapeHtml(name)}</h4>
          <p>${escapeHtml(details.description)}</p>
          <p><strong>Schedule:</strong> ${escapeHtml(details.schedule)}</p>
          <p class="availability"><strong>Availability:</strong> ${spotsLeft} spots left</p>
          <h5 class="participants-title">Participants (${
            details.participants.length
          })</h5>
          ${participantsHTML}
        `;

        activitiesList.appendChild(activityCard);

        // Add option to select dropdown
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        activitySelect.appendChild(option);
      });
    } catch (error) {
      activitiesList.innerHTML =
        "<p>Failed to load activities. Please try again later.</p>";
      console.error("Error fetching activities:", error);
    }
  }

  // Handle form submission
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const activity = document.getElementById("activity").value;

    try {
      const response = await fetch(
        `/activities/${encodeURIComponent(
          activity
        )}/signup?email=${encodeURIComponent(email)}`,
        {
          method: "POST",
          cache: "no-store",
        }
      );

      const result = await response.json();

      if (response.ok) {
        messageDiv.textContent = result.message;
        messageDiv.className = "success";
        signupForm.reset();

        // Re-fetch activities to reflect the new participant
        await fetchActivities();
      } else {
        messageDiv.textContent = result.detail || "An error occurred";
        messageDiv.className = "error";
      }

      messageDiv.classList.remove("hidden");

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);
    } catch (error) {
      messageDiv.textContent = "Failed to sign up. Please try again.";
      messageDiv.className = "error";
      messageDiv.classList.remove("hidden");
      console.error("Error signing up:", error);
    }
  });

  // Delegated handler para ações dentro de activities list (mostrar mais/menos e remoção)
  activitiesList.addEventListener("click", async (event) => {
    // Remover participante
    const deleteBtn = event.target.closest(".participant-delete");
    if (deleteBtn) {
      const card = deleteBtn.closest(".activity-card");
      if (!card) return;
      const activity =
        card.dataset.activity || card.querySelector("h4")?.textContent;
      const badge = deleteBtn.closest(".participant-badge");
      const email = badge?.dataset?.email;
      if (!activity || !email) return;

      try {
        const response = await fetch(
          `/activities/${encodeURIComponent(
            activity
          )}/participants?email=${encodeURIComponent(email)}`,
          c
        );
        const result = await response.json();
        if (response.ok) {
          messageDiv.textContent = result.message;
          messageDiv.className = "success";
          messageDiv.classList.remove("hidden");
          // Recarrega atividades para manter consistência com backend
          await fetchActivities();
        } else {
          messageDiv.textContent =
            result.detail || "Failed to remove participant";
          messageDiv.className = "error";
          messageDiv.classList.remove("hidden");
        }
      } catch (err) {
        messageDiv.textContent =
          "Failed to remove participant. Please try again.";
        messageDiv.className = "error";
        messageDiv.classList.remove("hidden");
        console.error("Error removing participant:", err);
      }

      // Hide message after 5 seconds
      setTimeout(() => {
        messageDiv.classList.add("hidden");
      }, 5000);

      return;
    }

    // Toggle "mostrar mais / menos"
    const btn = event.target.closest(".toggle-participants");
    if (!btn) return;
    const card = btn.closest(".activity-card");
    if (!card) return;
    const extra = card.querySelector(".participants-extra");
    const showBtn = card.querySelector(".show-more");

    if (extra) {
      const isHidden = extra.classList.toggle("hidden");
      // Atualiza texto e aria-expanded para acessibilidade
      if (showBtn) {
        if (isHidden) {
          showBtn.setAttribute("aria-expanded", "false");
          showBtn.textContent = `+${
            extra.querySelectorAll(".participant-badge").length
          } mais`;
        } else {
          showBtn.setAttribute("aria-expanded", "true");
          showBtn.textContent = "Mostrar menos";
        }
      }
      // Se clicou botão interno "Mostrar menos", sincroniza o botão superior
      if (btn.classList.contains("hide") && showBtn) {
        showBtn.setAttribute("aria-expanded", "false");
        showBtn.textContent = `+${
          extra.querySelectorAll(".participant-badge").length
        } mais`;
      }
    }
  });

  // Initialize app
  fetchActivities();
});
