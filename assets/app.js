(function () {
  "use strict";

  function getUtms() {
    var params = new URLSearchParams(window.location.search);
    return {
      utm_source: params.get("utm_source") || "",
      utm_medium: params.get("utm_medium") || "",
      utm_campaign: params.get("utm_campaign") || "",
      utm_term: params.get("utm_term") || "",
      utm_content: params.get("utm_content") || ""
    };
  }

  function normalizePhoneDigits(raw) {
    var digits = String(raw || "").replace(/\D/g, "");
    if (digits.length === 11 && digits.charAt(0) === "1") {
      digits = digits.slice(1);
    }
    return digits;
  }

  // Accepts a full Canadian postal code (e.g. "T2P 1J9", "t2p1j9") or a Forward Sortation Area (e.g. "T2N", "T3H", "T4A", "T1S").
  function normalizePostalCode(raw) {
    var v = String(raw || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    var letter = "[ABCEGHJ-NPRSTVXY]";
    var later = "[ABCEGHJ-NPRSTV-Z]";
    var full = new RegExp("^" + letter + "\\d" + later + "\\d" + later + "\\d$");
    var fsa = new RegExp("^" + letter + "\\d" + later + "$");
    if (full.test(v)) return v.slice(0, 3) + " " + v.slice(3);
    if (fsa.test(v)) return v;
    return "";
  }

  function initForm(form) {
    var statusEl = form.querySelector(".form-status");
    var submitBtn = form.querySelector('button[type="submit"]');

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!statusEl) return;

      var cfg = window.SITE_CONFIG || {};
      var fd = new FormData(form);

      var fullName = String(fd.get("full_name") || "").trim();
      var phoneRaw = String(fd.get("phone") || "").trim();
      var phoneDigits = normalizePhoneDigits(phoneRaw);
      var email = String(fd.get("email") || "").trim();
      var postal = normalizePostalCode(fd.get("zip_code"));
      var town = String(fd.get("town") || cfg.defaultTown || "Calgary").trim();
      var damageType = String(fd.get("damage_type") || "").trim();
      var standingWater = String(fd.get("standing_water") || "").trim();
      var insuranceClaim = String(fd.get("insurance_claim") || "Unsure").trim();
      var urgency = String(fd.get("urgency") || "").trim();
      var notes = String(fd.get("notes") || "").trim();
      var consentEl = form.querySelector('input[name="tcpa_consent"]');
      var consent = !!(consentEl && consentEl.checked);

      function fail(msg) {
        statusEl.className = "form-status is-error";
        statusEl.textContent = msg;
      }

      if (!fullName || phoneDigits.length !== 10) {
        fail("Please enter your full name and a valid 10-digit Canadian phone number.");
        return;
      }
      if (!postal) {
        fail("Please enter a valid Canadian postal code, such as T2P 1J9, or the first three characters, such as T2N.");
        return;
      }
      if (!consent) {
        fail("Please check the consent box so Calgary Senior Home Care Match and a matched local home-care agency may contact you about your request.");
        return;
      }

      var utms = getUtms();
      var payload = {
        full_name: fullName,
        phone: phoneRaw,
        phone_digits: phoneDigits,
        email: email,
        zip_code: postal,
        town: town,
        market: cfg.market || "calgary-ab-senior-care",
        damage_type: damageType,
        standing_water: standingWater,
        insurance_claim: insuranceClaim,
        urgency: urgency,
        notes: notes,
        tcpa_consent: true,
        consent_type: "CASL & Alberta PIPA express consent",
        consent_timestamp: new Date().toISOString(),
        page_url: window.location.href,
        page_title: document.title,
        referrer: document.referrer || "",
        utm_source: utms.utm_source,
        utm_medium: utms.utm_medium,
        utm_campaign: utms.utm_campaign,
        utm_term: utms.utm_term,
        utm_content: utms.utm_content
      };

      var origText = submitBtn ? submitBtn.textContent : "";
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Sending your care request...";
      }
      statusEl.className = "form-status is-pending";
      statusEl.textContent = "Submitting your Calgary home-care request...";

      var webhookUrl = cfg.ghlWebhookUrl;
      if (!webhookUrl) {
        fail("The request service is temporarily unavailable. Please try again shortly.");
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = origText; }
        return;
      }

      fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      })
        .then(function (res) {
          if (!res.ok) throw new Error("HTTP " + res.status);
          statusEl.className = "form-status is-success";
          statusEl.textContent = "Thank you. Your care request was received, and a local Calgary-area senior home-care agency may contact you shortly.";
          form.reset();
        })
        .catch(function () {
          fail("We could not send your request right now. Please check your connection and try again.");
        })
        .finally(function () {
          if (submitBtn) {
            submitBtn.disabled = false;
            submitBtn.textContent = origText || "Request My Free Care Match";
          }
        });
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    var forms = document.querySelectorAll("form.lead-match-form");
    for (var i = 0; i < forms.length; i++) initForm(forms[i]);
  });
})();
