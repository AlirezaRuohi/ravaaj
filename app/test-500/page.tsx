import { notFound } from "next/navigation";

export const metadata = {
  robots: {
    index: false,
    follow: false,
  },
};

export default function Test500Page() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  throw new Error("Test 500 error");
}
