export const CLOUDINARY_CLOUD_NAME = "duunwgdck";
export const CLOUDINARY_UPLOAD_PRESET = "weddingapp_unsigned";

export const getCloudinaryUploadUrl = () =>
  `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/image/upload`;

export const isCloudinaryConfigured = () =>
  Boolean(CLOUDINARY_CLOUD_NAME?.trim()) &&
  Boolean(CLOUDINARY_UPLOAD_PRESET?.trim());
