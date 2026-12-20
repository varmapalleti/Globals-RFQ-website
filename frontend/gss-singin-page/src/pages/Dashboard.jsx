import { useNavigate } from "react-router-dom";
import { LogOut, Globe, Ticket, Users, CheckCircle2 } from "lucide-react";
import logo from "../assets/logo.png";
import { getUser, logout } from "../services/authService";

const stats = [
  { label: "Active Projects", value: "24", icon: Globe, tone: "bg-blue-50 text-brand" },
  { label: "Open Tickets", value: "12", icon: Ticket, tone: "bg-red-50 text-gss" },
  { label: "Team Members", value: "58", icon: Users, tone: "bg-emerald-50 text-emerald-600" },
  { label: "Completed Tasks", value: "316", icon: CheckCircle2, tone: "bg-amber-50 text-amber-600" },
];

const activity = [
  ["New ticket assigned to you", "5 min ago"],
  ['Project "Atlas Migration" updated', "1 hour ago"],
  ["Weekly report is ready", "Yesterday"],
];

export default function Dashboard() {
  const navigate = useNavigate();
  const user = getUser();

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <img src={logo} alt="GSS" className="h-10 object-contain" />
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-full bg-brand text-white grid place-items-center font-semibold uppercase">
              {user?.[0]}
            </span>
            <span className="text-sm font-medium text-slate-700 hidden sm:inline capitalize">{user}</span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 text-sm font-medium text-gss border border-red-200 rounded-lg px-3 h-9 hover:bg-red-50"
            >
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-navy capitalize">Welcome, {user}</h1>
        <p className="text-slate-500 mt-1">Here is what is happening in your workspace today.</p>

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {stats.map(({ label, value, icon: Icon, tone }) => (
            <div key={label} className="bg-white rounded-xl border border-slate-100 shadow-sm p-5">
              <span className={`w-10 h-10 rounded-lg grid place-items-center ${tone}`}><Icon className="w-5 h-5" /></span>
              <p className="text-2xl font-bold text-navy mt-3">{value}</p>
              <p className="text-sm text-slate-500">{label}</p>
            </div>
          ))}
        </section>

        <section className="bg-white rounded-xl border border-slate-100 shadow-sm p-5 mt-4">
          <h2 className="font-semibold text-navy mb-3">Recent Activity</h2>
          <ul className="divide-y divide-slate-100">
            {activity.map(([text, when]) => (
              <li key={text} className="py-3 flex justify-between gap-3 text-sm">
                <span className="text-slate-700">{text}</span>
                <span className="text-slate-400 whitespace-nowrap">{when}</span>
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
