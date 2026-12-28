import type { Metadata } from "next";
import LogisticsForm from "@/components/forms/LogisticsForm";

export const metadata: Metadata = {
  title: "Get Logistics Quote",
  description: "Get a competitive road transportation quote tailored to your cargo and route.",
  alternates: { canonical: "/logistics-quote" },
};
export default function Page() { return <LogisticsForm />; }
