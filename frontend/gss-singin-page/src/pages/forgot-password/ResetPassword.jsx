import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Lock, Check, Circle } from "lucide-react";
import AuthLayout from "../../components/layout/AuthLayout";
import InputField from "../../components/ui/InputField";
import Button from "../../components/ui/Button";
import { passwordRules, validateNewPassword, validateConfirm } from "../../utils/validators";
import { resetPassword } from "../../services/authService";

export default function ResetPassword() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ password: "", confirm: "" });
  const [touched, setTouched] = useState({});
  const [loading, setLoading] = useState(false);

  const errors = {
    password: validateNewPassword(form.password),
    confirm: validateConfirm(form.password, form.confirm),
  };
  const passed = passwordRules.filter((r) => r.test(form.password)).length;

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const onBlur = (e) => setTouched({ ...touched, [e.target.name]: true });

  const onSubmit = async (e) => {
    e.preventDefault();
    setTouched({ password: true, confirm: true });
    if (errors.password || errors.confirm) return;
    setLoading(true);
    await resetPassword(form.password);
    navigate("/forgot-password/success", { replace: true });
  };

  return (
    <AuthLayout>
      <form onSubmit={onSubmit} noValidate>
        <p className="text-xs text-slate-400 mt-6">Step 3 of 3</p>
        <h1 className="text-2xl font-bold text-navy">Reset password</h1>
        <p className="text-slate-500 mt-1 mb-5">Create a new password for your account.</p>

        <div className="space-y-5">
          <InputField
            id="password" label="New password" icon={Lock} type="password" autoComplete="new-password" autoFocus
            placeholder="Enter new password" value={form.password}
            onChange={onChange} onBlur={onBlur} error={touched.password && errors.password}
          />

          <div>
            <div className="h-1.5 rounded bg-slate-100 overflow-hidden">
              <div
                className={`h-full transition-all ${passed <= 2 ? "bg-gss" : passed <= 4 ? "bg-amber-500" : "bg-emerald-500"}`}
                style={{ width: `${(passed / passwordRules.length) * 100}%` }}
              />
            </div>
            <ul className="mt-2 grid grid-cols-1 gap-1 text-xs">
              {passwordRules.map((r) => {
                const ok = r.test(form.password);
                return (
                  <li key={r.id} className={`flex items-center gap-1.5 ${ok ? "text-emerald-600" : "text-slate-400"}`}>
                    {ok ? <Check className="w-3.5 h-3.5" /> : <Circle className="w-3.5 h-3.5" />} {r.label}
                  </li>
                );
              })}
            </ul>
          </div>

          <InputField
            id="confirm" label="Confirm password" icon={Lock} type="password" autoComplete="new-password"
            placeholder="Re-enter new password" value={form.confirm}
            onChange={onChange} onBlur={onBlur} error={touched.confirm && errors.confirm}
          />
        </div>

        <Button type="submit" loading={loading}>{loading ? "Saving..." : "Reset Password"}</Button>
      </form>
    </AuthLayout>
  );
}
