import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCHI_msypAYZKqTxT0n629sBiAKUhokZ3M",
  authDomain: "medical-coding-app.firebaseapp.com",
  projectId: "medical-coding-app",
  storageBucket: "medical-coding-app.firebasestorage.app",
  messagingSenderId: "1029424333685",
  appId: "1:1029424333685:web:e96d8e3e1eb45375ed493c",
  measurementId: "G-ESDH8GYV3P",
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
export default app;
