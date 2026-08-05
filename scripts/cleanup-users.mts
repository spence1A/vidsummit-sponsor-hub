import { getDb } from "../server/db.ts";
import { users } from "../drizzle/schema.ts";
import { eq } from "drizzle-orm";

const db = await getDb();

// List all users first
const allUsers = await db.select({
  id: users.id,
  name: users.name,
  email: users.email,
  role: users.role,
  openId: users.openId,
  loginMethod: users.loginMethod,
  sponsorCompanyId: users.sponsorCompanyId,
}).from(users);

console.log("All users:");
console.log(JSON.stringify(allUsers, null, 2));

// Keep: admin users, spencerladder, users with a sponsorCompanyId, pending: users
const toDelete = allUsers.filter(u => {
  const isAdmin = u.role === "admin";
  const isSpencer = (u.email ?? "").toLowerCase().includes("spencerladder") || (u.name ?? "").toLowerCase().includes("spencer");
  const hasCompany = !!u.sponsorCompanyId;
  const isPending = (u.openId ?? "").startsWith("pending:");
  return !isAdmin && !isSpencer && !hasCompany && !isPending;
});

console.log("\nUsers to delete:", toDelete.map(u => ({ id: u.id, name: u.name, email: u.email })));

for (const u of toDelete) {
  await db.delete(users).where(eq(users.id, u.id));
  console.log(`Deleted user id=${u.id} name=${u.name}`);
}

console.log(`\nDone. Deleted ${toDelete.length} unknown users.`);
process.exit(0);
