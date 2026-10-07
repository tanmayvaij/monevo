import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { getAnalytics, isSupported } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyDjCaI1Xf3TnA7cY0PinJsPe5az2sabXFE",
  authDomain: "project-e0840a4c-fbad-452d-904.firebaseapp.com",
  projectId: "project-e0840a4c-fbad-452d-904",
  storageBucket: "project-e0840a4c-fbad-452d-904.firebasestorage.app",
  messagingSenderId: "495375727713",
  appId: "1:495375727713:web:0edb2549e150e11aa17e20",
  measurementId: "G-KY8VY0TNZP"
};

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

// Initialize Analytics conditionally since it only works in browser
let analytics = null;
if (typeof window !== "undefined") {
  isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  });
}

export { app, auth, googleProvider };
