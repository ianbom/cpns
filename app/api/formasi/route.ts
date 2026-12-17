import { getData } from "@/lib/data/server";
import { searchPublic } from "@/lib/search/server";

export const runtime = "nodejs";

export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  if (params.get("all") === "1") {
    const data = getData();
    if (params.get("archive") === "1") return Response.json(data.pdfListing);
    const stream = new Blob([data.compressed]).stream();
    if (params.get("format") === "gzip") {
      return new Response(stream, { headers: { "Content-Type": "application/gzip", "Cache-Control": "public, max-age=300" } });
    }
    const json = stream.pipeThrough(new DecompressionStream("gzip"));
    return new Response(json, { headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=300" } });
  }
  return Response.json(searchPublic(params));
}
