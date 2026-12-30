/*
 * FarmXT browser authentication adapter.
 *
 * This replaces the demo OTPs stored in localStorage on the three public
 * account flows.  The only credential saved in the browser is a short-lived
 * Supabase access token in sessionStorage; legacy localStorage keys below are
 * a display-only compatibility mirror for the existing dashboard pages.
 */
(function attachFarmXtAuth(global) {
  "use strict";

  const API_BASE_URL = global.FARMXT_API_BASE_URL ||
    ((global.location?.protocol === "http:" || global.location?.protocol === "https:")
      ? global.location.origin
      : "http://localhost:3001");
  const SESSION_KEY = "farmxtApiSession";
  const pageName = global.location.pathname.split("/").pop().toLowerCase();
  const roleLabels = { farmer: "Farmer", client: "Client", bulk_buyer: "BulkBuyer", admin: "Admin" };
  const legacyKeys = { farmer: "currentFarmer", client: "currentClient", bulk_buyer: "currentBulkBuyer", admin: "currentAdmin" };

  function readSession() {
    try {
      const session = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
      if (!session?.accessToken) return null;
      if (session.expiresAt && Date.now() >= Number(session.expiresAt) * 1000) {
        sessionStorage.removeItem(SESSION_KEY);
        return null;
      }
      return session;
    } catch (_) {
      sessionStorage.removeItem(SESSION_KEY);
      return null;
    }
  }

  function saveSession(session) {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({
      accessToken: session.accessToken,
      expiresAt: session.expiresAt,
      role: session.role
    }));
  }

  function clearSession() {
    sessionStorage.removeItem(SESSION_KEY);
  }

  function api() {
    if (!global.FarmXTApi) throw new Error("FarmXT API helper did not load.");
    return global.FarmXTApi.create(API_BASE_URL, () => readSession()?.accessToken || null);
  }

  function validMobile(mobile) {
    return /^[6-9]\d{9}$/.test(mobile);
  }

  function legacyProfile(profile) {
    return {
      id: profile.id,
      name: profile.full_name,
      fullName: profile.full_name,
      mobile: (profile.phone || "").replace(/^\+91/, ""),
      phone: profile.phone,
      village: profile.village_or_city || "",
      role: profile.role
    };
  }

  function mirrorForExistingPages(profile) {
    const role = profile.role;
    if (!legacyKeys[role]) return;
    const legacy = legacyProfile(profile);
    localStorage.setItem("userType", roleLabels[role]);
    localStorage.setItem(legacyKeys[role], JSON.stringify(legacy));
    localStorage.setItem("currentUser", JSON.stringify(legacy));
  }

  async function finishVerification({ phone, token, expectedRole }) {
    const verified = await api().verifyOtp({ phone, token, role: expectedRole });
    saveSession({ ...verified, role: expectedRole });
    const { profile } = await api().getMe();
    if (profile.role !== expectedRole) {
      clearSession();
      throw new Error("This phone number is registered with a different FarmXT account type.");
    }
    mirrorForExistingPages(profile);
    return profile;
  }

  function loginConfiguration() {
    if (pageName === "farmer_login.html") return { role: "farmer", destination: "farmer_dashboard.html" };
    if (pageName === "client_login.html") return { role: "client", destination: "client_dashboard.html" };
    if (pageName === "bulk_buyer_login.html") return { role: "bulk_buyer", destination: "bulk_buyer_dashboard.html" };
    if (pageName === "admin_login.html") return { role: "admin", destination: "admin_dashboard.html" };
    return null;
  }

  function signUpConfiguration() {
    if (pageName === "farmer_sign_up.html") {
      return {
        role: "farmer",
        destination: "farmer_dashboard.html",
        fullName: () => byId("farmerName").value.trim(),
        details: () => ({
          fullName: byId("farmerName").value.trim(),
          villageOrCity: byId("village").value.trim(),
          governmentProofType: byId("agriculturalProofType").value
        }),
        document: () => ({ element: byId("agriculturalProof"), type: byId("agriculturalProofType").value })
      };
    }
    if (pageName === "client_sign_up.html") {
      return {
        role: "client",
        destination: "client_dashboard.html",
        fullName: () => byId("name").value.trim(),
        details: () => ({
          fullName: byId("name").value.trim(),
          rationCardType: document.querySelector('input[name="rationType"]:checked')?.value
        }),
        document: () => ({ element: byId("rationPhoto"), type: "Ration Card" })
      };
    }
    if (pageName === "bulk_buyer_signup.html") {
      return {
        role: "bulk_buyer",
        destination: "bulk_buyer_dashboard.html",
        fullName: () => byId("ownerName").value.trim(),
        details: () => ({
          fullName: byId("ownerName").value.trim(),
          businessName: byId("businessName").value.trim(),
          ownerName: byId("ownerName").value.trim(),
          location: byId("location").value.trim(),
          businessProofType: byId("businessProofType").value,
          description: byId("description").value.trim()
        }),
        document: () => ({ element: byId("businessProof"), type: byId("businessProofType").value })
      };
    }
    return null;
  }

  function byId(id) {
    const element = document.getElementById(id);
    if (!element) throw new Error(`Missing ${id} field on this page.`);
    return element;
  }

  function validateSignUp(config) {
    const form = byId("signupForm");
    if (!form.checkValidity()) {
      form.reportValidity();
      return false;
    }
    const name = config.fullName();
    const mobile = byId("mobile").value.trim();
    const documentInfo = config.document();
    const file = documentInfo.element.files?.[0];
    if (name.length < 2) throw new Error("Please enter a full name.");
    if (!validMobile(mobile)) throw new Error("Enter a valid 10-digit Indian mobile number.");
    if (!file) throw new Error("Please select the required proof document.");
    if (!new Set(["image/jpeg", "image/png", "application/pdf"]).has(file.type) || file.size > 2 * 1024 * 1024) {
      throw new Error("The proof must be a JPG, PNG, or PDF no larger than 2 MB.");
    }
    return { mobile, file, documentType: documentInfo.type };
  }

  async function uploadDocument(file, documentType) {
    const body = new FormData();
    body.append("document", file, file.name);
    body.append("documentType", documentType);
    await api().request("/api/auth/me/document", { method: "POST", body });
  }

  function attachLogin() {
    const config = loginConfiguration();
    if (!config) return;
    const form = byId("loginForm");
    const mobile = byId("mobile");
    const otp = byId("otp");
    const send = byId("sendOtp");
    const otpSection = byId("otpSection");
    const timer = byId("timer");

    send.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const phone = mobile.value.trim();
      if (!validMobile(phone)) {
        alert("Enter a valid 10-digit Indian mobile number.");
        mobile.focus();
        return;
      }
      send.disabled = true;
      try {
        await api().requestOtp({ phone, role: config.role });
        otp.value = "";
        otpSection.style.display = "block";
        timer.textContent = "An SMS code was sent. It expires in 60 seconds.";
        otp.focus();
      } catch (error) {
        alert(error.message);
      } finally {
        send.disabled = false;
      }
    }, true);

    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      const phone = mobile.value.trim();
      const token = otp.value.trim();
      if (!validMobile(phone) || !/^\d{6}$/.test(token)) {
        alert("Enter your 10-digit mobile number and the 6-digit SMS code.");
        return;
      }
      try {
        const profile = await finishVerification({ phone, token, expectedRole: config.role });
        alert(`Welcome back, ${profile.full_name || "FarmXT user"}!`);
        global.location.href = config.destination;
      } catch (error) {
        alert(error.message);
      }
    }, true);
  }

  function attachSignUp() {
    const config = signUpConfiguration();
    if (!config) return;
    const form = byId("signupForm");
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      try {
        const { mobile, file, documentType } = validateSignUp(config);
        const fullName = config.fullName();
        await api().requestOtp({ phone: mobile, role: config.role, fullName });
        const token = global.prompt("Enter the 6-digit verification code sent to your mobile number:");
        if (token === null) {
          alert("The account is waiting for verification. You can sign in with the SMS code from the login page.");
          return;
        }
        const profile = await finishVerification({ phone: mobile, token: token.trim(), expectedRole: config.role });
        await api().updateProfile(config.details());
        await uploadDocument(file, documentType);
        mirrorForExistingPages({ ...profile, ...config.details() });
        alert("Account verified and saved. Your proof document is pending review.");
        global.location.href = config.destination;
      } catch (error) {
        alert(error.message);
      }
    }, true);
  }

  global.FarmXTAuth = Object.freeze({
    getSession: readSession,
    clearSession,
    api,
    finishVerification
  });

  if (global.FarmXTApi) {
    attachLogin();
    attachSignUp();
  }
}(window));
