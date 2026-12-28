import { saveMedia } from "@/lib/media";

// An upload always creates a gallery record, so unlinked images cannot accumulate.
export function POST(req:Request) {
  return saveMedia(req,"gallery");
}
