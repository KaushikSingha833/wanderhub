export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  resourceType: string;
  format: string;
  bytes: number;
  fileName: string;
  mimeType: string;
}

/**
 * Uploads a file directly from the browser to Cloudinary using a server-generated
 * SHA-1 signature, bypassing Vercel's 4.5 MB serverless request body limit.
 */
export async function uploadFileToCloudinary(
  file: File,
  folder = "aero-travel"
): Promise<CloudinaryUploadResult> {
  const signRes = await fetch("/api/cloudinary/upload", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ action: "sign", folder }),
  });

  const signText = await signRes.text();
  let signData: Record<string, any> = {};
  try {
    signData = JSON.parse(signText);
  } catch {
    throw new Error("Could not reach upload signer.");
  }

  if (!signRes.ok) {
    throw new Error(signData?.error || "Cloudinary is not configured on server.");
  }

  const formData = new FormData();
  formData.append("file", file);
  formData.append("api_key", String(signData.apiKey));
  formData.append("timestamp", String(signData.timestamp));
  formData.append("folder", String(signData.folder));
  formData.append("signature", String(signData.signature));

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${signData.cloudName}/auto/upload`,
    {
      method: "POST",
      body: formData,
    }
  );

  const uploadText = await uploadRes.text();
  let data: Record<string, any> = {};
  try {
    data = JSON.parse(uploadText);
  } catch {
    throw new Error("Unexpected response from Cloudinary.");
  }

  if (!uploadRes.ok) {
    throw new Error(data?.error?.message || "Cloudinary upload failed.");
  }

  return {
    url: data.secure_url,
    publicId: data.public_id,
    resourceType: data.resource_type,
    format: data.format || "",
    bytes: data.bytes ?? file.size,
    fileName: file.name,
    mimeType: file.type || "application/octet-stream",
  };
}

