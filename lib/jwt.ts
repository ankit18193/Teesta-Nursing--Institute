import jwt from "jsonwebtoken";

type TokenPayload = {
  id: number;
  version: number;
  email: string;
};

function signingKey() {
  const key=process.env.JWT_SECRET;
  if (!key || Buffer.byteLength(key)<32) throw new Error("Configure a strong session signing key");
  return key;
}

export function generateToken(payload: TokenPayload) {
  return jwt.sign(payload, signingKey(), {
    expiresIn: "8h", algorithm: "HS256", audience: "teesta-admin",
  });
}

export function verifyToken(token: string) {
  try {
    const user = jwt.verify(token, signingKey(), { algorithms: ["HS256"], audience: "teesta-admin" });
    return typeof user !== "string" && Number.isInteger(user.id) && Number.isInteger(user.version) && typeof user.email === "string" ? user : null;
  } catch {
    return null;
  }
}