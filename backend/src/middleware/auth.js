import { forbidden, unauthorized } from "../lib/errors.js";

export function requireAuth(supabase) {
  return async (req, _res, next) => {
    try {
      const authorization = req.get("authorization") ?? "";
      const match = authorization.match(/^Bearer\s+(.+)$/i);
      if (!match) throw unauthorized();

      const { data: authData, error: authError } = await supabase.auth.getUser(match[1]);
      if (authError || !authData.user) throw unauthorized("The supplied session is invalid or expired");

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("id, role, full_name, phone, email, village_or_city")
        .eq("id", authData.user.id)
        .single();

      if (profileError || !profile) throw forbidden("Your FarmXT profile is not ready yet. Please retry shortly.");
      req.user = { ...profile, accessToken: match[1] };
      next();
    } catch (error) {
      next(error);
    }
  };
}

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      next(forbidden(`This action requires one of these roles: ${roles.join(", ")}`));
      return;
    }
    next();
  };
}
