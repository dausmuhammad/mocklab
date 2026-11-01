import { auth } from "@/auth";
import { redirect } from "next/navigation";
import Studio from "@/components/Studio";
import { loadGuide } from "@/lib/guide";
export const dynamic = "force-dynamic";
export default async function Page({ params }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { view = [] } = await params;
  const guide = view[0] === "panduan" ? await loadGuide() : null;
  return (
    <Studio
      view={view}
      guide={guide}
      user={{ name: session.user.name, email: session.user.email }}
    />
  );
}
