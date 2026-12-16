import { v2 as cloudinary } from "cloudinary";
import "../config/cloudinary.js";

const uploadBuffer = (buffer, options = {}) =>
  new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "trendy-hubs/products",
        resource_type: "image",
        ...options,
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.end(buffer);
  });

export const uploadProductImage = async (file, folder = "trendy-hubs/products") => {
  const result = await uploadBuffer(file.buffer, {
    folder,
    public_id: undefined,
    transformation: [
      { width: 1800, height: 1800, crop: "limit" },
      { quality: "auto", fetch_format: "auto" },
    ],
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    alt: file.originalname || "",
  };
};

export const deleteCloudinaryImage = async (publicId) => {
  if (!publicId) return { result: "not_found" };

  return cloudinary.uploader.destroy(publicId, {
    resource_type: "image",
    invalidate: true,
  });
};
