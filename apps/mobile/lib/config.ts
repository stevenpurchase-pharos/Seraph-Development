import Constants from "expo-constants";
import { Platform } from "react-native";

const devHost =
  Constants.expoConfig?.hostUri?.split(":").shift() ?? "localhost";

// Browser (Expo web at :8081) must call localhost:3000 on the same machine.
// Physical devices use the LAN IP from .env.
export const API_URL =
  Platform.OS === "web"
    ? "http://localhost:3000"
    : (process.env.EXPO_PUBLIC_API_URL ?? `http://${devHost}:3000`);
