import test from "node:test";
import assert from "node:assert/strict";
import { loadConfig } from "../src/lib/env.js";
import { AppError } from "../src/lib/errors.js";
import {
  normalizeIndianPhone,
  parseAdminListingPatch,
  parseFarmerOrderAction,
  parseListing,
  parseOrder,
  parseOtpRequest,
  parseReport,
  parseRequirement
} from "../src/lib/validation.js";

function expectBadRequest(callback) {
  assert.throws(callback, (error) => error instanceof AppError && error.status === 400);
}

test("normalizes valid Indian phone numbers to E.164", () => {
  assert.equal(normalizeIndianPhone("9876543210"), "+919876543210");
  assert.equal(normalizeIndianPhone("+91 98765 43210"), "+919876543210");
});

test("always permits the locally served FarmXT website origin", () => {
  const config = loadConfig({
    SUPABASE_URL: "https://example.supabase.co",
    SUPABASE_ANON_KEY: "public-key",
    SUPABASE_SERVICE_ROLE_KEY: "server-key",
    PORT: "3001",
    CORS_ORIGIN: "https://farmxt.example"
  });
  assert.ok(config.corsOrigins.includes("http://localhost:3001"));
  assert.ok(config.corsOrigins.includes("http://127.0.0.1:3001"));
  assert.ok(config.corsOrigins.includes("https://farmxt.example"));
});

test("rejects invalid phone numbers and untrusted roles", () => {
  expectBadRequest(() => normalizeIndianPhone("1234567890"));
  expectBadRequest(() => parseOtpRequest({ phone: "9876543210", role: "admin", fullName: "Test User" }));
});

test("permits an existing user to request an OTP without creating an account", () => {
  assert.deepEqual(parseOtpRequest({ phone: "9876543210", role: "farmer" }), {
    phone: "+919876543210",
    role: "farmer",
    fullName: undefined
  });
});

test("allows OTP requests for a server-promoted administrator only without a signup name", () => {
  assert.deepEqual(parseOtpRequest({ phone: "9876543210", role: "admin" }), {
    phone: "+919876543210",
    role: "admin",
    fullName: undefined
  });
  expectBadRequest(() => parseOtpRequest({ phone: "9876543210", role: "admin", fullName: "Test User" }));
});

test("requires inventory and supported produce type for a listing", () => {
  const listing = parseListing({ productName: "Tomato", pricePerKg: "35.50", availableQuantityKg: "120", produceType: "organic" });
  assert.deepEqual(listing, { product_name: "Tomato", price_per_kg: 35.5, available_quantity_kg: 120, produce_type: "organic" });
  expectBadRequest(() => parseListing({ productName: "Tomato", pricePerKg: 10, availableQuantityKg: 0, produceType: "organic" }));
});

test("order validation rejects duplicate listings and unsafe quantities", () => {
  const one = "08c3a6ba-8e74-4b7e-9224-112233445566";
  expectBadRequest(() => parseOrder({
    items: [{ listingId: one, quantityKg: 1 }, { listingId: one, quantityKg: 2 }],
    deliveryAddress: "12 Market Road", paymentMethod: "upi"
  }));
  expectBadRequest(() => parseOrder({
    items: [{ listingId: one, quantityKg: -2 }], deliveryAddress: "12 Market Road", paymentMethod: "upi"
  }));
});

test("requirements cannot be dated in the past", () => {
  const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  expectBadRequest(() => parseRequirement({
    cropNeeded: "Wheat", quantity: "100 Kg", deliveryLocation: "Chennai", deliveryDate: yesterday, details: "Grade A"
  }));
});

test("farmer order actions are limited to accept, reject, and ship", () => {
  assert.equal(parseFarmerOrderAction({ action: "accept" }), "accept");
  expectBadRequest(() => parseFarmerOrderAction({ action: "delivered" }));
});

test("reports require a supported user type, reason, and description", () => {
  const report = parseReport({
    reportedUserType: "Farmer",
    reportedName: "Ravi Kumar",
    reportedMobile: "9876543210",
    reason: "Fraud",
    description: "The listing did not match the produce that was delivered."
  });
  assert.equal(report.reported_user_type, "farmer");
  expectBadRequest(() => parseReport({
    reportedUserType: "admin",
    reportedName: "Ravi Kumar",
    reason: "Fraud",
    description: "Too short"
  }));
});

test("admin listing patches accept zero remaining stock and reject negatives", () => {
  assert.deepEqual(parseAdminListingPatch({ availableQuantityKg: "0", isActive: false }), {
    available_quantity_kg: 0,
    is_active: false
  });
  expectBadRequest(() => parseAdminListingPatch({ availableQuantityKg: -1 }));
});

test("transport steps and free-listing units are limited", async () => {
  const { parseTransportAction, parseFreeListing } = await import("../src/lib/validation.js");
  assert.equal(parseTransportAction({ action: "dispatch" }), "dispatch");
  expectBadRequest(() => parseTransportAction({ action: "cancel" }));
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  assert.equal(parseFreeListing({
    vegetableName: "Spinach", quantity: "2.5", unit: "kg", pickupLocation: "Farm gate", pickupDate: tomorrow, pickupTime: "09:30"
  }).unit, "kg");
  expectBadRequest(() => parseFreeListing({
    vegetableName: "Spinach", quantity: "2", unit: "crate", pickupLocation: "Farm gate", pickupDate: tomorrow, pickupTime: "09:30"
  }));
});

test("payment records reject card secrets and unknown methods", async () => {
  const { parsePayment } = await import("../src/lib/validation.js");
  assert.equal(parsePayment({ paymentMethod: "Cash on Delivery", amount: "120.5" }).paymentMethod, "cash_on_delivery");
  expectBadRequest(() => parsePayment({ paymentMethod: "UPI", amount: 10, cardNumber: "4111111111111111" }));
  expectBadRequest(() => parsePayment({ paymentMethod: "Bitcoin", amount: 10 }));
});

test("requirement interest status is accept or decline only", async () => {
  const { parseInterestStatus } = await import("../src/lib/validation.js");
  assert.equal(parseInterestStatus({ status: "accepted" }), "accepted");
  expectBadRequest(() => parseInterestStatus({ status: "pending" }));
});
