import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  limit,
  setDoc,
} from "firebase/firestore";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { auth, db } from "../firebase";
import {
  CLOUDINARY_UPLOAD_PRESET,
  getCloudinaryUploadUrl,
  isCloudinaryConfigured,
} from "../models/cloudinaryConfig";

const AuthContext = createContext(null);

export const GUEST_PHOTO_LIMIT = 20;

const generateEventCode = () =>
  `EVT-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;

const buildEventLink = (code) =>
  `https://eventsnap.example/event/${encodeURIComponent(code)}`;

const buildQrImageUri = (data) =>
  `https://api.qrserver.com/v1/create-qr-code/?size=260x260&color=8A3B58&bgcolor=FFF5F8&data=${encodeURIComponent(
    data,
  )}`;

const parseEventCode = (data) => {
  if (!data || typeof data !== "string") {
    return null;
  }

  const regex = /(EVT|WED)-[A-Z0-9]{6}/i;
  const match = data.match(regex);
  return match ? match[0].toUpperCase() : null;
};

const getPossibleEventCodes = (input) => {
  if (!input || typeof input !== "string") {
    return [];
  }
  const upper = input.trim().toUpperCase();
  if (!upper) {
    return [];
  }
  if (/^(EVT|WED)-[A-Z0-9]{6}$/.test(upper)) {
    const suffix = upper.slice(-6);
    return [`EVT-${suffix}`, `WED-${suffix}`];
  }
  if (/^[A-Z0-9]{6}$/.test(upper)) {
    return [`EVT-${upper}`, `WED-${upper}`];
  }
  return [upper];
};

const ensureGuestAuth = async () => {
  if (!auth.currentUser) {
    try {
      await signInAnonymously(auth);
    } catch (error) {
      // Common when Anonymous provider is disabled in Firebase Console.
      if (error?.code === "auth/admin-restricted-operation") {
        const wrapped = new Error(
          "Anonymous sign-in is disabled. Enable Anonymous provider in Firebase Authentication.",
        );
        wrapped.code = error.code;
        throw wrapped;
      }
      throw error;
    }
  }
};

