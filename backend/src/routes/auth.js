import { Router } from "express";
import { randomUUID } from "node:crypto";
import { badRequest } from "../lib/errors.js";
import { DOCUMENT_MIME_TYPES, parseOtpRequest, parseOtpVerification, parseProfileUpdate, removeUndefined } from "../lib/validation.js";
import { requireAuth, requireRole } from "../middleware/auth.js";
import { uploadSingle } from "../middleware/upload.js";

const profileTableByRole = {
  farmer: "farmer_profiles",
  client: "client_profiles",
  bulk_buyer: "bulk_buyer_profiles"
};

function extensionFor(mimeType) {
  return { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" }[mimeType];
}

export function createAuthRouter(supabase, supabaseAuth = supabase) {
  const router = Router();
  const auth = requireAuth(supabase);

  router.post("/request-otp", async (req, res, next) => {
    try {
      const input = parseOtpRequest(req.body);
      const isSignUp = Boolean(input.fullName);
      const { error } = await supabaseAuth.auth.signInWithOtp({
        phone: input.phone,
        options: {
          // Login must not silently create an account.  Supplying a name marks
          // this as the explicit sign-up flow and creates the role-bound profile.
          shouldCreateUser: isSignUp,
          ...(isSignUp ? { data: { role: input.role, full_name: input.fullName } } : {})
        }
      });
      if (error) {
        // Keep the provider's detailed response out of the browser, but log
        // safe diagnostics locally so a Twilio/Supabase configuration issue
        // can be fixed without guessing.
        console.error("Supabase OTP request rejected", {
          message: error.message,
          code: error.code,
          status: error.status
        });
        throw badRequest("Unable to request a verification code. Check the phone configuration and try again.");
      }
      res.status(202).json({ message: "Verification code requested", phone: input.phone });
    } catch (error) {
      next(error);
    }
  });

  router.post("/verify-otp", async (req, res, next) => {
    try {
      const input = parseOtpVerification(req.body);
      const { data, error } = await supabaseAuth.auth.verifyOtp({ phone: input.phone, token: input.token, type: "sms" });
      if (error || !data.session || !data.user) throw badRequest("The verification code is invalid or expired");

      const { data: existingProfile, error: lookupError } = await supabase
        .from("profiles")
        .select("role, full_name")
        .eq("id", data.user.id)
        .maybeSingle();
      if (lookupError) throw lookupError;

      const appRole = data.user.app_metadata?.role;
      const metadataRole = data.user.user_metadata?.role;
      const role = existingProfile?.role ||
        (appRole === "admin" ? "admin" :
          profileTableByRole[metadataRole] ? metadataRole :
            profileTableByRole[input.role] ? input.role : "client");
      if (role !== "admin" && !profileTableByRole[role]) throw badRequest("This account type is not supported");

      const fullName = String(data.user.user_metadata?.full_name || "").trim().slice(0, 100);
      const { error: profileError } = await supabase
        .from("profiles")
        .upsert({
          id: data.user.id,
          role,
          full_name: fullName || existingProfile?.full_name || "",
          phone: data.user.phone || input.phone
        }, { onConflict: "id" });
      if (profileError) throw profileError;

      const detailTable = profileTableByRole[role];
      if (detailTable) {
        const { error: detailError } = await supabase
          .from(detailTable)
          .upsert({ profile_id: data.user.id }, { onConflict: "profile_id", ignoreDuplicates: true });
        if (detailError) throw detailError;
      }

      res.set("Cache-Control", "no-store");
      res.json({
        accessToken: data.session.access_token,
        refreshToken: data.session.refresh_token,
        expiresAt: data.session.expires_at,
        user: { id: data.user.id, phone: data.user.phone }
      });
    } catch (error) {
      next(error);
    }
  });

  router.get("/me", auth, (req, res) => res.json({ profile: req.user }));

  router.put("/me/profile", auth, async (req, res, next) => {
    try {
      const { common, detail } = parseProfileUpdate(req.body, req.user.role);
      if (!Object.keys(common).length && !Object.values(detail).some((value) => value !== undefined)) {
        throw badRequest("Provide at least one profile field to update");
      }
      if (Object.keys(common).length) {
        const { error } = await supabase.from("profiles").update(common).eq("id", req.user.id);
        if (error) throw error;
      }
      const detailData = removeUndefined(detail);
      if (Object.keys(detailData).length) {
        const { error } = await supabase
          .from(profileTableByRole[req.user.role])
          .upsert({ profile_id: req.user.id, ...detailData }, { onConflict: "profile_id" });
        if (error) throw error;
      }
      res.json({ message: "Profile updated" });
    } catch (error) {
      next(error);
    }
  });

  router.post("/me/document", auth, requireRole("farmer", "client", "bulk_buyer"), uploadSingle("document"), async (req, res, next) => {
    try {
      if (!req.file || !DOCUMENT_MIME_TYPES.has(req.file.mimetype)) {
        throw badRequest("document must be a JPG, PNG, or PDF file up to 2 MB");
      }
      const documentType = typeof req.body.documentType === "string" ? req.body.documentType.trim().slice(0, 100) : "";
      if (documentType.length < 2) throw badRequest("documentType is required");
      const extension = extensionFor(req.file.mimetype);
      const path = `${req.user.id}/${randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("farm-documents").upload(path, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false
      });
      if (uploadError) throw uploadError;

      const table = profileTableByRole[req.user.role];
      const fields = req.user.role === "farmer"
        ? { government_proof_type: documentType, government_proof_path: path }
        : req.user.role === "client"
          ? { ration_card_path: path }
          : { business_proof_type: documentType, business_proof_path: path };
      const { error: profileError } = await supabase.from(table).upsert({ profile_id: req.user.id, ...fields }, { onConflict: "profile_id" });
      if (profileError) throw profileError;
      res.status(201).json({ message: "Document uploaded for review", path });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
