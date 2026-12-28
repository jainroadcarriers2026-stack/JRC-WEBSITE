import { warehousingSchema } from "@/lib/validation";
import { submitEnquiry } from "@/lib/server/http";

export const POST = (req: Request) => submitEnquiry(req, "warehousing", warehousingSchema);
