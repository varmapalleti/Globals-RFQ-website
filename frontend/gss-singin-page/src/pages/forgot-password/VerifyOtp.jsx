import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout";
import OtpInput from "../../components/ui/OtpInput";
import Button from "../../components/ui/Button";
import { useForgotPassword } from "../../context/ForgotPasswordContext";
import { validateOtp, maskEmail } from "../../utils/validators";
import { sendOtp, verifyOtp } from "../../services/authService";
import { OTP_RESEND_SECONDS, MAX_OTP_ATTEMPTS } from "../../utils/constants";

export default function VerifyOtp() {
  const navigate = useNavigate();
  const { email, update } = useForgotPassword();
  const [otp, setOtp] = useState("");
  const [error, setError] = useState("");
  const [attempts, setAttempts] = useState(0);
  const [loading, setLoading] = useState(false);
  const [seconds, setSeconds] = useState(OTP_RESEND_SECONDS);

  const locked = attempts >= MAX_OTP_ATTEMPTS;

  useEffect(() => {
    if (seconds <= 0) return;
    const t = setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [seconds]);

  const onSubmit = async (e) => {
    e.preventDefault();
    const msg = validateOtp(otp);
    if (msg) return setError(msg);
    setLoading(true);
    try {
      await verifyOtp(otp);
      update({ otpVerified: true });
      navigate("/forgot-password/reset");
    } catch (err) {
      const n = attempts + 1;
      setAttempts(n);
      setError(n >= MAX_OTP_ATTEMPTS ? "Too many attempts. Please request a new OTP." : err.message);
      setLoading(false);
    }
  };

  const resend = async () => {
    await sendOtp(email);
    setOtp("");
    setError("");
    setAttempts(0);
    setSeconds(OTP_RESEND_SECONDS);
  };

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} noValidate>
        <Link to="/forgot-password/email" className="inline-flex items-center gap-1 text-sm text-brand mt-4 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Change email
        </Link>
        <p className="text-xs text-slate-400 mt-3">Step 2 of 3</p>
        <h1 className="text-2xl font-bold text-navy">Enter OTP</h1>
        <p className="text-slate-500 mt-1 mb-5">OTP sent to <b>{maskEmail(email)}</b></p>

        <OtpInput value={otp} onChange={(v) => { setOtp(v); setError(""); }} hasError={!!error} disabled={locked} />
        {error && <p role="alert" className="mt-2 text-xs text-gss">{error}</p>}

        <div className="mt-3 text-sm text-slate-500 text-right">
          {seconds > 0 ? (
            <span>Resend OTP in {seconds}s</span>
          ) : (
            <button type="button" onClick={resend} className="font-medium text-gss hover:underline">Resend OTP</button>
          )}
        </div>

        <Button type="submit" loading={loading} disabled={locked}>{loading ? "Verifying..." : "Verify OTP"}</Button>
        <p className="mt-4 text-center text-xs text-slate-400">Demo OTP: 123456</p>
      </form>
    </AuthLayout>
  );
}
