import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useAuth } from "../context/AuthContext";

export const LoginView = () => {
  const router = useRouter();
  const {
    registerUser,
    loginUser,
    authError,
    showCongrats,
    congratsMessage,
    dismissCongrats,
    showErrorModal,
    errorModalMessage,
    dismissErrorModal,
    clearError,
    currentUser,
    isGuestMode,
  } = useAuth();

  const [isLogin, setIsLogin] = useState(true);
  const [fullName, setFullName] = useState("");
  const [eventType, setEventType] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const scaleAnim = useRef(new Animated.Value(0.95)).current;
  const opacityAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(scaleAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 450,
        useNativeDriver: true,
      }),
    ]).start();
  }, [scaleAnim, opacityAnim]);

  useEffect(() => {
    if (currentUser && !isGuestMode) {
      router.replace("/dashboard");
    }
  }, [currentUser, isGuestMode, router]);

  useEffect(() => {
    if (showCongrats) {
      const timer = setTimeout(() => {
        dismissCongrats();
        router.replace("/dashboard");
      }, 3000);
      return () => clearTimeout(timer);
    }
    return undefined;
  }, [showCongrats, dismissCongrats, router]);

  const handleAuth = async () => {
    clearError();

    if (isLogin) {
      const success = await loginUser({ email, password });
      if (success) {
        router.replace("/dashboard");
      }
      return;
    }

    const success = await registerUser({
      fullName,
      eventType,
      email,
      password,
      confirmPassword,
    });

    if (success) {
      setFullName("");
      setEventType("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <Animated.View
        style={[
          styles.card,
          { transform: [{ scale: scaleAnim }], opacity: opacityAnim },
        ]}
      >
        <View style={styles.logoHeader}>
          <Image
            source={require("../../assets/images/event-snap-logo-nobg.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          <Text style={styles.logoText}>Event Snap</Text>
        </View>
        <Text style={styles.title}>
          {isLogin ? "" : "Start Your Event Space"}
        </Text>
        <Text style={styles.subtitle}>
          {isLogin
            ? "Welcome back — manage your event gallery in one place."
            : "Create your host account and launch your event experience."}
        </Text>

        {!isLogin && (
          <TextInput
            style={styles.input}
            placeholder="Host Name"
            placeholderTextColor="#7b7ec0"
            value={fullName}
            onChangeText={setFullName}
          />
        )}
        {!isLogin && (
          <TextInput
            style={styles.input}
            placeholder="Event Type (Birthday, Seminar, Reunion...)"
            placeholderTextColor="#7b7ec0"
            value={eventType}
            onChangeText={setEventType}
          />
        )}

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#7b7ec0"
          keyboardType="email-address"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Password"
            placeholderTextColor="#7b7ec0"
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
          />
          <TouchableOpacity
            style={styles.eyeIcon}
            onPress={() => setShowPassword(!showPassword)}
          >
            <Ionicons
              name={showPassword ? "eye-off" : "eye"}
              size={20}
              color="#6a6dd8"
            />
          </TouchableOpacity>
        </View>

        {!isLogin && (
          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Confirm Password"
              placeholderTextColor="#7b7ec0"
              secureTextEntry={!showConfirmPassword}
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
            <TouchableOpacity
              style={styles.eyeIcon}
              onPress={() => setShowConfirmPassword(!showConfirmPassword)}
            >
              <Ionicons
                name={showConfirmPassword ? "eye-off" : "eye"}
                size={20}
                color="#6a6dd8"
              />
            </TouchableOpacity>
          </View>
        )}

        {authError ? <Text style={styles.errorText}>{authError}</Text> : null}

        <TouchableOpacity style={styles.button} onPress={handleAuth}>
          <Text style={styles.buttonText}>
            {isLogin ? "LOGIN" : "CREATE ACCOUNT"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.toggleButton}
          onPress={() => {
            setIsLogin(!isLogin);
            clearError();
          }}
        >
          <Text style={styles.toggleText}>
            {isLogin
              ? "No account yet? Create an event host account"
              : "Already have an account? Login here"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.scanButton}
          onPress={() => {
            clearError();
            router.push("/scan");
          }}
        >
          <Text style={styles.scanButtonText}>Guest? Scan event QR</Text>
        </TouchableOpacity>
      </Animated.View>

      <Animated.View
        pointerEvents={showCongrats ? "auto" : "none"}
        style={[
          styles.congratsOverlay,
          {
            opacity: showCongrats ? 1 : 0,
            transform: [{ scale: showCongrats ? 1 : 0.8 }],
          },
        ]}
      >
        <View style={styles.congratsCard}>
          <Text style={styles.congratsTitle}>Successfully Registered!</Text>
          <Text style={styles.congratsText}>{congratsMessage}</Text>
          <TouchableOpacity
            style={styles.closeButton}
            onPress={dismissCongrats}
          >
            <Text style={styles.closeButtonText}>Continue to Dashboard</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>

      <Animated.View
        pointerEvents={showErrorModal ? "auto" : "none"}
        style={[
          styles.errorOverlay,
          {
            opacity: showErrorModal ? 1 : 0,
            transform: [{ scale: showErrorModal ? 1 : 0.8 }],
          },
        ]}
      >
        <View style={styles.errorCard}>
          <Text style={styles.errorTitle}>Registration Error</Text>
          <Text style={styles.errorEmoji}>⚠️</Text>
          <Text style={styles.errorText}>{errorModalMessage}</Text>
          <TouchableOpacity
            style={styles.errorCloseButton}
            onPress={() => {
              dismissErrorModal();
              clearError();
            }}
          >
            <Text style={styles.errorCloseButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      </Animated.View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    minHeight: "100%",
    backgroundColor: "#f4f5ff",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 32,
    paddingHorizontal: 18,
  },
  card: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: "rgba(255,255,255,0.96)",
    padding: 28,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: "#e6e7ff",
    shadowColor: "#a5a9d8",
    shadowOpacity: 0.18,
    shadowRadius: 20,
  },
  logoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 10,
    gap: 12,
    justifyContent: "center",
    alignSelf: "center",
  },
  logo: {
    width: 50,
    height: 50,
  },
  logoText: {
    fontSize: 24,
    fontWeight: "800",
    color: "#3f3d8f",
    marginTop: 10,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: "#3f3d8f",
    textAlign: "center",
    marginBottom: 10,
    minHeight: 22,
  },
  subtitle: {
    fontSize: 15,
    color: "#555780",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 22,
  },
  input: {
    height: 54,
    backgroundColor: "#f8f8ff",
    borderRadius: 16,
    paddingHorizontal: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#dddff8",
    color: "#32345f",
    width: "100%",
  },
  inputContainer: {
    position: "relative",
    marginBottom: 16,
    width: "100%",
  },
  eyeIcon: {
    position: "absolute",
    right: 18,
    top: 17,
    padding: 2,
  },
  button: {
    backgroundColor: "#6a6dd8",
    height: 54,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
    marginBottom: 12,
    width: "100%",
  },
  buttonText: {
    color: "#fff",
    fontWeight: "700",
    letterSpacing: 1,
  },
  toggleButton: {
    alignSelf: "center",
    paddingVertical: 8,
  },
  toggleText: {
    textAlign: "center",
    color: "#585cb0",
    fontSize: 14,
  },
  scanButton: {
    marginTop: 16,
    paddingVertical: 14,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#6a6dd8",
    alignItems: "center",
    width: "100%",
  },
  scanButtonText: {
    color: "#6a6dd8",
    fontWeight: "700",
  },
  errorText: {
    color: "#b41e48",
    textAlign: "center",
    marginBottom: 12,
    fontWeight: "600",
  },
  congratsOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(236, 238, 255, 0.96)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  congratsCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 28,
    alignItems: "center",
    shadowColor: "#d27a9c",
    shadowOpacity: 0.24,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
  },
  congratsTitle: {
    fontSize: 26,
    fontWeight: "800",
    color: "#4c4fa3",
    textAlign: "center",
    marginBottom: 8,
    lineHeight: 34,
  },
  congratsText: {
    textAlign: "center",
    color: "#5a5c85",
    fontSize: 16,
    marginBottom: 26,
    lineHeight: 24,
  },
  closeButton: {
    backgroundColor: "#6a6dd8",
    paddingVertical: 14,
    paddingHorizontal: 38,
    borderRadius: 18,
  },
  closeButtonText: {
    color: "#fff",
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  errorOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(244, 233, 240, 0.96)",
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  errorCard: {
    width: "100%",
    maxWidth: 380,
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 28,
    alignItems: "center",
    shadowColor: "#d27a9c",
    shadowOpacity: 0.24,
    shadowRadius: 22,
    shadowOffset: { width: 0, height: 12 },
  },
  errorTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#b41e48",
    textAlign: "center",
    marginBottom: 8,
    lineHeight: 32,
  },
  errorEmoji: {
    fontSize: 28,
    marginBottom: 14,
  },
  errorText: {
    textAlign: "center",
    color: "#7a4a67",
    fontSize: 16,
    marginBottom: 26,
    lineHeight: 24,
  },
  errorCloseButton: {
    backgroundColor: "#b41e48",
    paddingVertical: 14,
    paddingHorizontal: 38,
    borderRadius: 18,
  },
  errorCloseButtonText: {
    color: "#fff",
    fontWeight: "700",
    letterSpacing: 0.6,
  },
});
