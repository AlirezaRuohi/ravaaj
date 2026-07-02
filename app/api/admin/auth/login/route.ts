import { NextResponse } from "next/server";
import { z } from "zod";
import { adminLogin } from "@/lib/auth/admin-auth";

const schema = z.object({
  email: z.string().min(3),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ message: "ایمیل یا رمز عبور نامعتبر است." }, { status: 400 });
    }

    const admin = await adminLogin(parsed.data.email, parsed.data.password);
    if (!admin) {
      return NextResponse.json({ message: "ایمیل یا رمز عبور اشتباه است." }, { status: 401 });
    }

    return NextResponse.json({
      ok: true,
      admin: { id: admin.id, email: admin.email, name: admin.name, role: admin.role },
      redirectTo: "/admin",
    });
  } catch {
    return NextResponse.json({ message: "مشکلی پیش آمد. لطفاً دوباره تلاش کن." }, { status: 500 });
  }
}
