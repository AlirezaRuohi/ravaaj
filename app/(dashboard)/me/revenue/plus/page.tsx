import type { Metadata } from "next";
import PlusCenterClient from "./PlusCenterClient";
export const metadata: Metadata = { title: "پلن‌ها و اشتراک | رواج پلاس", robots: { index: false, follow: false } };
export default function PlusPlansPage() { return <PlusCenterClient section="plans" />; }
