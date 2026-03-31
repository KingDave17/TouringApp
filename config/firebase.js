// config/firebase.js
import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth'; // For User Login
import { getFirestore } from 'firebase/firestore'; // For the Database

// PASTE YOUR CONFIG FROM THE BROWSER HERE
const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY || "", 
  authDomain: "tourismapp-4d69d.firebaseapp.com",
  projectId: "tourismapp-4d69d",
  storageBucket: "tourismapp-4d69d.firebasestorage.app",
  messagingSenderId: "976057628246",
  appId: "1:976057628246:web:a6aa6cbb3043b27294edf7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Export the tools so we can use them in other files
export const auth = getAuth(app);
export const db = getFirestore(app);