import Constants from "expo-constants";
import * as FileSystem from "expo-file-system/legacy";
import * as MediaLibrary from "expo-media-library";
import * as Sharing from "expo-sharing";

const isExpoGo = Constants.appOwnership === "expo";

export const normalizeImageUri = (value) => {
  if (!value || typeof value !== "string") {
    return null;
  }
  const trimmed = value.trim();
  if (!trimmed) {
    return null;
  }
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  if (trimmed.startsWith("file://")) {
    return trimmed;
  }
  if (trimmed.startsWith("res.cloudinary.com/")) {
    return `https://${trimmed}`;
  }
  if (trimmed.startsWith("cloudinary.com/")) {
    return `https://res.${trimmed}`;
  }
  return `https://${trimmed}`;
};

const downloadToCache = async (uri, filename) => {
  const localUri = `${FileSystem.cacheDirectory}${filename}`;
  if (uri.startsWith("file://")) {
    return uri;
  }
  const result = await FileSystem.downloadAsync(uri, localUri);
  return result.uri;
};

const saveWithSharingFallback = async (localUri) => {
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(localUri, {
      mimeType: "image/jpeg",
      dialogTitle: "Save photo",
    });
    return { ok: true, method: "share" };
  }
  return {
    ok: false,
    error:
      "Saving to gallery is limited in Expo Go on Android. Create a development build to test full downloads.",
  };
};

const saveToDeviceGallery = async (localUri, { allowShareFallback = true } = {}) => {
  try {
    await MediaLibrary.saveToLibraryAsync(localUri);
    return { ok: true, method: "gallery" };
  } catch {
    if (isExpoGo && allowShareFallback) {
      return saveWithSharingFallback(localUri);
    }
    return { ok: false, error: "Unable to save photo. Please try again." };
  }
};

export const requestPhotoLibraryPermission = async () => {
  const { status } = await MediaLibrary.requestPermissionsAsync();
  return status === "granted";
};

export const downloadPhotoToGallery = async (
  uri,
  filenamePrefix = "event-photo",
) => {
  const normalized = normalizeImageUri(uri);
  if (!normalized) {
    return { ok: false, error: "Invalid photo URL." };
  }

  const hasPermission = await requestPhotoLibraryPermission();
  if (!hasPermission && !isExpoGo) {
    return {
      ok: false,
      error: "Please allow photo library access to save images.",
    };
  }

  try {
    const filename = `${filenamePrefix}-${Date.now()}.jpg`;
    const localUri = await downloadToCache(normalized, filename);
    const result = await saveToDeviceGallery(localUri);

    if (result.ok && result.method === "share") {
      return {
        ok: true,
        shared: true,
        message: "Choose Save to Photos or Gallery from the share menu.",
      };
    }

    return result;
  } catch {
    if (isExpoGo) {
      return {
        ok: false,
        error:
          "Expo Go has limited gallery access on Android. Use a development build for direct saves.",
      };
    }
    return { ok: false, error: "Unable to save photo. Please try again." };
  }
};

export const downloadPhotosToGallery = async (
  photos,
  filenamePrefix = "event-photo",
) => {
  if (!photos?.length) {
    return { ok: false, error: "No photos to download.", saved: 0, total: 0 };
  }

  const hasPermission = await requestPhotoLibraryPermission();
  if (!hasPermission && !isExpoGo) {
    return {
      ok: false,
      error: "Please allow photo library access to save images.",
      saved: 0,
      total: photos.length,
    };
  }

  let saved = 0;

  for (let index = 0; index < photos.length; index += 1) {
    const normalized = normalizeImageUri(photos[index]?.uri);
    if (!normalized) {
      continue;
    }

    try {
      const filename = `${filenamePrefix}-${Date.now()}-${index + 1}.jpg`;
      const localUri = await downloadToCache(normalized, filename);
      const result = await saveToDeviceGallery(localUri, {
        allowShareFallback: false,
      });
      if (result.ok) {
        saved += 1;
      }
    } catch {
      // Continue saving the rest.
    }
  }

  if (saved === 0) {
    return {
      ok: false,
      error: isExpoGo
        ? "Expo Go has limited gallery access on Android. Use a development build for bulk downloads."
        : "Unable to save photos. Please try again.",
      saved: 0,
      total: photos.length,
    };
  }

  return {
    ok: true,
    saved,
    total: photos.length,
    message:
      saved < photos.length
        ? `${saved} of ${photos.length} photos saved.`
        : undefined,
  };
};
