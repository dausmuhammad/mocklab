import { auth } from "@/auth";
import { notFound, redirect } from "next/navigation";
import Studio from "@/components/Studio";
import { loadGuide } from "@/lib/guide";
export const dynamic = "force-dynamic";
const studioRoutes = new Set(["dashboard", "projects", "endpoints", "project-new", "project-edit", "endpoint-new", "endpoint-edit", "playground", "logs", "settings", "panduan"]);
export default async function Page({ params }) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const { view = [] } = await params;
  if (view.length && !studioRoutes.has(view[0])) notFound();
  const guide = view[0] === "panduan" ? await loadGuide() : null;
  return (
    <Studio
      view={view}
      guide={guide}
      user={{ name: session.user.name, email: session.user.email }}
    />
  );
}
