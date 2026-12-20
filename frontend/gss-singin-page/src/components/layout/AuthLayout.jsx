import { ShieldCheck } from "lucide-react";
import logo from "../../assets/logo.png";

export default function AuthLayout({ children }) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4 relative overflow-hidden bg-gradient-to-b from-white to-blue-50">
      <div className="hidden md:block absolute -left-32 top-1/4 w-[460px] h-[460px] rounded-full bg-blue-100/70" />
      <div className="hidden md:block absolute -right-10 -bottom-24 w-[620px] h-48 bg-brand -rotate-12 border-t-8 border-gss" />

      <div className="relative w-full max-w-md bg-white rounded-2xl shadow-xl shadow-blue-900/10 border border-slate-100 px-6 sm:px-10 py-10">
        <img src={logo} alt="Global Services Solution" className="h-24 mx-auto object-contain" />
        {children}
        <div className="flex items-center justify-center gap-2 mt-6 text-sm text-slate-500">
          <ShieldCheck className="w-5 h-5 text-brand" />
          <span className="text-slate-300">|</span>
          <span>Secure access to your workspace</span>
        </div>
      </div>
    </div>
  );
}
