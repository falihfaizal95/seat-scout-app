"use server";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { saveProfile } from "@/lib/saveProfile";

/** Goes to search on success, otherwise returns a message to show. */
export async function completeProfile(formData: FormData): Promise<{ error: string }> {
  const { userId } = await auth();
  if (!userId) return { error: "Please sign in first." };

  const error = await saveProfile(userId, {
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    dob: formData.get("dateOfBirth"),
    country: formData.get("country"),
    zipCode: formData.get("zipCode"),
  });
  if (error) return { error };
  redirect("/search");
}
