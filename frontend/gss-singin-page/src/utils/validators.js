import { COMPANY_DOMAIN, OTP_LENGTH } from "./constants";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const validateUsername = (v) =>
  !v.trim() ? "Username is required" : v.trim().length < 3 ? "Username must be at least 3 characters" : "";

export const validatePassword = (v) => (!v ? "Password is required" : "");

export function validateEmail(type, value) {
  const email = value.trim().toLowerCase();
  if (!email) return "Email is required";
  if (!EMAIL_RE.test(email)) return "Enter a valid email address";
  const isOffice = email.endsWith("@" + COMPANY_DOMAIN);
  if (type === "office" && !isOffice) return `Office email must end with @${COMPANY_DOMAIN}`;
  if (type === "personal" && isOffice) return "Use your personal email, not the office one";
  return "";
}

export const validateOtp = (v) => (v.length !== OTP_LENGTH ? `Enter the ${OTP_LENGTH}-digit OTP` : "");

export const passwordRules = [
  { id: "len", label: "At least 8 characters", test: (v) => v.length >= 8 },
  { id: "upper", label: "One uppercase letter", test: (v) => /[A-Z]/.test(v) },
  { id: "lower", label: "One lowercase letter", test: (v) => /[a-z]/.test(v) },
  { id: "num", label: "One number", test: (v) => /\d/.test(v) },
  { id: "special", label: "One special character", test: (v) => /[^A-Za-z0-9]/.test(v) },
];

export const validateNewPassword = (v) =>
  !v ? "New password is required" : passwordRules.every((r) => r.test(v)) ? "" : "Password does not meet all requirements";

export const validateConfirm = (p, c) =>
  !c ? "Confirm your password" : p !== c ? "Passwords do not match" : "";

export const maskEmail = (email) => {
  const [name, domain] = email.split("@");
  return `${name[0]}***@${domain}`;
};
