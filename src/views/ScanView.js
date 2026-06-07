import { Camera, CameraView } from "expo-camera";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from "react-native";
import { useAuth } from "../context/AuthContext";

export const ScanView = () => {
  const router = useRouter();
  const { scanEventCode, joinGuestEvent, clearError, authError } = useAuth();
  const [permission, setPermission] = useState(null);
  const [scanned, setScanned] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [message, setMessage] = useState(
    "Point your camera at the event QR code.",
  );

  useEffect(() => {
    Camera.requestCameraPermissionsAsync().then(({ status }) => {
      setPermission(status === "granted");
    });
  }, []);

  const normalizeEventCode = (value) => {
    const sanitized = value.trim().toUpperCase();
    if (!sanitized) {
      return "";
    }
    if (/^EVT-[A-Z0-9]{6}$/.test(sanitized)) {
      return sanitized;
    }
    if (/^[A-Z0-9]{6}$/.test(sanitized)) {
      return `EVT-${sanitized}`;
    }
    return sanitized;
  };

  const handleBarCodeScanned = async ({ data }) => {
    if (scanned) {
      return;
    }

    setScanned(true);
    const result = await scanEventCode(data);
    setMessage(result.message || "Event found! Opening guest camera...");

    if (result.success) {
      setTimeout(() => {
        router.replace(`/guest?eventCode=${encodeURIComponent(result.code)}`);
      }, 1100);
    } else {
      setTimeout(() => {
        setScanned(false);
        setMessage("Point your camera at the event QR code.");
      }, 2200);
    }
  };

  const handleJoinWithCode = async () => {
    clearError();
    const code = normalizeEventCode(manualCode);
    if (!code) {
      setMessage("Please enter an event code.");
      return;
    }

    const success = await joinGuestEvent(code);
    if (success) {
      router.replace(`/guest?eventCode=${encodeURIComponent(code)}`);
    } else {
      setMessage("Event code not found. Please check and try again.");
    }
  };

  if (permission === null) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Preparing the scanner...</Text>
      </View>
    );
  }

  if (permission === false) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>
          Camera access is needed to scan event QR codes.
        </Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() =>
            Camera.requestCameraPermissionsAsync().then(({ status }) =>
              setPermission(status === "granted"),
            )
          }
        >
          <Text style={styles.retryButtonText}>Enable Camera</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.cameraWrap}>
        <CameraView
          style={styles.camera}
          onBarcodeScanned={handleBarCodeScanned}
          barcodeScannerSettings={{
            barcodeTypes: ["qr"],
          }}
        />
        <View style={styles.overlay}>
          <Text style={styles.message}>{message}</Text>
        </View>
      </View>
      <View style={styles.promptCard}>
        <Text style={styles.promptTitle}>Guest QR Scanner</Text>
        <Text style={styles.promptText}>
          Scan the event QR and the camera will open for capturing moments.
        </Text>
        <Text style={styles.promptText}>Or type the event code manually:</Text>
        <TextInput
          style={styles.codeInput}
          value={manualCode}
          onChangeText={setManualCode}
          autoCapitalize="characters"
          placeholder="EVT-XXXXXX"
          placeholderTextColor="#8d8fbf"
        />
        {authError ? <Text style={styles.errorText}>{authError}</Text> : null}
        <TouchableOpacity style={styles.joinButton} onPress={handleJoinWithCode}>
          <Text style={styles.joinButtonText}>Join with Code</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.cancelButton}
          onPress={() => router.replace("/")}
        >
          <Text style={styles.cancelButtonText}>Back to Home</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f5ff",
  },
  camera: {
    flex: 1,
  },
  cameraWrap: {
    flex: 1,
    position: "relative",
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: "flex-end",
    padding: 20,
    backgroundColor: "rgba(0,0,0,0.18)",
  },
  message: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
    padding: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 16,
  },
  promptCard: {
    padding: 22,
    backgroundColor: "#ffffff",
    borderRadius: 28,
    margin: 18,
    borderWidth: 1,
    borderColor: "#e5e7ff",
    shadowColor: "#a5a9d8",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  promptTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: "#3f3d8f",
    marginBottom: 10,
  },
  promptText: {
    color: "#555780",
    lineHeight: 22,
    marginBottom: 12,
  },
  codeInput: {
    borderWidth: 1,
    borderColor: "#d8daf8",
    backgroundColor: "#f8f8ff",
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: "#3f3d8f",
    marginBottom: 12,
  },
  joinButton: {
    backgroundColor: "#7a7dc5",
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: "center",
    marginBottom: 12,
  },
  joinButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  errorText: {
    color: "#b3476b",
    marginBottom: 10,
    textAlign: "center",
  },
  cancelButton: {
    backgroundColor: "#6a6dd8",
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: "center",
  },
  cancelButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#f4f5ff",
    padding: 24,
  },
  loadingText: {
    color: "#555780",
    fontSize: 16,
    textAlign: "center",
    lineHeight: 22,
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: "#6a6dd8",
    paddingVertical: 14,
    paddingHorizontal: 28,
    borderRadius: 18,
  },
  retryButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
});
