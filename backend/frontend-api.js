/*
 * Thin browser helper for migrating the supplied static pages one at a time.
 * It deliberately never contains Supabase service credentials or persists tokens.
 */
(function attachFarmXtApi(global) {
  "use strict";

  function defaultBaseUrl() {
    // When the backend serves the static pages, keeping API calls same-origin
    // removes CORS and file:// restrictions. A hosted frontend can override
    // this with window.FARMXT_API_BASE_URL before this script loads.
    if (global.location?.protocol === "http:" || global.location?.protocol === "https:") {
      return global.location.origin;
    }
    return "http://localhost:3001";
  }

  function create(baseUrl, getAccessToken) {
    const base = String(baseUrl || defaultBaseUrl()).replace(/\/$/, "");

    async function request(path, options) {
      const headers = new Headers(options?.headers || {});
      const token = typeof getAccessToken === "function" ? getAccessToken() : null;
      if (token) headers.set("Authorization", `Bearer ${token}`);
      let response;
      try {
        response = await fetch(`${base}${path}`, { ...options, headers });
      } catch {
        throw new Error("FarmXT could not reach its server. Start the backend and open http://localhost:3001/final.html instead of opening HTML files directly.");
      }
      const body = response.status === 204 ? null : await response.json().catch(() => null);
      if (!response.ok) {
        throw new Error(body?.error?.message || `Request failed (${response.status})`);
      }
      return body;
    }

    function json(method, path, body) {
      return request(path, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
    }

    return Object.freeze({
      requestOtp: (payload) => json("POST", "/api/auth/request-otp", payload),
      verifyOtp: (payload) => json("POST", "/api/auth/verify-otp", payload),
      getMe: () => request("/api/auth/me"),
      updateProfile: (payload) => json("PUT", "/api/auth/me/profile", payload),
      getListings: (query = "") => request(`/api/listings${query ? `?${query}` : ""}`),
      getMyListings: () => request("/api/listings/mine"),
      createListing: (formData) => request("/api/listings", { method: "POST", body: formData }),
      updateMyListing: (listingId, payload) => json("PATCH", `/api/listings/${encodeURIComponent(listingId)}`, payload),
      createOrder: (payload) => json("POST", "/api/orders", payload),
      getMyOrders: () => request("/api/orders/mine"),
      cancelOrder: (orderId) => request(`/api/orders/${encodeURIComponent(orderId)}/cancel`, { method: "PATCH" }),
      farmerUpdateOrder: (orderId, action) => json("PATCH", `/api/orders/${encodeURIComponent(orderId)}/farmer-status`, { action }),
      getRequirements: () => request("/api/requirements"),
      getMyRequirements: () => request("/api/requirements/mine"),
      createRequirement: (payload) => json("POST", "/api/requirements", payload),
      expressInterest: (requirementId, message) => json("POST", `/api/requirements/${encodeURIComponent(requirementId)}/interests`, { message }),
      getInterests: () => request("/api/requirements/interests"),
      updateInterest: (interestId, status) => json("PATCH", `/api/requirements/interests/${encodeURIComponent(interestId)}`, { status }),
      createReport: (payload) => json("POST", "/api/reports", payload),
      getFavorites: () => request("/api/favorites"),
      addFavorite: (listingId) => request(`/api/favorites/${encodeURIComponent(listingId)}`, { method: "POST" }),
      removeFavorite: (listingId) => request(`/api/favorites/${encodeURIComponent(listingId)}`, { method: "DELETE" }),
      recordPayment: (payload) => json("POST", "/api/payments", payload),
      getCommunityPosts: () => request("/api/community/posts"),
      createCommunityPost: (body) => json("POST", "/api/community/posts", { body }),
      likeCommunityPost: (postId) => request(`/api/community/posts/${encodeURIComponent(postId)}/like`, { method: "POST" }),
      commentOnPost: (postId, body) => json("POST", `/api/community/posts/${encodeURIComponent(postId)}/comments`, { body }),
      getMyTransportation: () => request("/api/transportation/mine"),
      arrangeTransportation: (payload) => json("POST", "/api/transportation", payload),
      updateTransportation: (id, action) => json("PATCH", `/api/transportation/${encodeURIComponent(id)}/status`, { action }),
      getFreeListings: () => request("/api/free/listings"),
      getMyFreeListings: () => request("/api/free/mine"),
      createFreeListing: (formData) => request("/api/free/listings", { method: "POST", body: formData }),
      updateFreeListing: (id, payload) => json("PATCH", `/api/free/listings/${encodeURIComponent(id)}`, payload),
      removeFreeListing: (id) => request(`/api/free/listings/${encodeURIComponent(id)}`, { method: "DELETE" }),
      getFreeRequests: () => request("/api/free/requests"),
      requestFreeListing: (id, quantity) => json("POST", `/api/free/listings/${encodeURIComponent(id)}/requests`, { quantity }),
      updateFreeRequest: (id, action) => json("PATCH", `/api/free/requests/${encodeURIComponent(id)}`, { action }),
      getAdminDashboard: () => request("/api/admin/dashboard"),
      getAdminUsers: (role) => request(`/api/admin/users?role=${encodeURIComponent(role)}`),
      updateAdminUser: (userId, payload) => json("PATCH", `/api/admin/users/${encodeURIComponent(userId)}`, payload),
      getAdminOrders: () => request("/api/admin/orders"),
      getAdminListings: () => request("/api/admin/listings"),
      updateAdminListing: (listingId, payload) => json("PATCH", `/api/admin/listings/${encodeURIComponent(listingId)}`, payload),
      getAdminReports: () => request("/api/admin/reports"),
      updateOrderStatus: (orderId, status) => json("PATCH", `/api/admin/orders/${encodeURIComponent(orderId)}/status`, { status })
    });
  }

  global.FarmXTApi = Object.freeze({ create });
}(window));
