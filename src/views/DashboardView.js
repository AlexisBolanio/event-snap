import { Ionicons } from "@expo/vector-icons";
import * as FileSystem from "expo-file-system/legacy";
import { Image as ExpoImage } from "expo-image";
import * as MediaLibrary from "expo-media-library";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useAuth } from "../context/AuthContext";
import {
  downloadPhotoToGallery,
  downloadPhotosToGallery,
  normalizeImageUri,
} from "../utils/photoDownload";

export const DashboardView = () => {
  const router = useRouter();
  const { width: windowWidth } = useWindowDimensions();
  const {
    currentUser,
    eventLink,
    qrImageUri,
    gallery,
    logout,
    loading,
    authError,
  } = useAuth();
  const hasQrCode = Boolean(qrImageUri);
  const eventType = currentUser?.eventType || "General Event";
  const hostName = currentUser?.fullName || "Event Host";
  const [imageErrors, setImageErrors] = useState({});
  const [viewerUri, setViewerUri] = useState(null);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [downloadingViewer, setDownloadingViewer] = useState(false);
  // Keep 2-per-row inside the gallery card.
  const pagePadding = 25 * 2; // styles.container paddingHorizontal
  const cardPadding = 28 * 2; // styles.galleryCard padding
  const gridGap = 10; // styles.photosGrid gap
  const availableGridWidth = Math.max(
    0,
    windowWidth - pagePadding - cardPadding,
  );
  const thumbSize = Math.max(
    92,
    Math.floor((availableGridWidth - gridGap) / 2),
  );

  const downloadQRCode = async () => {
    if (!qrImageUri) {
      Alert.alert("Error", "QR code not available for download.");
      return;
    }

    try {
      const { status } = await MediaLibrary.requestPermissionsAsync();
      if (status !== "granted") {
        Alert.alert(
          "Permission Required",
          "Please allow photo library access to save the QR code.",
        );
        return;
      }

      const filename = `event-qr-${currentUser?.eventCode || Date.now()}.png`;
      const localUri = `${FileSystem.cacheDirectory}${filename}`;

      await FileSystem.downloadAsync(qrImageUri, localUri);
      await MediaLibrary.saveToLibraryAsync(localUri);

      Alert.alert("Saved", "QR code saved to your gallery.");
    } catch (_error) {
      Alert.alert("Error", "Unable to save QR code. Please try again.");
    }
  };

  const downloadAllPhotos = async () => {
    if (!gallery.length || downloadingAll) {
      return;
    }

    setDownloadingAll(true);
    try {
      const result = await downloadPhotosToGallery(
        gallery,
        `event-${currentUser?.eventCode || "photos"}`,
      );
      if (result.ok) {
        Alert.alert(
          "Saved",
          result.message ||
            `${result.saved} of ${result.total} photos saved to your gallery.`,
        );
      } else {
        Alert.alert("Error", result.error || "Unable to save photos.");
      }
    } finally {
      setDownloadingAll(false);
    }
  };

  const downloadViewerPhoto = async () => {
    if (!viewerUri || downloadingViewer) {
      return;
    }

    setDownloadingViewer(true);
    try {
      const result = await downloadPhotoToGallery(
        viewerUri,
        `event-${currentUser?.eventCode || "photo"}`,
      );
      if (result.ok) {
        Alert.alert(
          "Saved",
          result.message || "Photo saved to your gallery.",
        );
      } else {
        Alert.alert("Error", result.error || "Unable to save photo.");
      }
    } finally {
      setDownloadingViewer(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>Loading your account...</Text>
        <Text style={styles.emptyText}>
          Please wait while we prepare your event dashboard.
        </Text>
      </View>
    );
  }

  if (!currentUser) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyTitle}>Your event account is waiting.</Text>
        <Text style={styles.emptyText}>
          Please sign in or register to access your event dashboard.
        </Text>
        <TouchableOpacity
          style={styles.mainButton}
          onPress={() => router.replace("/")}
        >
          <Text style={styles.mainButtonText}>Go to Login</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.logoHeader}>
        <Image
          source={require("../../assets/images/event-snap-logo-nobg.png")}
          style={styles.headerLogo}
          resizeMode="contain"
        />
        <Text style={styles.headerLogoText}>Event Snap</Text>
      </View>
      <View style={styles.headerCard}>
        <Text style={styles.title}>Welcome to your event dashboard</Text>
        <Text style={styles.subtitle}>
          Share the QR below with guests and collect every moment together.
        </Text>
      </View>

      <View style={styles.eventCard}>
        <Text style={styles.sectionLabel}>Event</Text>
        <Text style={styles.eventTitle}>{eventType}</Text>
        <Text style={styles.eventMeta}>Host: {hostName}</Text>
        <Text style={styles.eventCode}>Code: {currentUser.eventCode}</Text>

        {hasQrCode ? (
          <View style={styles.qrContainer}>
            <ExpoImage source={{ uri: qrImageUri }} style={styles.qrImage} />
            <TouchableOpacity
              style={styles.downloadButton}
              onPress={downloadQRCode}
            >
              <Ionicons name="download-outline" size={20} color="#fff" />
              <Text style={styles.downloadButtonText}>
                Download this QR and share it to your friends.
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.qrPlaceholder}>
            <Text style={styles.qrPlaceholderText}>
              QR code will appear here once your event is created.
            </Text>
          </View>
        )}

        <Text style={styles.eventLink}>{eventLink}</Text>

        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.actionButton}
            onPress={() => router.push("/scan")}
          >
            <Text style={styles.actionButtonText}>Scan as Guest</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.actionButtonOutline}
            onPress={() =>
              router.push(
                `/guest?eventCode=${encodeURIComponent(currentUser.eventCode)}`,
              )
            }
          >
            <Text style={styles.actionButtonOutlineText}>
              Open Guest Camera
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.galleryCard}>
        <View style={styles.galleryHeaderRow}>
          <Text style={styles.sectionLabel}>Event Gallery</Text>
          <Text style={styles.galleryCount}>
            Total images: {gallery.length}
          </Text>
        </View>
        {gallery.length > 0 ? (
          <TouchableOpacity
            style={[
              styles.downloadAllButton,
              downloadingAll && styles.downloadAllButtonDisabled,
            ]}
            onPress={downloadAllPhotos}
            disabled={downloadingAll}
          >
            <Ionicons
              name={downloadingAll ? "hourglass-outline" : "download-outline"}
              size={20}
              color="#fff"
            />
            <Text style={styles.downloadAllButtonText}>
              {downloadingAll ? "Saving..." : "Download all"}
            </Text>
          </TouchableOpacity>
        ) : null}
        <Text style={styles.gallerySubtitle}>
          New photos uploaded by guests appear here instantly.
        </Text>
        {authError ? (
          <Text style={styles.galleryError}>{authError}</Text>
        ) : null}

        {gallery.length === 0 ? (
          <View style={styles.galleryEmpty}>
            <Text style={styles.galleryEmptyText}>
              No moments yet — invite your guests with the QR code above.
            </Text>
          </View>
        ) : (
          <View style={styles.photosGrid}>
            {gallery.map((photo) => {
              const normalized = normalizeImageUri(photo.uri);
              return (
                <Pressable
                  key={photo.id}
                  onPress={() => {
                    if (normalized) {
                      setViewerUri(normalized);
                    }
                  }}
                >
                  <ExpoImage
                    source={{ uri: normalized }}
                    style={[
                      styles.photoThumb,
                      { width: thumbSize, height: thumbSize },
                    ]}
                    contentFit="cover"
                    onError={() => {
                      setImageErrors((prev) => ({
                        ...prev,
                        [photo.id]: true,
                      }));
                    }}
                  />
                </Pressable>
              );
            })}
            {Object.keys(imageErrors).length ? (
              <Text style={styles.galleryError}>
                Some images failed to load: {Object.keys(imageErrors).length}
              </Text>
            ) : null}
          </View>
        )}
      </View>

      <TouchableOpacity style={styles.logoutButton} onPress={logout}>
        <Text style={styles.logoutButtonText}>Logout</Text>
      </TouchableOpacity>

      <Modal
        visible={Boolean(viewerUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setViewerUri(null)}
      >
        <Pressable
          style={styles.viewerBackdrop}
          onPress={() => setViewerUri(null)}
        >
          {viewerUri ? (
            <ExpoImage
              source={{ uri: viewerUri }}
              style={styles.viewerImage}
              contentFit="contain"
            />
          ) : null}
          <View style={styles.viewerActions}>
            <TouchableOpacity
              style={[
                styles.viewerDownloadButton,
                downloadingViewer && styles.viewerDownloadButtonDisabled,
              ]}
              onPress={downloadViewerPhoto}
              disabled={downloadingViewer}
            >
              <Ionicons
                name={downloadingViewer ? "hourglass-outline" : "download-outline"}
                size={24}
                color="#fff"
              />
            </TouchableOpacity>
            <Text style={styles.viewerHintText}>Tap outside to close</Text>
          </View>
        </Pressable>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 20,
    paddingBottom: 40,
    backgroundColor: "#f4f5ff",
  },
  logoHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
    gap: 10,
    paddingHorizontal: 10,
    justifyContent: "center",
    alignSelf: "center",
  },
  headerLogo: {
    width: 60,
    height: 60,
  },
  headerLogoText: {
    fontSize: 22,
    fontWeight: "800",
    color: "#3f3d8f",
    marginTop: 12,
  },
  headerCard: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 24,
    padding: 24,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#e1e3ff",
    shadowColor: "#a5a9d8",
    shadowOpacity: 0.18,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 10 },
  },
  title: {
    fontSize: 27,
    fontWeight: "800",
    color: "#3f3d8f",
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 16,
    color: "#555780",
    lineHeight: 24,
  },
  eventCard: {
    backgroundColor: "#fff",
    borderRadius: 28,
    padding: 22,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#e6e7ff",
  },
  sectionLabel: {
    color: "#7a7dc5",
    fontWeight: "700",
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  eventTitle: {
    fontSize: 22,
    fontWeight: "700",
    color: "#4c4fa3",
    marginBottom: 6,
  },
  eventCode: {
    color: "#66689a",
    marginBottom: 18,
  },
  eventMeta: {
    color: "#66689a",
    marginBottom: 6,
  },
  qrContainer: {
    alignItems: "center",
    marginBottom: 12,
  },
  qrImage: {
    width: 220,
    height: 220,
    borderRadius: 24,
    marginBottom: 10,
  },
  downloadButton: {
    backgroundColor: "#6a6dd8",
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    marginBottom: 16,
    alignSelf: "stretch",
  },
  downloadButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
    textAlign: "center",
  },
  qrPlaceholder: {
    width: 220,
    height: 220,
    borderRadius: 24,
    backgroundColor: "#eceeff",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  qrPlaceholderText: {
    color: "#7477b3",
    textAlign: "center",
    paddingHorizontal: 14,
  },
  eventLink: {
    color: "#595b86",
    textAlign: "center",
    marginBottom: 18,
  },
  actionRow: {
    flexDirection: "row",
    gap: 12,
    justifyContent: "space-between",
    flexWrap: "wrap",
  },
  actionButton: {
    flex: 1,
    backgroundColor: "#6a6dd8",
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 10,
  },
  actionButtonText: {
    color: "white",
    fontWeight: "700",
  },
  actionButtonOutline: {
    flex: 1,
    borderWidth: 1,
    borderColor: "#6a6dd8",
    borderRadius: 18,
    paddingVertical: 14,
    alignItems: "center",
    marginBottom: 10,
  },
  actionButtonOutlineText: {
    color: "#6a6dd8",
    fontWeight: "700",
  },
  galleryCard: {
    backgroundColor: "rgba(255,255,255,0.96)",
    borderRadius: 28,
    padding: 22,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: "#e6e7ff",
  },
  gallerySubtitle: {
    color: "#5d5f8e",
    marginBottom: 16,
    lineHeight: 22,
  },
  galleryHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    gap: 12,
  },
  galleryCount: {
    color: "#8b8ec0",
    fontWeight: "700",
    fontSize: 12,
  },
  downloadAllButton: {
    backgroundColor: "#6a6dd8",
    borderRadius: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    marginBottom: 14,
    marginTop: 4,
    alignSelf: "stretch",
  },
  downloadAllButtonDisabled: {
    backgroundColor: "#b8baf0",
  },
  downloadAllButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 14,
  },
  galleryError: {
    color: "#b3476b",
    marginBottom: 12,
    fontWeight: "600",
  },
  galleryEmpty: {
    backgroundColor: "#eef0ff",
    borderRadius: 18,
    padding: 16,
  },
  galleryEmptyText: {
    color: "#4e5090",
    textAlign: "center",
  },
  photosGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    justifyContent: "space-between",
    width: "100%",
  },
  photoThumb: {
    borderRadius: 0,
    marginBottom: 10,
    backgroundColor: "#eef0ff",
    borderWidth: 1,
    borderColor: "#d8daf8",
  },
  viewerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
  },
  viewerImage: {
    width: "100%",
    height: "100%",
  },
  viewerActions: {
    position: "absolute",
    bottom: 32,
    left: 18,
    right: 18,
    alignItems: "center",
    gap: 12,
  },
  viewerDownloadButton: {
    backgroundColor: "#6a6dd8",
    borderRadius: 22,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  viewerDownloadButtonDisabled: {
    backgroundColor: "#8b8ec0",
  },
  viewerHintText: {
    color: "rgba(255,255,255,0.8)",
    fontWeight: "700",
  },
  logoutButton: {
    backgroundColor: "#4c4fa3",
    borderRadius: 18,
    paddingVertical: 16,
    alignItems: "center",
    marginTop: 8,
  },
  logoutButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
  emptyContainer: {
    flex: 1,
    backgroundColor: "#f4f5ff",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: "#3f3d8f",
    marginBottom: 14,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 16,
    color: "#555780",
    textAlign: "center",
    marginBottom: 24,
    lineHeight: 22,
  },
  mainButton: {
    backgroundColor: "#6a6dd8",
    borderRadius: 18,
    paddingVertical: 14,
    paddingHorizontal: 32,
  },
  mainButtonText: {
    color: "#fff",
    fontWeight: "700",
  },
});
