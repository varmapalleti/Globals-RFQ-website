import { Navigate, Outlet } from "react-router-dom";
import { getUser } from "../services/authService";
import { useForgotPassword } from "../context/ForgotPasswordContext";

export function ProtectedRoute() {
  return getUser() ? <Outlet /> : <Navigate to="/login" replace />;
}

export function RequireStep({ step }) {
  const { otpSent, otpVerified } = useForgotPassword();
  const allowed = step === "otp" ? otpSent : otpVerified;
  return allowed ? <Outlet /> : <Navigate to="/forgot-password/email" replace />;
}
