import Login from "@/components/Login";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { authProvider } from "@/lib/ldap-config";
export default async function Page() {
  if ((await auth())?.user) redirect("/");
  return <Login provider={authProvider()} />;
}
