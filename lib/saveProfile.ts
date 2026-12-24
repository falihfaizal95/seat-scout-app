import { clerkClient } from "@clerk/nextjs/server";
import { prisma } from "./prisma";

export interface ProfileInput { dob?: unknown; country?: unknown; zipCode?: unknown; firstName?: unknown; lastName?: unknown }

const text = (v: unknown, max = 100) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Checks and saves a profile. Returns a message for the user if something is wrong, otherwise null. */
export async function saveProfile(userId: string, input: ProfileInput): Promise<string | null> {
  const dob = text(input.dob), country = text(input.country);
  const zipCode = country === "US" ? text(input.zipCode) : "";
  const firstName = text(input.firstName), lastName = text(input.lastName);

  const born = /^\d{4}-\d{2}-\d{2}$/.test(dob) ? new Date(dob) : null;
  if (!born || Number.isNaN(born.getTime()) || born.getUTCFullYear() < 1900 || born.getTime() > Date.now()) {
    return "Please enter a valid date of birth.";
  }
  if (!/^[A-Z]{2}$/.test(country)) return "Please choose your country.";
  if (zipCode && !/^\d{5}(-\d{4})?$/.test(zipCode)) return "Please enter a valid ZIP code.";

  let email: string | undefined;
  try {
    const { users } = await clerkClient();
    if (firstName || lastName) await users.updateUser(userId, { firstName, lastName });
    // Personal details stay in private metadata, which is never sent to the browser.
    // The nulls clear copies that older versions stored publicly.
    const user = await users.updateUserMetadata(userId, {
      publicMetadata: { onboardingComplete: true, dob: null, country: null, zipCode: null },
      privateMetadata: { dob, country, zipCode: zipCode || null },
    });
    email = user.primaryEmailAddress?.emailAddress;
  } catch (err) {
    console.error("[Profile] Clerk update failed:", err);
    return "We couldn't save your details. Please try again.";
  }

  // The database copy is optional: Clerk already has the profile
  if (email) {
    const name = [firstName, lastName].filter(Boolean).join(" ");
    const fields = { dateOfBirth: born, country, zipCode: zipCode || null, ...(name ? { name } : {}) };
    try {
      await prisma.user.upsert({ where: { clerkId: userId }, update: fields, create: { clerkId: userId, email, ...fields } });
    } catch (err) {
      console.error("[Profile] database save failed:", err);
    }
  }
  return null;
}
