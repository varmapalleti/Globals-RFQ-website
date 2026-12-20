// Mock service. Replace each function body with a real API call (axios/fetch) later.
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export const MOCK = { username: "admin", password: "Admin@123", otp: "123456" };

export async function login(username, password) {
  await wait(900);
  if (username.toLowerCase() !== MOCK.username || password !== MOCK.password)
    throw new Error("Invalid username or password");
  sessionStorage.setItem("gss_user", username);
  return { username };
}

export const getUser = () => sessionStorage.getItem("gss_user");
export const logout = () => sessionStorage.removeItem("gss_user");

export async function sendOtp() {
  await wait(900);
  return true;
}

export async function verifyOtp(code) {
  await wait(700);
  if (code !== MOCK.otp) throw new Error("Invalid OTP. Please try again.");
  return true;
}

export async function resetPassword() {
  await wait(900);
  return true;
}
