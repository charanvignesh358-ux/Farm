/* FarmXT API feature adapters for the legacy static pages. */
(function attachFarmXtFeatures(global) {
  "use strict";

  const page = global.location.pathname.split("/").pop().toLowerCase();
  const paymentMethods = {
    "cash on delivery": "cash_on_delivery",
    cod: "cash_on_delivery",
    upi: "upi",
    card: "card",
    "bank transfer": "bank_transfer"
  };

  function api() {
    if (!global.FarmXTAuth?.api) throw new Error("FarmXT authentication is not ready. Please sign in again.");
    return global.FarmXTAuth.api();
  }

  function sessionHasRole(role) {
    return global.FarmXTAuth?.getSession?.()?.role === role;
  }

  function needRole(role, loginPage) {
    if (sessionHasRole(role)) return true;
    alert("Please sign in as the required FarmXT account first.");
    global.location.href = loginPage;
    return false;
  }

  function value(id) {
    return String(document.getElementById(id)?.value || "").trim();
  }

  function listingToLegacy(listing) {
    const farmer = listing.profiles || {};
    return {
      id: listing.id,
      listingId: listing.id,
      product: listing.product_name,
      productName: listing.product_name,
      name: listing.product_name,
      price: Number(listing.price_per_kg),
      pricePerKg: Number(listing.price_per_kg),
      quantity: Number(listing.available_quantity_kg),
      availableQuantity: Number(listing.available_quantity_kg),
      produceType: listing.produce_type,
      image: listing.image_url || "",
      imageUrl: listing.image_url || "",
      farmer: { id: listing.farmer_id, name: farmer.full_name || "FarmXT Farmer" },
      farmerId: listing.farmer_id,
      farmerName: farmer.full_name || "FarmXT Farmer",
      location: farmer.village_or_city || ""
    };
  }

  async function loadMarketplace() {
    try {
      const { listings } = await api().getListings();
      // `crops` and `displayProducts` belong to the supplied page.  Reusing
      // that renderer preserves its visual design while the data is now live.
      // The legacy page declares `crops` with top-level `let`, so update that
      // binding directly instead of creating an unrelated window property.
      crops = listings.map(listingToLegacy); // eslint-disable-line no-undef
      if (typeof displayProducts === "function") displayProducts(); // eslint-disable-line no-undef
    } catch (error) {
      const container = document.getElementById("productContainer");
      if (container) container.innerHTML = `<p class="marketplace-empty">Unable to load products: ${escapeHtml(error.message)}</p>`;
    }
  }

  function escapeHtml(text) {
    return String(text || "").replace(/[&<>'"]/g, (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#039;", '"': "&quot;" })[character]);
  }

  function attachListingCreate() {
    const form = document.getElementById("productForm");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!needRole("farmer", "farmer_login.html")) return;
      const file = document.getElementById("image")?.files?.[0];
      const quantity = Number(value("quantityKg"));
      const price = Number(value("price"));
      if (!file || !Number.isFinite(price) || price <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
        alert("Enter a price, available quantity, and product image.");
        return;
      }
      const body = new FormData();
      body.append("productName", value("name"));
      body.append("pricePerKg", String(price));
      body.append("availableQuantityKg", String(quantity));
      body.append("produceType", value("produceType") || "conventional");
      body.append("image", file, file.name);
      try {
        await api().createListing(body);
        alert("Product listing published successfully.");
        form.reset();
      } catch (error) {
        alert(error.message);
      }
    }, true);
  }

  function attachRequirementCreate() {
    const form = document.getElementById("requirementForm");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!needRole("bulk_buyer", "bulk_buyer_login.html")) return;
      const payload = {
        cropNeeded: value("cropNeeded"),
        quantity: value("quantity"),
        deliveryLocation: value("deliveryLocation"),
        deliveryDate: value("deliveryDate"),
        details: value("requirement")
      };
      try {
        const { requirement } = await api().createRequirement(payload);
        // Compatibility mirror only; the source of truth is Supabase.
        localStorage.setItem("farmxtLastRequirement", JSON.stringify(requirement));
        alert("Requirement posted successfully.");
        global.location.href = "bulk_buyer_dashboard.html";
      } catch (error) {
        document.getElementById("formMessage").textContent = error.message;
      }
    }, true);
  }

  async function loadRequirements() {
    if (!needRole("farmer", "farmer_login.html")) return;
    try {
      const { requirements } = await api().getRequirements();
      const container = document.getElementById("requirementsContainer");
      if (!container) return;
      if (!requirements.length) {
        container.innerHTML = '<div class="empty"><h2>🌾 No Requirements Available</h2><p>There are currently no open Bulk Buyer requirements.</p></div>';
        return;
      }
      container.innerHTML = requirements.map((item) => `
        <div class="requirement-card" id="requirement-${item.id}">
          <div class="business">🏪 ${escapeHtml(item.profiles?.full_name || "Bulk Buyer")}</div>
          <div class="detail"><strong>🌾 Crop Needed:</strong> ${escapeHtml(item.crop_needed)}</div>
          <div class="detail"><strong>📦 Quantity Required:</strong> ${escapeHtml(item.quantity_text)}</div>
          <div class="detail"><strong>📍 Delivery Location:</strong> ${escapeHtml(item.delivery_location)}</div>
          <div class="detail"><strong>📅 Required Date:</strong> ${escapeHtml(item.delivery_date)}</div>
          <div class="requirement-details"><strong>📝 Requirement Details:</strong><br>${escapeHtml(item.details)}</div>
          <span class="status">🟢 Open Requirement</span>
        </div>`).join("");
    } catch (error) {
      const container = document.getElementById("requirementsContainer");
      if (container) container.innerHTML = `<div class="empty"><p>${escapeHtml(error.message)}</p></div>`;
    }
  }

  function attachOrderCreate() {
    if (page !== "buy.html") return;
    global.placeOrder = async function placeOrderWithApi() {
      if (!needRole("client", "client_login.html")) return;
      const selected = JSON.parse(localStorage.getItem("selectedProduct") || "null");
      const quantity = Number(value("quantity"));
      const address = value("address");
      const payment = paymentMethods[value("paymentMethod").toLowerCase()] || "cash_on_delivery";
      if (!selected?.id || !Number.isFinite(quantity) || quantity <= 0 || address.length < 5) {
        alert("Select a product and enter a valid quantity and delivery address.");
        return;
      }
      const button = document.getElementById("checkoutButton");
      if (button) { button.disabled = true; button.textContent = "Processing..."; }
      try {
        const { order } = await api().createOrder({
          items: [{ listingId: selected.id, quantityKg: quantity }],
          deliveryAddress: address,
          paymentMethod: payment
        });
        const legacy = {
          id: order.id, orderId: order.id, buyerId: JSON.parse(localStorage.getItem("currentClient") || "{}").id,
          productName: selected.name, farmerName: selected.farmerName || selected.farmer || "FarmXT Farmer",
          price: selected.price, quantity, total: order.totalAmount, address,
          paymentMethod: value("paymentMethod"), image: selected.image || "", date: new Date().toLocaleString(), status: "Pending"
        };
        const orders = JSON.parse(localStorage.getItem("orders") || "[]");
        orders.push(legacy);
        localStorage.setItem("orders", JSON.stringify(orders));
        localStorage.setItem("selectedOrder", JSON.stringify(legacy));
        localStorage.removeItem("selectedProduct");
        alert("Order placed successfully.");
        global.location.href = "confirm_order.html";
      } catch (error) {
        alert(error.message);
      } finally {
        if (button) { button.disabled = false; button.textContent = "Proceed to Checkout"; }
      }
    };
  }

  async function refreshClientOrders() {
    if (!needRole("client", "client_login.html")) return;
    const { orders: result } = await api().getMyOrders();
    const client = JSON.parse(localStorage.getItem("currentClient") || "{}");
    allOrders = result.map((order) => ({ // eslint-disable-line no-undef
      id: order.id, orderId: order.id, buyerId: client.id, status: titleCase(order.status),
      paymentMethod: order.payment_method, address: order.delivery_address, total: Number(order.total_amount),
      date: new Date(order.created_at).toLocaleString(),
      productName: order.order_items?.map((item) => item.product_name).join(", ") || "Order",
      quantity: order.order_items?.map((item) => item.quantity_kg).join(", ") || "", price: "", farmerName: "FarmXT Farmer", image: ""
    }));
    orders = allOrders; // eslint-disable-line no-undef
    if (typeof displayOrders === "function") displayOrders(); // eslint-disable-line no-undef
  }

  function titleCase(value) {
    return String(value || "").replace(/\b\w/g, (character) => character.toUpperCase());
  }

  function attachClientOrders() {
    if (page !== "client_orders.html") return;
    global.cancelOrder = async function cancelOrderWithApi(index) {
      const order = orders?.[index]; // eslint-disable-line no-undef
      if (!order || !confirm("Are you sure you want to cancel this order?")) return;
      try {
        await api().cancelOrder(order.id || order.orderId);
        await refreshClientOrders();
        alert("Order cancelled successfully.");
      } catch (error) { alert(error.message); }
    };
    refreshClientOrders().catch((error) => alert(error.message));
  }

  async function loadAdminDashboard() {
    if (!needRole("admin", "admin_login.html")) return;
    try {
      const { counts } = await api().getAdminDashboard();
      const mappings = { farmerCount: counts.farmers, customerCount: counts.clients, cropCount: counts.listings, orderCount: counts.orders };
      Object.entries(mappings).forEach(([id, count]) => { const element = document.getElementById(id); if (element) element.textContent = String(count); });
    } catch (error) { console.error("Unable to load admin dashboard", error); }
  }

  function farmerOrderStatusLabel(status) {
    if (status === "pending") return "Pending";
    if (status === "confirmed") return "Accepted";
    if (status === "cancelled") return "Rejected";
    return titleCase(status);
  }

  async function refreshFarmerOrders() {
    if (!needRole("farmer", "farmer_login.html")) return;
    const container = document.getElementById("ordersContainer");
    if (!container) return;
    const { orderItems } = await api().getMyOrders();
    if (!orderItems?.length) {
      container.innerHTML = '<div class="empty-orders"><h2>📭 No Orders Received</h2><p>You currently have no orders from customers.</p></div>';
      return;
    }
    container.innerHTML = orderItems.map((item) => {
      const order = item.orders || {};
      const status = farmerOrderStatusLabel(order.status);
      const pending = order.status === "pending";
      const accepted = order.status === "confirmed" || order.status === "processing";
      return `<div class="order-card">
        <h2>📦 Order #${escapeHtml(order.order_number || order.id)}</h2>
        <p><strong>🌾 Product:</strong> ${escapeHtml(item.product_name)}</p>
        <p><strong>📦 Quantity:</strong> ${escapeHtml(item.quantity_kg)} Kg</p>
        <p><strong>📍 Delivery Address:</strong> ${escapeHtml(order.delivery_address || "")}</p>
        <p><strong>💳 Payment Method:</strong> ${escapeHtml(order.payment_method || "")}</p>
        <p><strong>💰 Price:</strong> ₹${escapeHtml(item.price_per_kg)}</p>
        <p><strong>📅 Order Date:</strong> ${escapeHtml(order.created_at ? new Date(order.created_at).toLocaleString() : "")}</p>
        <p><strong>Order Status:</strong> <span class="status">${escapeHtml(status)}</span></p>
        <div class="buttons">
          <button class="accept-btn" ${pending ? "" : "disabled"} data-action="accept" data-order-id="${escapeHtml(order.id)}">✅ Accept</button>
          <button class="reject-btn" ${pending ? "" : "disabled"} data-action="reject" data-order-id="${escapeHtml(order.id)}">❌ Reject</button>
          <button class="ship-btn" ${accepted ? "" : "disabled"} data-action="ship" data-order-id="${escapeHtml(order.id)}">🚚 Mark Shipped</button>
        </div>
      </div>`;
    }).join("");
    container.querySelectorAll("button[data-action]").forEach((button) => {
      button.addEventListener("click", async () => {
        const action = button.getAttribute("data-action");
        const orderId = button.getAttribute("data-order-id");
        if (action === "reject" && !confirm("Are you sure you want to reject this order?")) return;
        try {
          await api().farmerUpdateOrder(orderId, action);
          await refreshFarmerOrders();
        } catch (error) {
          alert(error.message);
        }
      });
    });
  }

  function attachFarmerOrders() {
    if (page !== "farmer_orders.html") return;
    refreshFarmerOrders().catch((error) => alert(error.message));
  }

  function attachReports() {
    if (page !== "report_user.html") return;
    const form = document.getElementById("reportForm");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!global.FarmXTAuth?.getSession?.()) {
        alert("Please sign in before submitting a report.");
        return;
      }
      try {
        await api().createReport({
          reportedUserType: value("reportedUserType"),
          reportedName: value("reportedName"),
          reportedMobile: value("reportedMobile"),
          reason: value("reason"),
          description: value("description")
        });
        alert("Thank you. Your report has been submitted.");
        form.reset();
      } catch (error) {
        alert(error.message);
      }
    }, true);
  }

  async function refreshFavorites() {
    if (!needRole("client", "client_login.html")) return;
    const { favorites: saved } = await api().getFavorites();
    favorites = saved.map((row) => listingToLegacy(row.listing || {})); // eslint-disable-line no-undef
    if (typeof displayFavorites === "function") displayFavorites();
  }

  function attachFavorites() {
    if (page !== "favorites.html") return;
    global.removeFavorite = async function removeFavoriteWithApi(index) {
      const item = favorites?.[index]; // eslint-disable-line no-undef
      if (!item?.id) return;
      try {
        await api().removeFavorite(item.id);
        await refreshFavorites();
      } catch (error) {
        alert(error.message);
      }
    };
    refreshFavorites().catch((error) => alert(error.message));
  }

  function attachMarketplaceFavorites() {
    global.addFavorite = async function addFavoriteWithApi(crop) {
      if (!needRole("client", "client_login.html")) return;
      const listingId = crop?.id || crop?.listingId;
      if (!listingId) {
        alert("This listing cannot be saved yet.");
        return;
      }
      try {
        await api().addFavorite(listingId);
        alert("Product added to Favorites.");
      } catch (error) {
        alert(error.message);
      }
    };
  }

  function adminStatusFromLabel(label) {
    const normalized = String(label || "").trim().toLowerCase().replace(/\s+/g, "_");
    if (normalized === "pending") throw new Error("Pending is assigned at checkout and cannot be set by an administrator");
    return normalized;
  }

  async function refreshAdminOrders() {
    if (!needRole("admin", "admin_login.html")) return;
    const { orders: result } = await api().getAdminOrders();
    const body = document.getElementById("orderTableBody");
    if (!body) return;
    if (!result.length) {
      body.innerHTML = '<tr><td colspan="7">No orders found.</td></tr>';
      return;
    }
    body.innerHTML = result.map((order, index) => {
      const crop = (order.order_items || []).map((item) => item.product_name).join(", ");
      const quantity = (order.order_items || []).map((item) => item.quantity_kg).join(", ");
      const current = titleCase(order.status);
      const options = ["Pending", "Processing", "Shipped", "Delivered", "Cancelled"].map((status) =>
        `<option value="${status}" ${status.toLowerCase() === order.status ? "selected" : ""}>${status}</option>`).join("");
      return `<tr>
        <td>${escapeHtml(order.order_number || order.id)}</td>
        <td>${escapeHtml(order.profiles?.full_name || "Customer")}</td>
        <td>${escapeHtml(crop)}</td>
        <td>${escapeHtml(quantity)}</td>
        <td>₹${escapeHtml(order.total_amount)}</td>
        <td><select id="orderStatus-${index}" data-order-id="${escapeHtml(order.id)}">${options}</select></td>
        <td><button type="button" class="update" data-index="${index}">Update</button></td>
      </tr>`;
    }).join("");
    body.querySelectorAll("button.update").forEach((button) => {
      button.addEventListener("click", async () => {
        const select = document.getElementById(`orderStatus-${button.getAttribute("data-index")}`);
        try {
          await api().updateOrderStatus(select.getAttribute("data-order-id"), adminStatusFromLabel(select.value));
          alert("Order status updated.");
          await refreshAdminOrders();
        } catch (error) {
          alert(error.message);
        }
      });
    });
  }

  async function refreshAdminUsers(role, tableBodyId, mapRow) {
    if (!needRole("admin", "admin_login.html")) return;
    const { users } = await api().getAdminUsers(role);
    const body = document.getElementById(tableBodyId);
    if (!body) return;
    if (!users.length) {
      body.innerHTML = `<tr><td colspan="5">No ${role === "farmer" ? "farmers" : "customers"} found.</td></tr>`;
      return;
    }
    body.innerHTML = users.map((user) => mapRow(user)).join("");
    body.querySelectorAll("button.edit").forEach((button) => {
      button.addEventListener("click", async () => {
        const fullName = prompt("Edit name:", button.getAttribute("data-name") || "");
        if (fullName === null) return;
        const village = prompt("Edit village or city:", button.getAttribute("data-village") || "");
        if (village === null) return;
        try {
          await api().updateAdminUser(button.getAttribute("data-id"), { fullName, villageOrCity: village });
          await refreshAdminUsers(role, tableBodyId, mapRow);
        } catch (error) {
          alert(error.message);
        }
      });
    });
  }

  async function refreshAdminCrops() {
    if (!needRole("admin", "admin_login.html")) return;
    const { listings } = await api().getAdminListings();
    const body = document.getElementById("cropTableBody");
    if (!body) return;
    if (!listings.length) {
      body.innerHTML = '<tr><td colspan="6">No crop listings found.</td></tr>';
      return;
    }
    body.innerHTML = listings.map((listing) => `<tr>
      <td>${escapeHtml(listing.id)}</td>
      <td>${escapeHtml(listing.product_name)}</td>
      <td>${escapeHtml(listing.profiles?.full_name || "")}</td>
      <td>${escapeHtml(listing.price_per_kg)}</td>
      <td>${escapeHtml(listing.available_quantity_kg)}</td>
      <td>
        <button type="button" class="edit" data-id="${escapeHtml(listing.id)}" data-name="${escapeHtml(listing.product_name)}" data-price="${escapeHtml(listing.price_per_kg)}" data-qty="${escapeHtml(listing.available_quantity_kg)}">Edit</button>
        <button type="button" class="delete" data-id="${escapeHtml(listing.id)}">Deactivate</button>
      </td>
    </tr>`).join("");
    body.querySelectorAll("button.edit").forEach((button) => {
      button.addEventListener("click", async () => {
        const productName = prompt("Edit crop name:", button.getAttribute("data-name"));
        if (productName === null) return;
        const pricePerKg = prompt("Edit price per kg:", button.getAttribute("data-price"));
        if (pricePerKg === null) return;
        const availableQuantityKg = prompt("Edit quantity kg:", button.getAttribute("data-qty"));
        if (availableQuantityKg === null) return;
        try {
          await api().updateAdminListing(button.getAttribute("data-id"), {
            productName,
            pricePerKg: Number(pricePerKg),
            availableQuantityKg: Number(availableQuantityKg)
          });
          await refreshAdminCrops();
        } catch (error) {
          alert(error.message);
        }
      });
    });
    body.querySelectorAll("button.delete").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!confirm("Deactivate this listing? It will no longer appear in the marketplace.")) return;
        try {
          await api().updateAdminListing(button.getAttribute("data-id"), { isActive: false });
          await refreshAdminCrops();
        } catch (error) {
          alert(error.message);
        }
      });
    });
  }

  function attachBulkBuyerDashboard() {
    if (page !== "bulk_buyer_dashboard.html") return;
    if (!needRole("bulk_buyer", "bulk_buyer_login.html")) return;
    const requirementsBox = document.getElementById("requirementsContainer");
    const interestsBox = document.getElementById("interestsContainer");
    api().getMyRequirements().then(({ requirements }) => {
      if (!requirementsBox) return;
      if (!requirements.length) {
        requirementsBox.innerHTML = '<div class="empty">You have not posted any requirements yet.</div>';
        return;
      }
      requirementsBox.innerHTML = requirements.map((item) => `<div class="requirement-card">
        <h3>🌾 ${escapeHtml(item.crop_needed)}</h3>
        <p><strong>Quantity:</strong> ${escapeHtml(item.quantity_text)}</p>
        <p><strong>Delivery Location:</strong> ${escapeHtml(item.delivery_location)}</p>
        <p><strong>Required Date:</strong> ${escapeHtml(item.delivery_date)}</p>
        <p><strong>Details:</strong> ${escapeHtml(item.details)}</p>
        <span class="status">${escapeHtml(titleCase(item.status))}</span>
      </div>`).join("");
    }).catch((error) => { if (requirementsBox) requirementsBox.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`; });

    api().getInterests().then(({ interests }) => {
      if (!interestsBox) return;
      if (!interests.length) {
        interestsBox.innerHTML = '<div class="empty">No farmers have responded to your requirements yet.</div>';
        return;
      }
      interestsBox.innerHTML = interests.map((item) => {
        const status = item.status === "accepted" ? "Accepted" : item.status === "declined" ? "Not Interested" : "Pending";
        const action = item.status === "pending"
          ? `<button class="select-farmer-btn" data-interest="${escapeHtml(item.id)}">🤝 Select This Farmer</button>`
          : `<button class="select-farmer-btn" disabled>${status === "Accepted" ? "✓ Farmer Selected" : "❌ Farmer Not Interested"}</button>`;
        const requirement = item.bulk_requirements || {};
        return `<div class="requirement-card">
          <h3>👨‍🌾 ${escapeHtml(item.profiles?.full_name || "Farmer")}</h3>
          <p><strong>Crop:</strong> ${escapeHtml(requirement.crop_needed || "")}</p>
          <p><strong>Available Quantity:</strong> ${escapeHtml(requirement.quantity_text || "")}</p>
          <p><strong>Message:</strong> ${escapeHtml(item.message)}</p>
          <span class="status">${escapeHtml(status)}</span>
          ${action}
        </div>`;
      }).join("");
      interestsBox.querySelectorAll("button[data-interest]").forEach((button) => {
        button.addEventListener("click", async () => {
          try {
            await api().updateInterest(button.getAttribute("data-interest"), "accepted");
            alert("Farmer selected.");
            global.location.reload();
          } catch (error) {
            alert(error.message);
          }
        });
      });
    }).catch((error) => { if (interestsBox) interestsBox.innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`; });
  }

  function attachRequirementInterest() {
    if (page !== "farmer_bulk_requirements.html") return;
    global.showInterest = async function showInterestWithApi(requirementId) {
      if (!needRole("farmer", "farmer_login.html")) return;
      try {
        await api().expressInterest(requirementId, "I am interested in supplying this requirement.");
        alert("Your interest was sent to the bulk buyer.");
      } catch (error) {
        alert(error.message);
      }
    };
  }

  function attachOrderTracking() {
    if (page !== "track_order.html") return;
    const summary = document.getElementById("orderSummary");
    const timeline = document.getElementById("trackingTimeline");
    const details = document.getElementById("orderDetails");
    api().getMyOrders().then(({ orders }) => {
      const selectedId = localStorage.getItem("selectedOrderId");
      const order = orders.find((item) => item.id === selectedId) || orders[0];
      if (!order) {
        if (summary) summary.textContent = "No order was found. Place an order first.";
        return;
      }
      const status = String(order.status || "pending");
      const step = status === "cancelled" ? -1 : status === "delivered" ? 3 : status === "shipped" ? 2 : status === "pending" ? 0 : 1;
      if (summary) summary.textContent = `Order ID: ${order.order_number || order.id}`;
      if (details) {
        const products = (order.order_items || []).map((item) => `${item.product_name} (${item.quantity_kg} kg)`).join(", ");
        details.innerHTML = `<p><strong>Products:</strong> ${escapeHtml(products || "Order")}</p><p><strong>Status:</strong> ${escapeHtml(titleCase(status))}</p><p><strong>Address:</strong> ${escapeHtml(order.delivery_address || "")}</p><p><strong>Total:</strong> ₹${escapeHtml(order.total_amount)}</p>`;
      }
      if (timeline) {
        if (step === -1) {
          timeline.innerHTML = `<p class="tracking-cancelled">This order is ${escapeHtml(status)}.</p>`;
        } else {
          const labels = ["Order Placed", "Accepted", "Shipped", "Delivered"];
          timeline.innerHTML = labels.map((label, index) => `<div class="step${index <= step ? " active" : ""}"><div class="circle">${index < step ? "✓" : index + 1}</div><p>${label}</p></div>${index < labels.length - 1 ? `<div class="line${index < step ? " active" : ""}"></div>` : ""}`).join("");
        }
      }
    }).catch((error) => { if (summary) summary.textContent = error.message; });
  }

  function fillInput(id, value) {
    const element = document.getElementById(id);
    if (element && value) element.value = value;
  }

  function attachProfileSave(role, loginPage) {
    const form = document.querySelector("form");
    if (!form || !sessionHasRole(role)) return;
    api().getMe().then(({ profile }) => {
      fillInput("fullName", profile.full_name);
      fillInput("villageOrCity", profile.village_or_city);
      fillInput("businessName", profile.full_name);
    }).catch(() => {});
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!needRole(role, loginPage)) return;
      const payload = role === "bulk_buyer"
        ? { businessName: value("businessName"), ownerName: value("ownerName"), location: value("address") || value("location") }
        : { fullName: value("fullName"), villageOrCity: value("villageOrCity") || value("city") };
      try {
        await api().updateProfile(payload);
        alert("Profile saved successfully.");
      } catch (error) {
        alert(error.message);
      }
    }, true);
  }

  if (page === "market_place.html") {
    loadMarketplace();
    attachMarketplaceFavorites();
  }
  if (page === "farmer_upload.html") attachListingCreate();
  if (page === "post_requirement.html") attachRequirementCreate();
  if (page === "farmer_bulk_requirements.html") loadRequirements();
  if (page === "buy.html") attachOrderCreate();
  if (page === "client_orders.html") attachClientOrders();
  if (page === "admin_dashboard.html") loadAdminDashboard();
  if (page === "farmer_orders.html") attachFarmerOrders();
  if (page === "report_user.html") attachReports();
  if (page === "favorites.html") attachFavorites();
  if (page === "manage_orders.html") refreshAdminOrders().catch((error) => alert(error.message));
  if (page === "manage_crops.html") refreshAdminCrops().catch((error) => alert(error.message));
  if (page === "manage_farmers.html") {
    refreshAdminUsers("farmer", "farmerBody", (user) => `<tr>
      <td>${escapeHtml(user.id)}</td>
      <td>${escapeHtml(user.full_name || "")}</td>
      <td>${escapeHtml(user.village_or_city || "")}</td>
      <td>${escapeHtml((user.listings || []).map((item) => item.product_name).join(", "))}</td>
      <td><button type="button" class="edit" data-id="${escapeHtml(user.id)}" data-name="${escapeHtml(user.full_name || "")}" data-village="${escapeHtml(user.village_or_city || "")}">Edit</button></td>
    </tr>`).catch((error) => alert(error.message));
  }
  if (page === "manage_customers.html") {
    refreshAdminUsers("client", "customerTableBody", (user) => `<tr>
      <td>${escapeHtml(user.id)}</td>
      <td>${escapeHtml(user.full_name || "")}</td>
      <td>${escapeHtml(user.village_or_city || "")}</td>
      <td><button type="button" class="edit" data-id="${escapeHtml(user.id)}" data-name="${escapeHtml(user.full_name || "")}" data-village="${escapeHtml(user.village_or_city || "")}">Edit</button></td>
    </tr>`).catch((error) => alert(error.message));
  }
  function attachPayment() {
    if (page !== "payment.html") return;
    const form = document.getElementById("paymentForm");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!needRole("client", "client_login.html")) return;
      const status = document.getElementById("paymentStatus");
      const button = document.getElementById("payButton");
      const method = value("paymentMethod");
      if (method !== "Cash on Delivery" && !confirm("This records a test payment only. FarmXT will not charge a card or bank account.")) return;
      try {
        if (button) button.disabled = true;
        const selectedId = localStorage.getItem("selectedOrderId") || undefined;
        const { payment } = await api().recordPayment({
          paymentMethod: method,
          amount: Number(value("amount")),
          ...(selectedId ? { orderId: selectedId } : {})
        });
        sessionStorage.setItem("farmxtLastPayment", JSON.stringify(payment));
        if (status) status.textContent = "Payment record saved. Opening confirmation...";
        global.location.href = "post_sucess.html";
      } catch (error) {
        if (status) status.textContent = error.message;
        if (button) button.disabled = false;
      }
    }, true);
  }

  async function refreshCommunity() {
    const container = document.querySelector(".page-community_feed .container");
    if (!container) return;
    if (!global.FarmXTAuth?.getSession?.()) {
      alert("Please sign in to use the community feed.");
      return;
    }
    const { posts } = await api().getCommunityPosts();
    const feed = document.createElement("div");
    feed.id = "communityFeed";
    const composer = document.createElement("form");
    composer.id = "communityComposer";
    composer.innerHTML = '<textarea id="communityBody" maxlength="1000" placeholder="Share an update with FarmXT" required></textarea><button type="submit">Post update</button>';
    composer.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await api().createCommunityPost(value("communityBody"));
        await refreshCommunity();
      } catch (error) {
        alert(error.message);
      }
    });
    feed.append(composer);
    posts.forEach((post) => {
      const card = document.createElement("div");
      card.className = "feed-card";
      const comments = (post.comments || []).map((comment) => `<p><strong>${escapeHtml(comment.authorName)}:</strong> ${escapeHtml(comment.body)}</p>`).join("");
      card.innerHTML = `<p><strong>${escapeHtml(post.authorName)}:</strong><br>${escapeHtml(post.body)}</p>
        <span class="date">Posted: ${escapeHtml(new Date(post.createdAt).toLocaleString())}</span><br>
        <button type="button" data-like="${escapeHtml(post.id)}">${post.likedByMe ? "❤️ Liked" : "❤️ Like"} (${post.likeCount})</button>
        <div class="comment-box">${comments}<input type="text" maxlength="300" data-comment-for="${escapeHtml(post.id)}" placeholder="Write a comment"><button type="button" data-comment="${escapeHtml(post.id)}">💬 Comment</button></div>`;
      feed.append(card);
    });
    container.querySelectorAll(".feed-card, #communityFeed, #communityComposer").forEach((node) => node.remove());
    const back = container.querySelector(".back-btn");
    container.insertBefore(feed, back);
    feed.querySelectorAll("button[data-like]").forEach((button) => {
      button.addEventListener("click", async () => {
        try { await api().likeCommunityPost(button.getAttribute("data-like")); await refreshCommunity(); }
        catch (error) { alert(error.message); }
      });
    });
    feed.querySelectorAll("button[data-comment]").forEach((button) => {
      button.addEventListener("click", async () => {
        const postId = button.getAttribute("data-comment");
        const input = feed.querySelector(`[data-comment-for="${postId}"]`);
        try { await api().commentOnPost(postId, input.value); await refreshCommunity(); }
        catch (error) { alert(error.message); }
      });
    });
  }

  function attachBuyerTransport() {
    if (page !== "bulk_buyer_interests.html") return;
    const form = document.getElementById("transportForm");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!needRole("bulk_buyer", "bulk_buyer_login.html")) return;
      try {
        await api().arrangeTransportation({
          interestId: global.currentInterestId,
          transportType: value("transportType"),
          pickupLocation: value("pickupLocation"),
          deliveryLocation: value("deliveryLocation"),
          pickupDate: value("pickupDate"),
          pickupTime: value("pickupTime"),
          transportCost: Number(value("transportCost")),
          vehicleNumber: value("vehicleNumber"),
          driverName: value("driverName"),
          driverPhone: value("driverPhone")
        });
        alert("Transportation arranged. The farmer can confirm it from their transportation page.");
        document.getElementById("transportModal")?.classList.remove("active");
      } catch (error) {
        alert(error.message);
      }
    }, true);
  }

  async function refreshTransportation() {
    const container = document.getElementById("transportContainer");
    if (!container || page !== "farmer_transportation.html") return;
    if (!needRole("farmer", "farmer_login.html")) return;
    const { transportation } = await api().getMyTransportation();
    if (!transportation.length) {
      container.innerHTML = '<div class="empty"><h2>⏳ No Transportation Arranged</h2><p>You currently do not have any transportation arrangements.</p></div>';
      return;
    }
    container.innerHTML = transportation.map((item) => {
      const confirmed = item.status === "confirmed";
      const delivery = item.delivery_status;
      const button = !confirmed
        ? `<button type="button" data-transport="confirm" data-id="${escapeHtml(item.id)}">Confirm</button>`
        : delivery === "pending"
          ? `<button type="button" data-transport="dispatch" data-id="${escapeHtml(item.id)}">Mark Vehicle Dispatched</button>`
          : delivery === "dispatched"
            ? `<button type="button" data-transport="transit" data-id="${escapeHtml(item.id)}">Mark In Transit</button>`
            : delivery === "in_transit"
              ? `<button type="button" data-transport="deliver" data-id="${escapeHtml(item.id)}">Mark Delivered</button>`
              : "<p>Delivered</p>";
      return `<div class="transport-card"><h2>🚚 ${escapeHtml(item.crop)}</h2>
        <div class="detail"><strong>Quantity:</strong> ${escapeHtml(item.quantity_text)}</div>
        <div class="detail"><strong>Transport Type:</strong> ${escapeHtml(item.transport_type)}</div>
        <div class="detail"><strong>Pickup:</strong> ${escapeHtml(item.pickup_location)}</div>
        <div class="detail"><strong>Delivery:</strong> ${escapeHtml(item.delivery_location)}</div>
        <div class="detail"><strong>Pickup Date:</strong> ${escapeHtml(item.pickup_date)} ${escapeHtml(item.pickup_time)}</div>
        <div class="detail"><strong>Cost:</strong> ₹${escapeHtml(item.transport_cost)}</div>
        <div class="detail"><strong>Vehicle:</strong> ${escapeHtml(item.vehicle_number)}</div>
        <div class="detail"><strong>Driver:</strong> ${escapeHtml(item.driver_name)} ${escapeHtml(item.driver_phone || "")}</div>
        <div class="detail"><strong>Status:</strong> ${escapeHtml(titleCase(item.status))} / ${escapeHtml(titleCase(delivery))}</div>
        ${button}</div>`;
    }).join("");
    container.querySelectorAll("button[data-transport]").forEach((button) => {
      button.addEventListener("click", async () => {
        if (!confirm("Update this transportation step?")) return;
        try {
          await api().updateTransportation(button.getAttribute("data-id"), button.getAttribute("data-transport"));
          await refreshTransportation();
        } catch (error) {
          alert(error.message);
        }
      });
    });
  }

  function freeCard(listing) {
    return `<article class="free-card"><div class="free-card-body">
      <span class="free-status">${escapeHtml(listing.status)}</span>
      <h3>${escapeHtml(listing.vegetable_name)}</h3>
      <p class="free-detail">Available quantity: <strong>${escapeHtml(listing.quantity)} ${escapeHtml(listing.unit)}</strong></p>
      <p class="free-detail">Pickup: ${escapeHtml(listing.pickup_location)}</p>
      <p class="free-detail">Pickup date: ${escapeHtml(listing.pickup_date)} ${escapeHtml(listing.pickup_time)}</p>
      <p class="free-detail">Shared by: ${escapeHtml(listing.profiles?.full_name || "FarmXT Farmer")}</p>
      ${listing.image_url ? `<img class="free-card-image" src="${escapeHtml(listing.image_url)}" alt="">` : ""}
      <div class="free-quantity-row"><input type="number" min="0.01" step="any" data-quantity-for="${escapeHtml(listing.id)}" value="1"></div>
      <button type="button" data-free-request="${escapeHtml(listing.id)}">Request Vegetables</button>
    </div></article>`;
  }

  async function refreshFreeVegetables() {
    if (!["free_vegetables.html", "farmer_dashboard.html"].includes(page)) return;
    const session = global.FarmXTAuth?.getSession?.();
    if (!session) return;
    if (session.role === "farmer") {
      const [{ listings }, { requests }] = await Promise.all([api().getMyFreeListings(), api().getFreeRequests()]);
      const mine = document.getElementById("farmerFreeVegetableListings");
      const incoming = document.getElementById("farmerFreeVegetableRequests");
      if (mine) {
        mine.innerHTML = listings.length ? listings.map((item) => `<article class="card" style="margin:12px 0;padding:16px;"><h3>${escapeHtml(item.vegetable_name)}</h3><p>Remaining: ${escapeHtml(item.quantity)} ${escapeHtml(item.unit)}</p><p>Pickup: ${escapeHtml(item.pickup_location)} on ${escapeHtml(item.pickup_date)} ${escapeHtml(item.pickup_time)}</p><p>Status: ${escapeHtml(item.status)}</p><button type="button" data-free-remove="${escapeHtml(item.id)}">Remove</button></article>`).join("") : "<p>You have not posted any free vegetables yet.</p>";
        mine.querySelectorAll("button[data-free-remove]").forEach((button) => button.addEventListener("click", async () => {
          if (!confirm("Remove this free vegetable listing?")) return;
          try { await api().removeFreeListing(button.getAttribute("data-free-remove")); await refreshFreeVegetables(); }
          catch (error) { alert(error.message); }
        }));
      }
      if (incoming) {
        incoming.innerHTML = requests.length ? requests.map((request) => `<article class="card" style="margin:12px 0;padding:16px;"><h3>${escapeHtml(request.free_listings?.vegetable_name || "Listing")}</h3><p>Requested by: ${escapeHtml(request.profiles?.full_name || request.requester_role)} — ${escapeHtml(request.quantity)} ${escapeHtml(request.free_listings?.unit || "")}</p><p>Status: ${escapeHtml(request.status)}</p>${request.status === "pending" ? `<button type="button" data-free-action="accept" data-id="${escapeHtml(request.id)}">Accept</button> <button type="button" data-free-action="reject" data-id="${escapeHtml(request.id)}">Reject</button>` : ""}${request.status === "accepted" ? `<button type="button" data-free-action="collect" data-id="${escapeHtml(request.id)}">Mark Collected</button>` : ""}</article>`).join("") : "<p>No requests yet.</p>";
        incoming.querySelectorAll("button[data-free-action]").forEach((button) => button.addEventListener("click", async () => {
          try { await api().updateFreeRequest(button.getAttribute("data-id"), button.getAttribute("data-free-action")); await refreshFreeVegetables(); }
          catch (error) { alert(error.message); }
        }));
      }
      return;
    }
    const available = document.getElementById("availableFreeVegetables");
    const mine = document.getElementById("myFreeVegetableRequests");
    if (available) {
      const { listings } = await api().getFreeListings();
      available.innerHTML = listings.length ? listings.map(freeCard).join("") : '<div class="free-empty">No free vegetables are available right now.</div>';
      available.querySelectorAll("button[data-free-request]").forEach((button) => button.addEventListener("click", async () => {
        const id = button.getAttribute("data-free-request");
        const quantity = Number(document.querySelector(`[data-quantity-for="${id}"]`)?.value);
        try { await api().requestFreeListing(id, quantity); alert("Your request has been submitted."); await refreshFreeVegetables(); }
        catch (error) { alert(error.message); }
      }));
    }
    if (mine) {
      const { requests } = await api().getFreeRequests();
      mine.innerHTML = requests.length ? requests.map((request) => `<article class="free-card"><div class="free-card-body"><h3>${escapeHtml(request.free_listings?.vegetable_name || "Free vegetables")}</h3><p>Requested: ${escapeHtml(request.quantity)} ${escapeHtml(request.free_listings?.unit || "")}</p><p>Status: ${escapeHtml(request.status)}</p>${["pending", "accepted"].includes(request.status) ? `<button type="button" data-free-cancel="${escapeHtml(request.id)}">Cancel Request</button>` : ""}</div></article>`).join("") : '<div class="free-empty">You have not requested any free vegetables yet.</div>';
      mine.querySelectorAll("button[data-free-cancel]").forEach((button) => button.addEventListener("click", async () => {
        if (!confirm("Cancel this request?")) return;
        try { await api().updateFreeRequest(button.getAttribute("data-free-cancel"), "cancel"); await refreshFreeVegetables(); }
        catch (error) { alert(error.message); }
      }));
    }
  }

  function attachFreeListingForm() {
    const form = document.getElementById("freeVegetableForm");
    if (!form) return;
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!needRole("farmer", "farmer_login.html")) return;
      const payload = {
        vegetableName: value("freeVegetableName"),
        quantity: Number(value("freeVegetableQuantity")),
        unit: value("freeVegetableUnit"),
        pickupLocation: value("freeVegetablePickup"),
        pickupDate: value("freeVegetableDate"),
        pickupTime: value("freeVegetableTime")
      };
      try {
        const editingId = form.dataset.editingId;
        if (editingId) await api().updateFreeListing(editingId, payload);
        else {
          const file = document.getElementById("freeVegetableImage")?.files?.[0];
          if (!file) throw new Error("Please select a vegetable image.");
          const body = new FormData();
          Object.entries(payload).forEach(([key, item]) => body.append(key, String(item)));
          body.append("image", file, file.name);
          await api().createFreeListing(body);
        }
        form.reset();
        delete form.dataset.editingId;
        alert(editingId ? "Listing updated." : "Free vegetables posted.");
        await refreshFreeVegetables();
      } catch (error) {
        alert(error.message);
      }
    }, true);
  }

  attachBulkBuyerDashboard();
  attachRequirementInterest();
  attachOrderTracking();
  attachPayment();
  attachBuyerTransport();
  attachFreeListingForm();
  if (page === "farmer_transportation.html") refreshTransportation().catch((error) => alert(error.message));
  if (page === "free_vegetables.html" || page === "farmer_dashboard.html") refreshFreeVegetables().catch((error) => alert(error.message));
  if (page === "community_feed.html") refreshCommunity().catch((error) => alert(error.message));
  if (page === "edit_buyer_profile.html") {
    global.saveProfile = async function saveBuyerProfile() {
      if (!needRole("bulk_buyer", "bulk_buyer_login.html")) return;
      try {
        await api().updateProfile({
          businessName: value("businessName"),
          ownerName: value("ownerName"),
          location: value("address")
        });
        alert("Profile updated successfully.");
      } catch (error) {
        alert(error.message);
      }
    };
  } else if (page === "client_profile.html") attachProfileSave("client", "client_login.html");
  else if (page === "farmer_profile.html") attachProfileSave("farmer", "farmer_login.html");
}(window));
