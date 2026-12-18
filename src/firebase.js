import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyCTxJDh0Y4ldSrzHZ8mX-VI4dSfbvCBLF8",
  authDomain: "polished-by-camile.firebaseapp.com",
  projectId: "polished-by-camile",
  storageBucket: "polished-by-camile.firebasestorage.app",
  messagingSenderId: "618305915696",
  appId: "1:618305915696:web:d273d2e43f056e979b56f5",
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
export const auth = getAuth(app);
export const storage = getStorage(app);
