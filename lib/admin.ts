import { prisma } from "./prisma";
import { readSession } from "./auth";

export async function checkAuth(req: Request) {
  const user = readSession(req);
  if (!user) return null;
  return prisma.admin.findFirst({
    where: { id: user.id, sessionVersion: user.version },
    select: { id: true, email: true, sessionVersion: true }
  });
}
