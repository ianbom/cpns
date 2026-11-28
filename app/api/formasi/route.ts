import { getData } from "@/lib/data/server";
import { searchPublic } from "@/lib/search/server";

export const runtime = "nodejs";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("all") === "1") {
    return Response.json(getData().listing, { headers: { "Cache-Control": "public, max-age=300" } });
  }
  return Response.json(searchPublic(params));
}
