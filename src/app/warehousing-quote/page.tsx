import type { Metadata } from "next";
import WarehousingForm from "@/components/forms/WarehousingForm";

export const metadata: Metadata = {
  title: "Get Warehousing Quote",
  description: "Tell us what you need to store, and our team will help identify a suitable warehousing solution.",
  alternates: { canonical: "/warehousing-quote" },
};
export default function Page() { return <WarehousingForm />; }
