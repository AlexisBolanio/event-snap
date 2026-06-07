import AsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp } from "firebase/app";
import { getReactNativePersistence, initializeAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  /* iyong config */
};

const app = initializeApp(firebaseConfig);

const persistence = getReactNativePersistence(AsyncStorage);

export const auth = initializeAuth(app, { persistence });
export const db = getFirestore(app);
export const storage = getStorage(app);
