import { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CheckCircle2 } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout";
import { useForgotPassword } from "../../context/ForgotPasswordContext";

export default function ResetSuccess() {
  const navigate = useNavigate();
  const { reset } = useForgotPassword();

  useEffect(() => {
    reset(); // clear the flow so steps cannot be revisited
    const t = setTimeout(() => navigate("/login", { replace: true }), 3000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <AuthLayout>
      <div className="text-center mt-8">
        <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto" />
        <h1 className="text-2xl font-bold text-navy mt-4">Password reset successfully</h1>
        <p className="text-slate-500 mt-1">Redirecting you to the login page...</p>
        <Link
          to="/login"
          className="mt-6 inline-flex w-full h-12 items-center justify-center rounded-lg bg-brand hover:bg-navy text-white font-semibold"
        >
          Back to Login
        </Link>
      </div>
    </AuthLayout>
  );
}
