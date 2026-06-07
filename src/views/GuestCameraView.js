import { Ionicons } from "@expo/vector-icons";
import { Camera, CameraView } from "expo-camera";
import { useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  BackHandler,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../context/AuthContext";
import {
  downloadPhotoToGallery,
  downloadPhotosToGallery,
} from "../utils/photoDownload";
import { lockGuestSession, unlockGuestSession } from "../utils/guestSession";

const filterOptions = [
  { id: "none", name: "None" },
  { id: "romantic", name: "Romantic" },
  { id: "vintage", name: "Vintage" },
  { id: "golden", name: "Golden" },
  { id: "softGlow", name: "Soft Glow" },
  { id: "dreamy", name: "Dreamy" },
  { id: "elegant", name: "Elegant" },
];

export const GuestCameraView = () => {
  const router = useRouter();
  const navigation = useNavigation();
  const insets = useSafeAreaInsets();
  const { eventCode } = useLocalSearchParams();
  const {
    currentUser,
    guestEventCode,
    guestAuthUid,
    joinGuestEvent,
    addGuestPhoto,
    gallery,
    myGallery,
    guestPhotoLimit,
    guestShotsUsed,
    guestShotsRemaining,
    guestPhotoLimitReached,
    authError,
    clearError,
  } = useAuth();
  const [permission, setPermission] = useState(null);
  const [message, setMessage] = useState("");
  const [previewUri, setPreviewUri] = useState(null);
  const [showGallery, setShowGallery] = useState(false);
  const [galleryTab, setGalleryTab] = useState("mine");
  const [downloadingPhoto, setDownloadingPhoto] = useState(false);
  const [downloadingAllMine, setDownloadingAllMine] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState("none");
  const [facing, setFacing] = useState("back");
  const cameraRef = useRef(null);

  useEffect(() => {
    Camera.requestCameraPermissionsAsync().then(({ status }) => {
      setPermission(status === "granted");
    });
  }, []);

  useEffect(() => {
    if (eventCode) {
      joinGuestEvent(eventCode.toString());
      clearError();
    }
  }, [eventCode, joinGuestEvent, clearError]);

  useEffect(() => {
    if (!message) return undefined;
    const timer = setTimeout(() => setMessage(""), 3500);
    return () => clearTimeout(timer);
  }, [message]);

  const eventValid = currentUser?.eventCode === (eventCode || guestEventCode);
  const isGuestLocked = eventValid && !guestPhotoLimitReached;
  const activeEventCode = (eventCode || guestEventCode)?.toString();

  const showLockedMessage = useCallback(() => {
    setMessage(
      `Capture all ${guestPhotoLimit} photos before you can leave this event.`,
    );
  }, [guestPhotoLimit]);

  const handleGuestExit = useCallback(async () => {
    await unlockGuestSession();
    router.replace("/");
  }, [router]);

  useEffect(() => {
    if (!eventValid || !guestAuthUid || !activeEventCode) {
      return;
    }
    lockGuestSession(activeEventCode, guestAuthUid);
  }, [eventValid, guestAuthUid, activeEventCode]);

  useEffect(() => {
    if (!guestPhotoLimitReached) {
      return;
    }
    unlockGuestSession();
    setMessage("All 20 photos captured! You can now leave.");
  }, [guestPhotoLimitReached]);

  useEffect(() => {
    if (!isGuestLocked) {
      return undefined;
    }

    const backHandler = BackHandler.addEventListener("hardwareBackPress", () => {
      showLockedMessage();
      return true;
    });

    const unsubscribe = navigation.addListener("beforeRemove", (event) => {
      event.preventDefault();
      showLockedMessage();
    });

    return () => {
      backHandler.remove();
      unsubscribe();
    };
  }, [isGuestLocked, navigation, showLockedMessage]);

  const handleCapture = async () => {
    if (guestPhotoLimitReached) {
      setMessage(`You've used all ${guestPhotoLimit} shots for this event.`);
      return;
    }

    if (cameraRef.current && eventValid) {
      try {
        const photo = await cameraRef.current.takePictureAsync({
          quality: 0.5,
        });
        const result = await addGuestPhoto(photo.uri);
        if (result.ok) {
          const nextUsed = guestShotsUsed + 1;
          const nextRemaining = Math.max(0, guestPhotoLimit - nextUsed);
          setMessage(
            nextRemaining === 0
              ? "All 20 photos captured! You can now leave."
              : `Photo ${nextUsed}/${guestPhotoLimit} saved · ${nextRemaining} left`,
          );
        } else {
          setMessage(result.error || "Upload failed. Please try again.");
        }
      } catch {
        setMessage("Unable to capture. Please try again.");
      }
    }
  };

  const handleDownloadPhoto = async (uri) => {
    if (!uri || downloadingPhoto) {
      return;
    }

    setDownloadingPhoto(true);
    try {
      const result = await downloadPhotoToGallery(uri, "my-event-photo");
      if (result.ok) {
        Alert.alert(
          "Saved",
          result.message || "Photo saved to your gallery.",
        );
      } else {
        Alert.alert("Error", result.error || "Unable to save photo.");
      }
    } finally {
      setDownloadingPhoto(false);
    }
  };

  const handleDownloadAllMine = async () => {
    if (!myGallery.length || downloadingAllMine) {
      return;
    }

    setDownloadingAllMine(true);
    try {
      const result = await downloadPhotosToGallery(myGallery, "my-event-photo");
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
      setDownloadingAllMine(false);
    }
  };

  const visibleGallery = galleryTab === "mine" ? myGallery : gallery;

  if (permission === null) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>Preparing the camera...</Text>
      </View>
    );
  }

  if (permission === false) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingText}>
          Camera access is required to take event photos.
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

  if (!eventValid) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.loadingTitle}>Event not found.</Text>
        <Text style={styles.loadingText}>
          Please scan a valid event QR code to access the guest camera.
        </Text>
        <TouchableOpacity
          style={styles.retryButton}
          onPress={() => router.replace("/scan")}
        >
          <Text style={styles.retryButtonText}>Scan Event QR</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style="light" />

      <CameraView
        ref={cameraRef}
        style={StyleSheet.absoluteFillObject}
        facing={facing}
        mirror={facing === "front"}
      />

      {selectedFilter !== "none" ? (
        <View style={[StyleSheet.absoluteFillObject, styles[selectedFilter]]} />
      ) : null}

      {isGuestLocked ? (
        <View style={[styles.lockBanner, { top: insets.top + 64 }]}>
          <Text style={styles.lockBannerText}>
            Complete all {guestPhotoLimit} shots to finish and leave
          </Text>
        </View>
      ) : null}

      <View style={[styles.topBar, { paddingTop: insets.top + 12 }]}>
        <TouchableOpacity
          style={[
            styles.iconButton,
            isGuestLocked && styles.iconButtonDisabled,
          ]}
          onPress={
            guestPhotoLimitReached ? handleGuestExit : showLockedMessage
          }
        >
          <Text style={styles.iconButtonText}>
            {guestPhotoLimitReached ? "✓" : "🔒"}
          </Text>
        </TouchableOpacity>

        <View style={styles.topBarCenter}>
          <Text
            style={[
              styles.shotsBadge,
              guestPhotoLimitReached && styles.shotsBadgeLimit,
            ]}
          >
            {guestShotsUsed}/{guestPhotoLimit} captured
            {guestPhotoLimitReached
              ? " · Done!"
              : ` · ${guestShotsRemaining} left`}
          </Text>
          {authError ? (
            <Text style={styles.errorToast}>{authError}</Text>
          ) : message ? (
            <Text style={styles.messageToast}>{message}</Text>
          ) : null}
        </View>

        <TouchableOpacity
          style={styles.iconButton}
          onPress={() =>
            setFacing((prev) => (prev === "front" ? "back" : "front"))
          }
        >
          <Text style={styles.iconButtonText}>⟳</Text>
        </TouchableOpacity>
      </View>

      <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 20 }]}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {filterOptions.map((filter) => (
            <TouchableOpacity
              key={filter.id}
              style={[
                styles.filterPill,
                selectedFilter === filter.id && styles.filterPillActive,
              ]}
              onPress={() => setSelectedFilter(filter.id)}
            >
              <Text
                style={[
                  styles.filterPillText,
                  selectedFilter === filter.id && styles.filterPillTextActive,
                ]}
              >
                {filter.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {myGallery.length > 0 ? (
          <View style={styles.myPhotosSection}>
            <Text style={styles.myPhotosLabel}>
              My captures ({myGallery.length})
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.myPhotosStrip}
            >
              {myGallery.map((photo, index) => (
                <TouchableOpacity
                  key={photo.id}
                  style={styles.myPhotoItem}
                  onPress={() => setPreviewUri(photo.uri)}
                >
                  <Image
                    source={{ uri: photo.uri }}
                    style={styles.myPhotoThumb}
                  />
                  <Text style={styles.myPhotoIndex}>{index + 1}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        ) : null}

        <View style={styles.captureRow}>
          <TouchableOpacity
            style={styles.sideSlot}
            onPress={() => {
              if (myGallery[0]?.uri) {
                setPreviewUri(myGallery[0].uri);
              }
            }}
            disabled={!myGallery.length}
          >
            {myGallery[0]?.uri ? (
              <Image
                source={{ uri: myGallery[0].uri }}
                style={styles.thumbImage}
              />
            ) : (
              <View style={styles.thumbPlaceholder} />
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.captureButton,
              guestPhotoLimitReached && styles.captureButtonDisabled,
            ]}
            onPress={handleCapture}
            activeOpacity={0.85}
            disabled={guestPhotoLimitReached}
          >
            <View
              style={[
                styles.captureButtonInner,
                guestPhotoLimitReached && styles.captureButtonInnerDisabled,
              ]}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.sideSlot}
            onPress={() => {
              setGalleryTab("mine");
              setShowGallery(true);
            }}
          >
            <View style={styles.galleryButton}>
              <Text style={styles.galleryButtonText}>
                {myGallery.length > 0 ? myGallery.length : "☰"}
              </Text>
            </View>
          </TouchableOpacity>
        </View>
      </View>

      <Modal
        visible={Boolean(previewUri)}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewUri(null)}
      >
        <Pressable
          style={styles.viewerBackdrop}
          onPress={() => setPreviewUri(null)}
        >
          {previewUri ? (
            <Image source={{ uri: previewUri }} style={styles.viewerImage} />
          ) : null}
          <View style={styles.viewerActions}>
            <TouchableOpacity
              style={[
                styles.viewerDownloadButton,
                downloadingPhoto && styles.viewerDownloadButtonDisabled,
              ]}
              onPress={(event) => {
                event.stopPropagation();
                handleDownloadPhoto(previewUri);
              }}
              disabled={downloadingPhoto}
            >
              <Ionicons
                name={downloadingPhoto ? "hourglass-outline" : "download-outline"}
                size={24}
                color="#fff"
              />
            </TouchableOpacity>
            <Text style={styles.viewerHintText}>Tap outside to close</Text>
          </View>
        </Pressable>
      </Modal>

      <Modal
        visible={showGallery}
        transparent
        animationType="slide"
        onRequestClose={() => setShowGallery(false)}
      >
        <View style={styles.galleryModal}>
          <View style={[styles.galleryHeader, { paddingTop: insets.top + 12 }]}>
            <Text style={styles.galleryTitle}>Event Gallery</Text>
            <TouchableOpacity onPress={() => setShowGallery(false)}>
              <Text style={styles.galleryClose}>Done</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.galleryTabs}>
            <TouchableOpacity
              style={[
                styles.galleryTabButton,
                galleryTab === "mine" && styles.galleryTabButtonActive,
              ]}
              onPress={() => setGalleryTab("mine")}
            >
              <Text
                style={[
                  styles.galleryTabText,
                  galleryTab === "mine" && styles.galleryTabTextActive,
                ]}
              >
                My Photos ({myGallery.length})
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.galleryTabButton,
                galleryTab === "all" && styles.galleryTabButtonActive,
              ]}
              onPress={() => setGalleryTab("all")}
            >
              <Text
                style={[
                  styles.galleryTabText,
                  galleryTab === "all" && styles.galleryTabTextActive,
                ]}
              >
                All ({gallery.length})
              </Text>
            </TouchableOpacity>
          </View>

          {galleryTab === "mine" && myGallery.length > 0 ? (
            <TouchableOpacity
              style={[
                styles.downloadAllMineButton,
                downloadingAllMine && styles.downloadAllMineButtonDisabled,
              ]}
              onPress={handleDownloadAllMine}
              disabled={downloadingAllMine}
            >
              <Ionicons
                name={downloadingAllMine ? "hourglass-outline" : "download-outline"}
                size={22}
                color="#fff"
              />
            </TouchableOpacity>
          ) : null}

          <ScrollView contentContainerStyle={styles.galleryGrid}>
            {visibleGallery.length === 0 ? (
              <Text style={styles.galleryEmpty}>
                {galleryTab === "mine"
                  ? "You haven't captured any photos yet."
                  : "No photos yet — be the first to capture a moment!"}
              </Text>
            ) : (
              visibleGallery.map((photo) => (
                <TouchableOpacity
                  key={photo.id}
                  style={styles.galleryItemWrap}
                  onPress={() => {
                    if (galleryTab === "mine") {
                      setPreviewUri(photo.uri);
                      setShowGallery(false);
                    } else {
                      handleDownloadPhoto(photo.uri);
                    }
                  }}
                  onLongPress={() => {
                    if (galleryTab === "mine") {
                      handleDownloadPhoto(photo.uri);
                    }
                  }}
                >
                  <Image
                    source={{ uri: photo.uri }}
                    style={styles.galleryItem}
                  />
                  {galleryTab === "mine" ? (
                    <Text style={styles.galleryItemHint}>Tap to view</Text>
                  ) : null}
                </TouchableOpacity>
              ))
            )}
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000",
  },
  topBar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    zIndex: 10,
  },
  topBarCenter: {
    flex: 1,
    alignItems: "center",
    paddingHorizontal: 8,
    gap: 6,
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
  },
  iconButtonText: {
    color: "#fff",
    fontSize: 22,
    fontWeight: "600",
  },
  iconButtonDisabled: {
    backgroundColor: "rgba(80,0,20,0.65)",
  },
  lockBanner: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 9,
    backgroundColor: "rgba(120,0,30,0.82)",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  lockBannerText: {
    color: "#fff",
    textAlign: "center",
    fontWeight: "700",
    fontSize: 13,
    lineHeight: 18,
  },
  messageToast: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "600",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    overflow: "hidden",
    textAlign: "center",
  },
  shotsBadge: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
    backgroundColor: "rgba(0,0,0,0.55)",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    textAlign: "center",
  },
  shotsBadgeLimit: {
    backgroundColor: "rgba(120,0,30,0.75)",
  },
  errorToast: {
    color: "#ffb3c6",
    fontSize: 13,
    fontWeight: "600",
    backgroundColor: "rgba(80,0,20,0.75)",
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 20,
    textAlign: "center",
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  filterScroll: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 8,
  },
  myPhotosSection: {
    paddingBottom: 12,
  },
  myPhotosLabel: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 12,
    fontWeight: "700",
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  myPhotosStrip: {
    paddingHorizontal: 16,
    gap: 8,
  },
  myPhotoItem: {
    position: "relative",
  },
  myPhotoThumb: {
    width: 56,
    height: 56,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: "#fff",
  },
  myPhotoIndex: {
    position: "absolute",
    right: 4,
    bottom: 4,
    backgroundColor: "rgba(0,0,0,0.65)",
    color: "#fff",
    fontSize: 10,
    fontWeight: "700",
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 8,
    overflow: "hidden",
  },
  filterPill: {
    backgroundColor: "rgba(0,0,0,0.45)",
    borderRadius: 20,
    paddingVertical: 8,
    paddingHorizontal: 16,
    marginRight: 8,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.25)",
  },
  filterPillActive: {
    backgroundColor: "rgba(255,255,255,0.92)",
    borderColor: "#fff",
  },
  filterPillText: {
    color: "#fff",
    fontWeight: "600",
    fontSize: 13,
  },
  filterPillTextActive: {
    color: "#1a1a2e",
  },
  captureRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 32,
  },
  sideSlot: {
    width: 52,
    height: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  thumbImage: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#fff",
  },
  thumbPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "rgba(255,255,255,0.3)",
  },
  captureButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    borderWidth: 4,
    borderColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
  },
  captureButtonInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#fff",
  },
  captureButtonDisabled: {
    borderColor: "rgba(255,255,255,0.35)",
  },
  captureButtonInnerDisabled: {
    backgroundColor: "rgba(255,255,255,0.35)",
  },
  galleryButton: {
    width: 48,
    height: 48,
    borderRadius: 8,
    backgroundColor: "rgba(0,0,0,0.45)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
    alignItems: "center",
    justifyContent: "center",
  },
  galleryButtonText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 16,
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
    resizeMode: "contain",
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
  galleryModal: {
    flex: 1,
    backgroundColor: "#111",
  },
  galleryHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.1)",
  },
  galleryTitle: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "700",
  },
  galleryClose: {
    color: "#8b8eff",
    fontSize: 16,
    fontWeight: "700",
  },
  galleryTabs: {
    flexDirection: "row",
    paddingHorizontal: 16,
    paddingBottom: 12,
    gap: 10,
  },
  galleryTabButton: {
    flex: 1,
    borderRadius: 16,
    paddingVertical: 10,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  galleryTabButtonActive: {
    backgroundColor: "#6a6dd8",
    borderColor: "#6a6dd8",
  },
  galleryTabText: {
    color: "rgba(255,255,255,0.75)",
    fontWeight: "700",
    fontSize: 13,
  },
  galleryTabTextActive: {
    color: "#fff",
  },
  downloadAllMineButton: {
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: "#6a6dd8",
    borderRadius: 22,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-end",
  },
  downloadAllMineButtonDisabled: {
    backgroundColor: "#8b8ec0",
  },
  galleryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    padding: 8,
    gap: 4,
  },
  galleryItemWrap: {
    width: "32%",
    marginBottom: 8,
  },
  galleryItem: {
    width: "100%",
    aspectRatio: 1,
    borderRadius: 4,
  },
  galleryItemHint: {
    color: "rgba(255,255,255,0.55)",
    fontSize: 11,
    textAlign: "center",
    marginTop: 4,
    fontWeight: "600",
  },
  galleryEmpty: {
    color: "rgba(255,255,255,0.6)",
    textAlign: "center",
    padding: 40,
    fontSize: 15,
    lineHeight: 22,
    width: "100%",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
    backgroundColor: "#000",
  },
  loadingText: {
    fontSize: 16,
    color: "rgba(255,255,255,0.75)",
    textAlign: "center",
    lineHeight: 24,
  },
  loadingTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#fff",
    marginBottom: 12,
    textAlign: "center",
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
  romantic: {
    backgroundColor: "rgba(255, 192, 203, 0.3)",
  },
  vintage: {
    backgroundColor: "rgba(139, 69, 19, 0.2)",
  },
  golden: {
    backgroundColor: "rgba(255, 215, 0, 0.25)",
  },
  softGlow: {
    backgroundColor: "rgba(255, 255, 255, 0.4)",
  },
  dreamy: {
    backgroundColor: "rgba(173, 216, 230, 0.3)",
  },
  elegant: {
    backgroundColor: "rgba(192, 192, 192, 0.2)",
  },
});
