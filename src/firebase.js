import AsyncStorage from "@react-native-async-storage/async-storage";
import { initializeApp } from "firebase/app";
import { getReactNativePersistence, initializeAuth } from "firebase/auth";
import { initializeFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCpgsfJ_bQ7tidRH6CAM0kEfhjSiu_gX2Q",
  authDomain: "wedsnap-b9fdb.firebaseapp.com",
  projectId: "wedsnap-b9fdb",
  storageBucket: "wedsnap-b9fdb.appspot.com",
  messagingSenderId: "1027382080969",
  appId: "1:1027382080969:web:86898bbf0855f0a64be418",
  measurementId: "G-1DCJEQMS9F",
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});
export const db = initializeFirestore(app, {
  experimentalAutoDetectLongPolling: true,
  useFetchStreams: false,
});
export const storage = getStorage(app);
