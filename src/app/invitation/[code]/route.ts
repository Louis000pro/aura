import { NextResponse } from "next/server";

// Les liens déjà partagés continuent de mener à l'inscription.
export function GET(req: Request) {
  return NextResponse.redirect(new URL("/premiers-pas", req.url));
}
