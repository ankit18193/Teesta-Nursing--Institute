import { NextRequest } from "next/server";
import { verifyToken } from "@/lib/jwt";

export const sessionName = "teesta_admin";
export const sessionOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "strict",
  path: "/",
} as const;

export function readSession(req: Request) {
  const request = req instanceof NextRequest ? req : new NextRequest(req.url, { headers: req.headers });
  const token = request.cookies.get(sessionName)?.value;
  return token ? verifyToken(token) : null;
}
