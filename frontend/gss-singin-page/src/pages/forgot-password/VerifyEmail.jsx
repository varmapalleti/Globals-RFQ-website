import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Mail, ArrowLeft } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout";
import InputField from "../../components/ui/InputField";
import Button from "../../components/ui/Button";
import { useForgotPassword } from "../../context/ForgotPasswordContext";
import { validateEmail } from "../../utils/validators";
import { sendOtp } from "../../services/authService";
import { COMPANY_DOMAIN } from "../../utils/constants";

const OPTIONS = [
  { value: "office", label: "Office Email" },
  { value: "personal", label: "Personal Email" },
];

export default function VerifyEmail() {
  const navigate = useNavigate();
  const { update, emailType: savedType, email: savedEmail } = useForgotPassword();
  const [type, setType] = useState(savedType);
  const [email, setEmail] = useState(savedEmail);
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);

  const error = validateEmail(type, email);

  const onSubmit = async (e) => {
    e.preventDefault();
    setTouched(true);
    if (error) return;
    setLoading(true);
    await sendOtp(email.trim());
    update({ emailType: type, email: email.trim().toLowerCase(), otpSent: true, otpVerified: false });
    navigate("/forgot-password/otp");
  };

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} noValidate>
        <Link to="/login" className="inline-flex items-center gap-1 text-sm text-brand mt-4 hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to login
        </Link>
        <p className="text-xs text-slate-400 mt-3">Step 1 of 3</p>
        <h1 className="text-2xl font-bold text-navy">Verify your email</h1>
        <p className="text-slate-500 mt-1 mb-5">Choose where we should send your OTP.</p>

        <div className="grid grid-cols-2 gap-3 mb-5" role="radiogroup" aria-label="Email type">
          {OPTIONS.map((o) => (
            <button
              key={o.value} type="button" role="radio" aria-checked={type === o.value}
              onClick={() => { setType(o.value); setTouched(false); }}
              className={`h-12 rounded-lg border text-sm font-semibold transition ${
                type === o.value ? "border-brand bg-blue-50 text-brand" : "border-mist text-slate-600 hover:bg-slate-50"
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>

        <InputField
          id="email" label="Registered email" icon={Mail} type="email" autoComplete="email" autoFocus
          placeholder={type === "office" ? `name@${COMPANY_DOMAIN}` : "name@gmail.com"}
          value={email} onChange={(e) => setEmail(e.target.value)} onBlur={() => setTouched(true)}
          error={touched && error}
        />

        <Button type="submit" loading={loading}>{loading ? "Sending OTP..." : "Send OTP"}</Button>
      </form>
    </AuthLayout>
  );
}
