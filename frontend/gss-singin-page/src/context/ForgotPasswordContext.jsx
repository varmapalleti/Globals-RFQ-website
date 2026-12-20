import { createContext, useContext, useState } from "react";

const initial = { emailType: "office", email: "", otpSent: false, otpVerified: false };
const Ctx = createContext(null);

export function ForgotPasswordProvider({ children }) {
  const [state, setState] = useState(initial);
  const update = (patch) => setState((s) => ({ ...s, ...patch }));
  const reset = () => setState(initial);
  return <Ctx.Provider value={{ ...state, update, reset }}>{children}</Ctx.Provider>;
}

export const useForgotPassword = () => useContext(Ctx);
