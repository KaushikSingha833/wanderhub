import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB per file

export async function POST(req: NextRequest) {
  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json(
        {
          error:
            "Cloudinary is not configured yet. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET to environment variables.",
        },
        { status: 500 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const body = await req.json();
      const folder = (body?.folder as string | undefined) || "aero-travel";
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
      const signature = crypto
        .createHash("sha1")
        .update(paramsToSign)
        .digest("hex");

      return NextResponse.json({
        cloudName,
        apiKey,
        timestamp,
        signature,
        folder,
      });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const folder = (formData.get("folder") as string | null) || "aero-travel";

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: "File size exceeds 10 MB limit" },
        { status: 400 }
      );
    }

    const timestamp = Math.floor(Date.now() / 1000).toString();
    const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto
      .createHash("sha1")
      .update(paramsToSign)
      .digest("hex");

    const uploadBody = new FormData();
    uploadBody.append("file", file);
    uploadBody.append("api_key", apiKey);
    uploadBody.append("timestamp", timestamp);
    uploadBody.append("folder", folder);
    uploadBody.append("signature", signature);

    const cloudinaryRes = await fetch(
      `https://api.cloudinary.com/v1_1/${cloudName}/auto/upload`,
      {
        method: "POST",
        body: uploadBody,
      }
    );

    const data = await cloudinaryRes.json();

    if (!cloudinaryRes.ok) {
      console.error("Cloudinary upload error:", data);
      return NextResponse.json(
        { error: data?.error?.message || "Cloudinary upload failed" },
        { status: cloudinaryRes.status }
      );
    }

    return NextResponse.json({
      url: data.secure_url,
      publicId: data.public_id,
      resourceType: data.resource_type,
      format: data.format || "",
      bytes: data.bytes ?? file.size,
      fileName: file.name,
      mimeType: file.type || "application/octet-stream",
    });
  } catch (error: unknown) {
    console.error("Upload API Error:", error);
    const message = error instanceof Error ? error.message : "Upload failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

interface CloudinaryDeleteAsset {
  publicId: string;
  resourceType?: string;
}

async function destroyCloudinaryAsset(
  cloudName: string,
  apiKey: string,
  apiSecret: string,
  publicId: string,
  resourceType = "image"
) {
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const paramsToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto
    .createHash("sha1")
    .update(paramsToSign)
    .digest("hex");

  const deleteBody = new FormData();
  deleteBody.append("public_id", publicId);
  deleteBody.append("api_key", apiKey);
  deleteBody.append("timestamp", timestamp);
  deleteBody.append("signature", signature);

  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${cloudName}/${resourceType}/destroy`,
    {
      method: "POST",
      body: deleteBody,
    }
  );
  const data = await res.json();
  return { ok: res.ok, status: res.status, data };
}

export async function DELETE(req: NextRequest) {
  try {
    const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
    const apiKey = process.env.CLOUDINARY_API_KEY;
    const apiSecret = process.env.CLOUDINARY_API_SECRET;

    if (!cloudName || !apiKey || !apiSecret) {
      return NextResponse.json(
        { error: "Cloudinary is not configured" },
        { status: 500 }
      );
    }

    const body = await req.json();

    if (Array.isArray(body?.assets)) {
      const seen = new Set<string>();
      const uniqueAssets: CloudinaryDeleteAsset[] = [];

      for (const item of body.assets as CloudinaryDeleteAsset[]) {
        if (item?.publicId && !seen.has(item.publicId)) {
          seen.add(item.publicId);
          uniqueAssets.push(item);
        }
      }

      if (uniqueAssets.length === 0) {
        return NextResponse.json({ deleted: 0 });
      }

      const results = await Promise.allSettled(
        uniqueAssets.map((item) =>
          destroyCloudinaryAsset(
            cloudName,
            apiKey,
            apiSecret,
            item.publicId,
            item.resourceType || "image"
          )
        )
      );

      return NextResponse.json({ deleted: results.length });
    }

    const { publicId, resourceType = "image" } = body || {};
    if (!publicId) {
      return NextResponse.json({ error: "Missing publicId" }, { status: 400 });
    }

    const { ok, status, data } = await destroyCloudinaryAsset(
      cloudName,
      apiKey,
      apiSecret,
      publicId,
      resourceType
    );

    if (!ok) {
      return NextResponse.json(
        { error: data?.error?.message || "Delete failed" },
        { status }
      );
    }

    return NextResponse.json({ result: data.result });
  } catch (error: unknown) {
    console.error("Delete API Error:", error);
    const message = error instanceof Error ? error.message : "Delete failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

