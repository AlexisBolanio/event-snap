import { useRouter, useSegments } from "expo-router";
import { useEffect } from "react";
import { useAuth } from "../context/AuthContext";
import { getGuestSessionLock, unlockGuestSession } from "../utils/guestSession";

export const GuestSessionGuard = () => {
  const router = useRouter();
  const segments = useSegments();
  const {
    loading,
    joinGuestEvent,
    guestPhotoLimitReached,
    guestEventCode,
  } = useAuth();

  useEffect(() => {
    if (loading) {
      return undefined;
    }

    let active = true;

    const enforceGuestSession = async () => {
      const lock = await getGuestSessionLock();
      if (!active || !lock?.locked) {
        return;
      }

      if (guestPhotoLimitReached) {
        await unlockGuestSession();
        return;
      }

      const onGuestScreen = segments[0] === "guest";
      if (onGuestScreen) {
        return;
      }

      const eventCode = lock.eventCode || guestEventCode;
      if (!eventCode) {
        return;
      }

      const joined = await joinGuestEvent(eventCode);
      if (joined && active) {
        router.replace(`/guest?eventCode=${encodeURIComponent(eventCode)}`);
      }
    };

    enforceGuestSession();

    return () => {
      active = false;
    };
  }, [
    loading,
    segments,
    guestPhotoLimitReached,
    guestEventCode,
    joinGuestEvent,
    router,
  ]);

  return null;
};
