import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { User, Lock } from "lucide-react";
import AuthLayout from "../components/layout/AuthLayout";
import InputField from "../components/ui/InputField";
import Button from "../components/ui/Button";
import { validateUsername, validatePassword } from "../utils/validators";
import { login } from "../services/authService";

export default function Login() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ username: "", password: "" });
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  const errors = {
    username: validateUsername(form.username),
    password: validatePassword(form.password),
  };

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const onBlur = (e) => setTouched({ ...touched, [e.target.name]: true });

  const onSubmit = async (e) => {
    e.preventDefault();
    setTouched({ username: true, password: true });
    setAuthError("");
    if (errors.username || errors.password) return;
    setLoading(true);
    try {
      await login(form.username.trim(), form.password);
      navigate("/dashboard", { replace: true });
    } catch (err) {
      setAuthError(err.message);
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} noValidate>
        <h1 className="text-3xl font-bold text-navy text-center mt-6">Welcome Back</h1>
        <p className="text-slate-500 text-center mt-1 mb-7">Sign in to your GSS account</p>

        {authError && (
          <div role="alert" className="mb-4 rounded-lg bg-red-50 border border-red-200 text-gss text-sm px-3 py-2">
            {authError}
          </div>
        )}

        <div className="space-y-5">
          <InputField
            id="username" label="Username" icon={User} autoFocus autoComplete="username"
            placeholder="Enter your username" value={form.username}
            onChange={onChange} onBlur={onBlur} error={touched.username && errors.username}
          />
          <InputField
            id="password" label="Password" icon={Lock} type="password" autoComplete="current-password"
            placeholder="Enter your password" value={form.password}
            onChange={onChange} onBlur={onBlur} error={touched.password && errors.password}
          />
        </div>

        <div className="text-right mt-2">
          <Link to="/forgot-password/email" className="text-sm font-medium text-gss hover:underline">
            Forgot password?
          </Link>
        </div>

        <Button type="submit" loading={loading}>{loading ? "Signing in..." : "Sign In"}</Button>
        <p className="mt-4 text-center text-xs text-slate-400">Demo login: admin / Admin@123</p>
      </form>
    </AuthLayout>
  );
}
