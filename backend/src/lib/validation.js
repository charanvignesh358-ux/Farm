import { badRequest } from "./errors.js";

export const USER_ROLES = new Set(["farmer", "client", "bulk_buyer"]);
export const ALL_ROLES = new Set([...USER_ROLES, "admin"]);
export const PRODUCE_TYPES = new Set(["organic", "natural_farming", "conventional"]);
export const PAYMENT_METHODS = new Set(["cash_on_delivery", "upi", "card", "bank_transfer"]);
export const ORDER_STATUSES = new Set(["confirmed", "processing", "shipped", "delivered", "cancelled"]);
export const FARMER_ORDER_ACTIONS = new Set(["accept", "reject", "ship"]);
export const REPORT_USER_TYPES = new Set(["farmer", "customer"]);
export const REPORT_REASONS = new Set([
  "Fake Product",
  "Fraud",
  "Abusive Behaviour",
  "Spam",
  "Payment Issue",
  "Other"
]);
export const IMAGE_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
export const DOCUMENT_MIME_TYPES = new Set(["image/jpeg", "image/png", "application/pdf"]);

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function text(value, field, { min = 1, max = 255, optional = false, pattern } = {}) {
  if (value === undefined || value === null) {
    if (optional) return undefined;
    throw badRequest(`${field} is required`);
  }
  if (typeof value !== "string") throw badRequest(`${field} must be text`);
  const normalized = value.trim().replace(/\s+/g, " ");
  if (!normalized && !optional) throw badRequest(`${field} is required`);
  if (normalized.length < min || normalized.length > max) {
    throw badRequest(`${field} must contain ${min} to ${max} characters`);
  }
  if (pattern && !pattern.test(normalized)) throw badRequest(`${field} has an invalid format`);
  return normalized;
}

export function optionalText(value, field, options = {}) {
  return text(value, field, { ...options, optional: true });
}

export function normalizeIndianPhone(value) {
  if (typeof value !== "string") throw badRequest("phone is required");
  const normalized = value.replace(/[\s()-]/g, "");
  if (/^[6-9][0-9]{9}$/.test(normalized)) return `+91${normalized}`;
  if (/^\+91[6-9][0-9]{9}$/.test(normalized)) return normalized;
  throw badRequest("phone must be a valid 10-digit Indian mobile number");
}

export function oneOf(value, field, allowed) {
  if (typeof value !== "string" || !allowed.has(value)) {
    throw badRequest(`${field} has an unsupported value`);
  }
  return value;
}

export function uuid(value, field) {
  if (typeof value !== "string" || !UUID_PATTERN.test(value)) {
    throw badRequest(`${field} must be a UUID`);
  }
  return value;
}

export function positiveNumber(value, field, { max = 1000000, decimals = 2 } = {}) {
  const numeric = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0 || numeric > max) {
    throw badRequest(`${field} must be greater than 0 and no more than ${max}`);
  }
  const factor = 10 ** decimals;
  return Math.round(numeric * factor) / factor;
}

