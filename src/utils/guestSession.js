import AsyncStorage from "@react-native-async-storage/async-storage";

const GUEST_SESSION_KEY = "guest_session_lock";

export const lockGuestSession = async (eventCode, guestAuthUid) => {
  if (!eventCode || !guestAuthUid) {
    return;
  }
  await AsyncStorage.setItem(
    GUEST_SESSION_KEY,
    JSON.stringify({
      eventCode,
      guestAuthUid,
      locked: true,
    }),
  );
};

export const unlockGuestSession = async () => {
  await AsyncStorage.removeItem(GUEST_SESSION_KEY);
};

export const getGuestSessionLock = async () => {
  const raw = await AsyncStorage.getItem(GUEST_SESSION_KEY);
  if (!raw) {
    return null;
  }
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};
