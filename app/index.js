import { useRouter } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "../src/context/AuthContext";
import { LoginView } from "../src/views/LoginView";

export default function Page() {
  const { currentUser, isGuestMode } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (currentUser && !isGuestMode) {
      router.replace("/dashboard");
    }
  }, [currentUser, isGuestMode, router]);

  return <LoginView />;
}
