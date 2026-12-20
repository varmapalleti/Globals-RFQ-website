import { Routes, Route, Navigate } from "react-router-dom";
import { ForgotPasswordProvider } from "./context/ForgotPasswordContext";
import { ProtectedRoute, RequireStep } from "./routes/guards";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import VerifyEmail from "./pages/forgot-password/VerifyEmail";
import VerifyOtp from "./pages/forgot-password/VerifyOtp";
import ResetPassword from "./pages/forgot-password/ResetPassword";
import ResetSuccess from "./pages/forgot-password/ResetSuccess";

export default function App() {
  return (
    <ForgotPasswordProvider>
      <Routes>
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<Login />} />

        <Route path="/forgot-password/email" element={<VerifyEmail />} />
        <Route element={<RequireStep step="otp" />}>
          <Route path="/forgot-password/otp" element={<VerifyOtp />} />
        </Route>
        <Route element={<RequireStep step="reset" />}>
          <Route path="/forgot-password/reset" element={<ResetPassword />} />
        </Route>
        <Route path="/forgot-password/success" element={<ResetSuccess />} />

        <Route element={<ProtectedRoute />}>
          <Route path="/dashboard" element={<Dashboard />} />
        </Route>

        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </ForgotPasswordProvider>
  );
}
