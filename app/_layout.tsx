import {
  DarkTheme,
  DefaultTheme,
  ThemeProvider,
} from "@react-navigation/native";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { GuestSessionGuard } from "../src/components/GuestSessionGuard";
import { AuthProvider } from "../src/context/AuthContext";

export const unstable_settings = {
  // initialRouteName: "index",
};

export default function RootLayout() {
  const colorScheme = useColorScheme();

  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AuthProvider>
        <GuestSessionGuard />
        <Stack />
      </AuthProvider>
      <StatusBar style="auto" />
    </ThemeProvider>
  );
}
