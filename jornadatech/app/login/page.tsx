import { redirect } from "next/navigation";
import { getAuthUser, landingPath, requireUser } from "@/lib/auth";
import LoginView from "./login-view";

export default async function LoginPage() {
  if (await getAuthUser()) {
    redirect(landingPath(await requireUser()));
  }
  return <LoginView />;
}
