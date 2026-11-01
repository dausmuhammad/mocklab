import Login from "@/components/Login";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
export default async function Page() {
  if ((await auth())?.user) redirect("/");
  return <Login />;
}
