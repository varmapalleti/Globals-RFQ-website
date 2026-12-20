import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function InputField({ id, label, icon: Icon, error, type = "text", ...props }) {
  const [show, setShow] = useState(false);
  const isPassword = type === "password";

  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-navy mb-1.5">{label}</label>
      <div
        className={`flex items-center gap-3 rounded-lg border bg-white px-3.5 h-12 focus-within:ring-2 focus-within:ring-brand/30 ${
          error ? "border-gss" : "border-mist"
        }`}
      >
        {Icon && <Icon className="w-5 h-5 text-slate-500" />}
        <input
          id={id}
          name={id}
          type={isPassword && show ? "text" : type}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-err` : undefined}
          className="flex-1 min-w-0 bg-transparent outline-none text-slate-800 placeholder:text-slate-400"
          {...props}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShow(!show)}
            aria-label={show ? "Hide password" : "Show password"}
            className="text-slate-500 hover:text-navy"
          >
            {show ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        )}
      </div>
      {error && <p id={`${id}-err`} className="mt-1 text-xs text-gss">{error}</p>}
    </div>
  );
}
