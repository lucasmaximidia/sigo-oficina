"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AREA_COOKIE, AREA_COOKIE_MAX_AGE, areaValida, homeDaArea } from "@/lib/area";

export async function escolherArea(formData: FormData) {
  const area = formData.get("area");
  if (typeof area !== "string" || !areaValida(area)) throw new Error("Área inválida");

  const cookieStore = await cookies();
  cookieStore.set(AREA_COOKIE, area, {
    maxAge: AREA_COOKIE_MAX_AGE,
    path: "/",
    sameSite: "lax",
  });

  redirect(homeDaArea(area));
}