const uploadToCloudinary = async (uri) => {
  const formData = new FormData();
  formData.append("file", {
    uri,
    type: "image/jpeg",
    name: `guest-${Date.now()}.jpg`,
  });
  formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);

  const response = await fetch(getCloudinaryUploadUrl(), {
    method: "POST",
    body: formData,
  });

  const result = await response.json();
  if (!response.ok) {
    throw new Error(result?.error?.message || "Cloudinary upload failed.");
  }

  return result.secure_url;
};

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [gallery, setGallery] = useState([]);
  const [authError, setAuthError] = useState("");
  const [showCongrats, setShowCongrats] = useState(false);
  const [congratsMessage, setCongratsMessage] = useState("");
  const [showErrorModal, setShowErrorModal] = useState(false);
  const [errorModalMessage, setErrorModalMessage] = useState("");
  const [isGuestMode, setIsGuestMode] = useState(false);
  const [guestEventCode, setGuestEventCode] = useState(null);
  const [guestAuthUid, setGuestAuthUid] = useState(null);
  const [loading, setLoading] = useState(true);

  // Prevent getting stuck in a loading state (e.g., slow/offline Firestore).
  useEffect(() => {
    if (!loading) {
      return undefined;
    }
    const timeout = setTimeout(() => {
      setLoading(false);
      setAuthError(
        "Loading your account is taking too long. Please check your connection and try again.",
      );
    }, 12000);
    return () => clearTimeout(timeout);
  }, [loading]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      try {
        if (user) {
          if (user.isAnonymous) {
            // Guests use anonymous auth only to satisfy Firestore write rules.
            setGuestAuthUid(user.uid);
            setLoading(false);
            return;
          }
          setGuestAuthUid(null);
          const userRef = doc(db, "users", user.uid);
          // Guard against slow network / offline mode.
          const userDoc = await Promise.race([
            getDoc(userRef),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error("Profile request timed out.")), 10000),
            ),
          ]);
          let userData;

          if (userDoc.exists()) {
            userData = userDoc.data();
          } else {
            // Backfill a profile for older accounts that were created without a user doc.
            userData = {
              fullName: user.displayName || "Event Host",
              email: user.email || "",
              eventType: "General Event",
              eventCode: generateEventCode(),
              isGuest: false,
              createdAt: new Date().toISOString(),
            };
            await Promise.race([
              setDoc(userRef, userData),
              new Promise((_, reject) =>
                setTimeout(() => reject(new Error("Profile creation timed out.")), 10000),
              ),
            ]);
          }

          if (!userData.eventCode) {
            userData = { ...userData, eventCode: generateEventCode() };
            await Promise.race([
              setDoc(userRef, { eventCode: userData.eventCode }, { merge: true }),
              new Promise((_, reject) =>
                setTimeout(() => reject(new Error("Profile update timed out.")), 10000),
              ),
            ]);
          }

          setCurrentUser({ ...user, ...userData });
          setIsGuestMode(Boolean(userData.isGuest));
          setGuestEventCode(userData.eventCode || null);

        } else {
          setCurrentUser(null);
          setGallery([]);
          setIsGuestMode(false);
          setGuestEventCode(null);
          setGuestAuthUid(null);
        }
      } catch (_error) {
        setAuthError(
          _error?.message ||
            "Unable to load your account data. Please check your connection and try again.",
        );
      } finally {
        setLoading(false);
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!currentUser?.uid) {
      return undefined;
    }

    let cancelled = false;
    const galleryRef = collection(db, "users", currentUser.uid, "gallery");

    const loadInitialGallery = async () => {
      try {
        const snapshot = await getDocs(galleryRef);
        if (cancelled) {
          return;
        }
        const galleryData = snapshot.docs
          .map((galleryDoc) => ({
            id: galleryDoc.id,
            ...galleryDoc.data(),
          }))
          .sort((a, b) => {
            const aTime = Date.parse(a.createdAt || 0);
            const bTime = Date.parse(b.createdAt || 0);
            return bTime - aTime;
          });
        setGallery(galleryData);
      } catch (error) {
        if (!cancelled) {
          setAuthError(error?.message || "Unable to load gallery.");
        }
      }
    };

    loadInitialGallery();

    const unsubscribe = onSnapshot(
      galleryRef,
      (snapshot) => {
        const galleryData = snapshot.docs
          .map((galleryDoc) => ({
            id: galleryDoc.id,
            ...galleryDoc.data(),
          }))
          .sort((a, b) => {
            const aTime = Date.parse(a.createdAt || 0);
            const bTime = Date.parse(b.createdAt || 0);
            return bTime - aTime;
          });
        setGallery(galleryData);
      },
      (error) => {
        setAuthError(
          error?.message ||
            "Unable to load gallery updates. Please check Firestore rules.",
        );
      },
    );

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [currentUser?.uid]);

  const eventLink = currentUser?.eventCode
    ? buildEventLink(currentUser.eventCode)
    : "";
  const qrImageUri = eventLink ? buildQrImageUri(eventLink) : null;
  const eventTitle = currentUser?.fullName
    ? `${currentUser.fullName}'s ${currentUser.eventType || "Event"}`
    : "Event";

  const clearError = () => setAuthError("");

  const registerUser = async ({
    fullName,
    eventType,
    email,
    password,
    confirmPassword,
  }) => {
    clearError();
    setLoading(true);

    if (!fullName?.trim()) {
      setAuthError("Please enter the host's full name.");
      setLoading(false);
      return false;
    }
    if (!eventType?.trim()) {
      setAuthError("Please enter the event type.");
      setLoading(false);
      return false;
    }
    if (!email?.trim()) {
      setAuthError("Please enter an email address.");
      setLoading(false);
      return false;
    }
    if (!/\S+@\S+\.\S+/.test(email)) {
      setAuthError("Enter a valid email address.");
      setLoading(false);
      return false;
    }
    if (!password || password.length < 6) {
      setAuthError("Password must be at least 6 characters.");
      setLoading(false);
      return false;
    }
    if (password !== confirmPassword) {
      setAuthError("Passwords do not match.");
      setLoading(false);
      return false;
    }

    try {
      const normalizedEmail = email.trim().toLowerCase();
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        normalizedEmail,
        password,
      );
      const user = userCredential.user;
      const eventCode = generateEventCode();
      await setDoc(doc(db, "users", user.uid), {
        fullName: fullName.trim(),
        eventType: eventType.trim(),
        email: normalizedEmail,
        eventCode,
        isGuest: false,
        createdAt: new Date().toISOString(),
      });
      setCurrentUser({
        ...user,
        fullName: fullName.trim(),
        eventType: eventType.trim(),
        email: normalizedEmail,
        eventCode,
        isGuest: false,
      });
      setGallery([]);
      setShowCongrats(true);
      setCongratsMessage(
        "Your event is ready! Share your QR code and start collecting moments.",
      );
      setIsGuestMode(false);
      setGuestEventCode(null);
      setLoading(false);
      return true;
    } catch (error) {
      let errorMessage = "Registration failed. Please try again.";

      if (error.code === "auth/email-already-in-use") {
        errorMessage =
          "This email is already registered. Please use a different email or try logging in.";
        setErrorModalMessage(errorMessage);
        setShowErrorModal(true);
      } else if (error.code === "auth/weak-password") {
        errorMessage =
          "Password is too weak. Please use at least 6 characters.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Please enter a valid email address.";
      } else {
        errorMessage = error.message;
      }

      setAuthError(errorMessage);
      setLoading(false);
      return false;
    }
  };

  const loginUser = async ({ email, password }) => {
    clearError();
    setLoading(true);
    const normalizedEmail = email?.trim().toLowerCase();
    if (!normalizedEmail) {
      setAuthError("Please enter your email address.");
      setLoading(false);
      return false;
    }
    if (!password) {
      setAuthError("Please enter your password.");
      setLoading(false);
      return false;
    }

    try {
      await signInWithEmailAndPassword(auth, normalizedEmail, password);
      return true;
    } catch (error) {
      let errorMessage =
        "No matching account found. Please register or try again.";
      if (error.code === "auth/user-not-found") {
        errorMessage =
          "No account found with that email. Please register first.";
      } else if (error.code === "auth/wrong-password") {
        errorMessage = "Incorrect password. Please try again.";
      } else if (error.code === "auth/invalid-email") {
        errorMessage = "Please enter a valid email address.";
      } else if (error.code === "auth/invalid-credential") {
        errorMessage = "Incorrect email or password. Please try again.";
      } else if (error.code === "auth/too-many-requests") {
        errorMessage = "Too many attempts. Please wait a bit and try again.";
      }
      setAuthError(errorMessage);
      setLoading(false);
      return false;
    }
  };

  const logout = async () => {
    try {
      await signOut(auth);
      setAuthError("");
    } catch (error) {
      setAuthError("Error logging out.");
    }
  };

  const scanEventCode = async (data) => {
    clearError();
    const eventCode = parseEventCode(data);
    if (!eventCode) {
      return { success: false, message: "The scanned QR code is not valid." };
    }

    try {
      await ensureGuestAuth();
      if (auth.currentUser?.isAnonymous) {
        setGuestAuthUid(auth.currentUser.uid);
      }
      const codes = getPossibleEventCodes(eventCode);
      const usersQuery = query(
        collection(db, "users"),
        where("eventCode", "in", codes),
        limit(1),
      );
      const usersSnapshot = await getDocs(usersQuery);
      const matchedUser = usersSnapshot.docs[0];
      if (!matchedUser) {
        return {
          success: false,
          message: "This QR code does not match an active event.",
        };
      }

      const userData = matchedUser.data();
      setCurrentUser({ uid: matchedUser.id, ...userData });
      setIsGuestMode(true);
      setGuestEventCode(userData.eventCode || eventCode);
      return { success: true, code: userData.eventCode || eventCode };
    } catch (error) {
      if (error?.code === "permission-denied") {
        return {
          success: false,
          message:
            "Scanner blocked by Firestore rules. Deploy Firestore rules and enable Anonymous Auth.",
        };
      }
      return {
        success: false,
        message: error?.message || "Error scanning QR code.",
      };
    }
  };

  const joinGuestEvent = async (eventCode) => {
    clearError();
    if (!eventCode) {
      setAuthError("Unable to find a matching event.");
      return false;
    }

    const normalizedCode = eventCode.toUpperCase();
    try {
      await ensureGuestAuth();
      if (auth.currentUser?.isAnonymous) {
        setGuestAuthUid(auth.currentUser.uid);
      }
      const codes = getPossibleEventCodes(normalizedCode);
      const usersQuery = query(
        collection(db, "users"),
        where("eventCode", "in", codes),
        limit(1),
      );
      const usersSnapshot = await getDocs(usersQuery);
      const matchedUser = usersSnapshot.docs[0];
      if (!matchedUser) {
        setAuthError("Unable to find a matching event.");
        return false;
      }

      const userData = matchedUser.data();
      setCurrentUser({ uid: matchedUser.id, ...userData });
      setIsGuestMode(true);
      setGuestEventCode(userData.eventCode || normalizedCode);
      return true;
    } catch (error) {
      if (error?.code === "permission-denied") {
        setAuthError(
          "Joining blocked by Firestore rules. Deploy Firestore rules and enable Anonymous Auth.",
        );
      } else {
        setAuthError(error?.message || "Error joining event.");
      }
      return false;
    }
  };

  const addGuestPhoto = async (uri) => {
    if (!uri || !currentUser) {
      return { ok: false, error: "Missing photo or event context." };
    }

    try {
      if (isGuestMode && auth.currentUser?.isAnonymous) {
        const guestUid = auth.currentUser.uid;
        const guestPhotosQuery = query(
          collection(db, "users", currentUser.uid, "gallery"),
          where("uploadedBy", "==", guestUid),
        );
        const guestPhotosSnapshot = await getDocs(guestPhotosQuery);
        if (guestPhotosSnapshot.size >= GUEST_PHOTO_LIMIT) {
          const limitMessage = `You've reached the ${GUEST_PHOTO_LIMIT} photo limit for this event.`;
          setAuthError(limitMessage);
          return { ok: false, error: limitMessage };
        }
      }

      if (!isCloudinaryConfigured()) {
        setAuthError(
          "Cloudinary is not configured yet. Please set cloud name and upload preset.",
        );
        return {
          ok: false,
          error:
            "Cloudinary is not configured yet. Please set cloud name and upload preset.",
        };
      }
      const uploadedUrl = await uploadToCloudinary(uri);

      const newPhoto = {
        uri: uploadedUrl,
        uploader: isGuestMode ? "Guest" : "Host",
        uploadedBy:
          isGuestMode && auth.currentUser?.isAnonymous
            ? auth.currentUser.uid
            : currentUser.uid,
        createdAt: new Date().toISOString(),
      };

      const docRef = await addDoc(
        collection(db, "users", currentUser.uid, "gallery"),
        newPhoto,
      );

      setGallery((prev) => {
        const optimisticPhoto = { id: docRef.id, ...newPhoto };
        if (prev.some((photo) => photo.id === docRef.id)) {
          return prev;
        }
        return [optimisticPhoto, ...prev].sort((a, b) => {
          const aTime = Date.parse(a.createdAt || 0);
          const bTime = Date.parse(b.createdAt || 0);
          return bTime - aTime;
        });
      });

      return { ok: true, uri: uploadedUrl, photoId: docRef.id };
    } catch (error) {
      if (error?.code === "permission-denied") {
        const message =
          "Upload blocked by Firestore rules. Deploy the new Firestore rules and enable Anonymous Auth.";
        setAuthError(message);
        return { ok: false, error: message };
      } else {
        const message = error?.message || "Photo upload failed. Please try again.";
        setAuthError(message);
        return { ok: false, error: message };
      }
      // (unreachable) but keep for safety
      // return { ok: false, error: "Photo upload failed." };
    }
  };

  const myGallery = useMemo(() => {
    if (!isGuestMode) {
      return [];
    }
    const activeGuestUid = guestAuthUid || auth.currentUser?.uid;
    if (!activeGuestUid) {
      return [];
    }
    return gallery.filter((photo) => photo.uploadedBy === activeGuestUid);
  }, [gallery, guestAuthUid, isGuestMode]);

  const guestShotsUsed = myGallery.length;

  const guestShotsRemaining = useMemo(() => {
    if (!isGuestMode) {
      return GUEST_PHOTO_LIMIT;
    }
    return Math.max(0, GUEST_PHOTO_LIMIT - guestShotsUsed);
  }, [isGuestMode, guestShotsUsed]);

  const guestPhotoLimitReached = isGuestMode && guestShotsUsed >= GUEST_PHOTO_LIMIT;

  const value = useMemo(
    () => ({
      currentUser,
      gallery,
      myGallery,
      guestPhotoLimit: GUEST_PHOTO_LIMIT,
      guestShotsUsed,
      guestShotsRemaining,
      guestPhotoLimitReached,
      authError,
      showCongrats,
      congratsMessage,
      isGuestMode,
      guestEventCode,
      guestAuthUid,
      eventLink,
      qrImageUri,
      eventTitle,
      loading,
      registerUser,
      loginUser,
      logout,
      scanEventCode,
      joinGuestEvent,
      addGuestPhoto,
      clearError,
      dismissCongrats: () => setShowCongrats(false),
      showErrorModal,
      errorModalMessage,
      dismissErrorModal: () => setShowErrorModal(false),
    }),
    [
      currentUser,
      gallery,
      myGallery,
      guestShotsUsed,
      guestShotsRemaining,
      guestPhotoLimitReached,
      authError,
      showCongrats,
      congratsMessage,
      isGuestMode,
      guestEventCode,
      guestAuthUid,
      eventLink,
      qrImageUri,
      eventTitle,
      loading,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
