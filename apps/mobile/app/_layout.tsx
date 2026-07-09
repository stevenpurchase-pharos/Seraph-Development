import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { AuthProvider } from "@/context/AuthContext";

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: "#1a2332" },
          headerTintColor: "#e8edf4",
          headerTitleStyle: { fontWeight: "600" },
          contentStyle: { backgroundColor: "#0f1419" },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ title: "Sign in" }} />
        <Stack.Screen name="home" options={{ title: "Pharos Fire Doors" }} />
        <Stack.Screen name="identify" options={{ title: "Identify door" }} />
        <Stack.Screen name="inspect/[doorId]" options={{ title: "Inspection" }} />
      </Stack>
    </AuthProvider>
  );
}
