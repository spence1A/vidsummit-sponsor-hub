import { getDb } from "../server/db.js";
import { users } from "../drizzle/schema.js";
import { eq, ne, and, isNotNull } from "drizzle-orm";
import * as dotenv from "dotenv";
dotenv.config();

const ownerOpenId = process.env.OWNER_OPEN_ID ?? "";
console.log("Owner openId:", ownerOpenId);

const db = await getDb();

// List all users first
const allUsers = await db.select().from(users);
console.log(`Total users: ${allUsers.length}`);
console.log("All users:");
allUsers.forEach(u => console.log(`  id=${u.id} openId=${u.openId} name=${u.name} email=${u.email} role=${u.role} sponsorCompanyId=${u.sponsorCompanyId}`));

// Keep: owner (by openId), SpencerLowder (by email), and all sponsor users (role=user)
// Delete: all admin users that are NOT the owner
const toDelete = allUsers.filter(u => 
  u.role === "admin" && 
  u.openId !== ownerOpenId &&
  u.email !== "spencerlowder@gmail.com"
);

console.log(`\nUsers to delete (${toDelete.length}):`);
toDelete.forEach(u => console.log(`  id=${u.id} openId=${u.openId} name=${u.name} email=${u.email}`));

if (toDelete.length > 0) {
  for (const u of toDelete) {
    await db.delete(users).where(eq(users.id, u.id));
  }
  console.log(`\nDeleted ${toDelete.length} admin users.`);
} else {
  console.log("\nNo admin users to delete.");
}

// Final count
const remaining = await db.select().from(users);
console.log(`\nRemaining users (${remaining.length}):`);
remaining.forEach(u => console.log(`  id=${u.id} openId=${u.openId} name=${u.name} email=${u.email} role=${u.role}`));

process.exit(0);