export function parseOtpRequest(body) {
  const requestedName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  // `admin` is accepted only for an existing, server-promoted account.  It
  // remains impossible to self-register an administrator through this API.
  const role = oneOf(body?.role, "role", requestedName ? USER_ROLES : ALL_ROLES);
  return {
    phone: normalizeIndianPhone(body?.phone),
    role,
    // A name is required for sign-up, but an existing user only needs a phone
    // number and their known FarmXT role to request a fresh SMS code.
    fullName: optionalText(body?.fullName, "fullName", { min: 2, max: 100, pattern: /^[\p{L} .'-]+$/u })
  };
}

export function parseOtpVerification(body) {
  const token = text(body?.token, "token", { min: 6, max: 8, pattern: /^[0-9]+$/ });
  const role = typeof body?.role === "string" ? oneOf(body.role, "role", USER_ROLES) : undefined;
  return { phone: normalizeIndianPhone(body?.phone), token, role };
}

export function parseProfileUpdate(body, role) {
  const common = {
    full_name: optionalText(body?.fullName, "fullName", { min: 2, max: 100, pattern: /^[\p{L} .'-]+$/u }),
    village_or_city: optionalText(body?.villageOrCity, "villageOrCity", { min: 2, max: 100 })
  };
  Object.keys(common).forEach((key) => common[key] === undefined && delete common[key]);

  if (role === "farmer") {
    return { common, detail: { government_proof_type: optionalText(body?.governmentProofType, "governmentProofType", { min: 2, max: 100 }) } };
  }
  if (role === "client") {
    const rationCardType = body?.rationCardType === undefined ? undefined : oneOf(body.rationCardType, "rationCardType", new Set(["green", "white"]));
    return { common, detail: { ration_card_type: rationCardType } };
  }
  if (role === "bulk_buyer") {
    return {
      common,
      detail: {
        business_name: optionalText(body?.businessName, "businessName", { min: 2, max: 150 }),
        owner_name: optionalText(body?.ownerName, "ownerName", { min: 2, max: 100 }),
        location: optionalText(body?.location, "location", { min: 2, max: 150 }),
        business_proof_type: optionalText(body?.businessProofType, "businessProofType", { min: 2, max: 100 }),
        description: optionalText(body?.description, "description", { min: 1, max: 2000 })
      }
    };
  }
  throw badRequest("Unsupported user role");
}

export function removeUndefined(object) {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));
}

export function parseListing(body) {
  return {
    product_name: text(body?.productName, "productName", { min: 2, max: 100 }),
    price_per_kg: positiveNumber(body?.pricePerKg, "pricePerKg"),
    available_quantity_kg: positiveNumber(body?.availableQuantityKg, "availableQuantityKg", { max: 100000 }),
    produce_type: oneOf(body?.produceType, "produceType", PRODUCE_TYPES)
  };
}

export function parseOrder(body) {
  if (!Array.isArray(body?.items) || body.items.length < 1 || body.items.length > 25) {
    throw badRequest("items must contain between 1 and 25 entries");
  }
  const listingIds = new Set();
  const items = body.items.map((item, index) => {
    const listingId = uuid(item?.listingId, `items[${index}].listingId`);
    if (listingIds.has(listingId)) throw badRequest("An order cannot contain the same listing twice");
    listingIds.add(listingId);
    return { listingId, quantityKg: positiveNumber(item?.quantityKg, `items[${index}].quantityKg`, { max: 100000 }) };
  });
  return {
    items,
    deliveryAddress: text(body.deliveryAddress, "deliveryAddress", { min: 5, max: 500 }),
    paymentMethod: oneOf(body.paymentMethod, "paymentMethod", PAYMENT_METHODS)
  };
}

export function parseRequirement(body) {
  const deliveryDate = text(body?.deliveryDate, "deliveryDate", { min: 10, max: 10, pattern: /^\d{4}-\d{2}-\d{2}$/ });
  const parsedDate = new Date(`${deliveryDate}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== deliveryDate) {
    throw badRequest("deliveryDate must be a real date");
  }
  const today = new Date().toISOString().slice(0, 10);
  if (deliveryDate < today) throw badRequest("deliveryDate cannot be in the past");
  return {
    crop_needed: text(body?.cropNeeded, "cropNeeded", { min: 1, max: 100 }),
    quantity_text: text(body?.quantity, "quantity", { min: 1, max: 50 }),
    delivery_location: text(body?.deliveryLocation, "deliveryLocation", { min: 1, max: 150 }),
    delivery_date: deliveryDate,
    details: text(body?.details, "details", { min: 1, max: 2000 })
  };
}

export const INTEREST_STATUSES = new Set(["accepted", "declined"]);

export function parseInterest(body) {
  return {
    message: text(body?.message || "I am interested in supplying this requirement.", "message", { min: 1, max: 500 })
  };
}

export function parseInterestStatus(body) {
  return oneOf(body?.status, "status", INTEREST_STATUSES);
}

const PAYMENT_LABELS = {
  upi: "upi",
  card: "card",
  "debit card": "card",
  "credit card": "card",
  "net banking": "bank_transfer",
  "bank transfer": "bank_transfer",
  "cash on delivery": "cash_on_delivery",
  cod: "cash_on_delivery"
};
const SECRET_PAYMENT_FIELDS = ["cardNumber", "cvv", "cvc", "pin", "otp", "accountNumber", "expiry"];

export const FREE_UNITS = new Set(["kg", "g", "bunch", "pieces"]);
export const TRANSPORT_ACTIONS = new Set(["confirm", "dispatch", "transit", "deliver"]);
export const FREE_REQUEST_ACTIONS = new Set(["accept", "reject", "collect"]);

export function parseTransport(body) {
  const pickupDate = text(body?.pickupDate, "pickupDate", { min: 10, max: 10, pattern: /^\d{4}-\d{2}-\d{2}$/ });
  const parsedDate = new Date(`${pickupDate}T00:00:00.000Z`);
  if (Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== pickupDate) {
    throw badRequest("pickupDate must be a real date");
  }
  if (pickupDate < new Date().toISOString().slice(0, 10)) throw badRequest("pickupDate cannot be in the past");
  const cost = typeof body?.transportCost === "number" ? body.transportCost : Number(body?.transportCost);
  if (!Number.isFinite(cost) || cost < 0 || cost > 1000000) throw badRequest("transportCost must be between 0 and 1000000");
  return {
    interestId: uuid(body?.interestId, "interestId"),
    transport_type: text(body?.transportType, "transportType", { min: 2, max: 40 }),
    pickup_location: text(body?.pickupLocation, "pickupLocation", { min: 2, max: 150 }),
    delivery_location: text(body?.deliveryLocation, "deliveryLocation", { min: 2, max: 150 }),
    pickup_date: pickupDate,
    pickup_time: text(body?.pickupTime, "pickupTime", { min: 4, max: 8, pattern: /^\d{2}:\d{2}$/ }),
    transport_cost: Math.round(cost * 100) / 100,
    vehicle_number: text(body?.vehicleNumber, "vehicleNumber", { min: 4, max: 20 }),
    driver_name: text(body?.driverName, "driverName", { min: 2, max: 80, pattern: /^[\p{L} .'-]+$/u }),
    driver_phone: optionalText(body?.driverPhone, "driverPhone", { min: 10, max: 15, pattern: /^[0-9+\s-]+$/ })
  };
}

export function parseTransportAction(body) {
  return oneOf(body?.action, "action", TRANSPORT_ACTIONS);
}

export function parseFreeListing(body) {
  const pickupDate = text(body?.pickupDate, "pickupDate", { min: 10, max: 10, pattern: /^\d{4}-\d{2}-\d{2}$/ });
  if (pickupDate < new Date().toISOString().slice(0, 10)) throw badRequest("pickupDate cannot be in the past");
  return {
    vegetable_name: text(body?.vegetableName, "vegetableName", { min: 2, max: 80 }),
    quantity: positiveNumber(body?.quantity, "quantity", { max: 100000, decimals: 3 }),
    unit: oneOf(body?.unit, "unit", FREE_UNITS),
    pickup_location: text(body?.pickupLocation, "pickupLocation", { min: 2, max: 150 }),
    pickup_date: pickupDate,
    pickup_time: text(body?.pickupTime, "pickupTime", { min: 4, max: 8, pattern: /^\d{2}:\d{2}$/ })
  };
}

export function parseFreeRequest(body) {
  return { quantity: positiveNumber(body?.quantity, "quantity", { max: 100000, decimals: 3 }) };
}

export function parseFreeRequestAction(body) {
  return oneOf(body?.action, "action", FREE_REQUEST_ACTIONS);
}

export function parsePayment(body) {
  if (SECRET_PAYMENT_FIELDS.some((field) => body?.[field] !== undefined)) {
    throw badRequest("Do not send card or bank secrets to FarmXT");
  }
  const label = typeof body?.paymentMethod === "string" ? body.paymentMethod.trim().toLowerCase() : "";
  const paymentMethod = PAYMENT_LABELS[label];
  if (!paymentMethod) throw badRequest("paymentMethod has an unsupported value");
  return {
    amount: positiveNumber(body?.amount, "amount"),
    paymentMethod,
    orderId: body?.orderId ? uuid(body.orderId, "orderId") : undefined
  };
}

export function parseCommunityPost(body) {
  return { body: text(body?.body, "body", { min: 2, max: 1000 }) };
}

export function parseCommunityComment(body) {
  return { body: text(body?.body, "body", { min: 1, max: 300 }) };
}

export function parseFarmerOrderAction(body) {
  return oneOf(body?.action, "action", FARMER_ORDER_ACTIONS);
}

export function parseReport(body) {
  const reportedUserTypeRaw = text(body?.reportedUserType, "reportedUserType", { min: 6, max: 20 });
  const reportedUserType = reportedUserTypeRaw.toLowerCase() === "customer" || reportedUserTypeRaw.toLowerCase() === "client"
    ? "customer"
    : reportedUserTypeRaw.toLowerCase();
  if (!REPORT_USER_TYPES.has(reportedUserType)) throw badRequest("reportedUserType has an unsupported value");
  return {
    reported_user_type: reportedUserType,
    reported_name: text(body?.reportedName, "reportedName", { min: 2, max: 100, pattern: /^[\p{L} .'-]+$/u }),
    reported_mobile: optionalText(body?.reportedMobile, "reportedMobile", { min: 10, max: 15, pattern: /^[0-9+\s-]+$/ }),
    reason: oneOf(body?.reason, "reason", REPORT_REASONS),
    description: text(body?.description, "description", { min: 10, max: 2000 })
  };
}

export function parseAdminProfilePatch(body) {
  const patch = {
    full_name: optionalText(body?.fullName, "fullName", { min: 2, max: 100, pattern: /^[\p{L} .'-]+$/u }),
    village_or_city: optionalText(body?.villageOrCity, "villageOrCity", { min: 2, max: 100 })
  };
  Object.keys(patch).forEach((key) => patch[key] === undefined && delete patch[key]);
  if (!Object.keys(patch).length) throw badRequest("Provide at least one profile field to update");
  return patch;
}

export function parseAdminListingPatch(body) {
  const patch = {};
  if (body?.productName !== undefined) patch.product_name = text(body.productName, "productName", { min: 2, max: 100 });
  if (body?.pricePerKg !== undefined) patch.price_per_kg = positiveNumber(body.pricePerKg, "pricePerKg");
  if (body?.availableQuantityKg !== undefined) {
    const quantity = typeof body.availableQuantityKg === "number" ? body.availableQuantityKg : Number(body.availableQuantityKg);
    if (!Number.isFinite(quantity) || quantity < 0 || quantity > 100000) {
      throw badRequest("availableQuantityKg must be between 0 and 100000");
    }
    patch.available_quantity_kg = Math.round(quantity * 100) / 100;
  }
  if (body?.isActive !== undefined) {
    if (typeof body.isActive !== "boolean") throw badRequest("isActive must be true or false");
    patch.is_active = body.isActive;
  }
  if (!Object.keys(patch).length) throw badRequest("Provide at least one listing field to update");
  return patch;
}
