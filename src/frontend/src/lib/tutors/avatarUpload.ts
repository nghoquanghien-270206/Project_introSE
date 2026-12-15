import { supabase, isSupabaseConfigured } from "@/lib/supabase";

const MAX_TUTOR_AVATAR_BYTES = 10 * 1024 * 1024;
const ALLOWED_TUTOR_AVATAR_TYPES = new Set(["image/jpeg", "image/png"]);

export function validateTutorAvatarFile(file: File): string | null {
  if (!ALLOWED_TUTOR_AVATAR_TYPES.has(file.type)) {
    return "Vui lòng chọn tệp ảnh định dạng JPEG hoặc PNG.";
  }
  if (file.size > MAX_TUTOR_AVATAR_BYTES) {
    return "Kích thước ảnh vượt quá giới hạn tối đa 10 MB.";
  }
  return null;
}

function dataUrlToJpegBlob(dataUrl: string): Blob {
  const parts = dataUrl.split(",");
  if (parts.length !== 2) {
    throw new Error("Dữ liệu ảnh cắt không hợp lệ.");
  }
  const binary = atob(parts[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: "image/jpeg" });
}

function createUniqueSuffix(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Upload a cropped 3:4 JPEG tutor card portrait into Supabase Storage `avatars` bucket
 * under `{accountId}/tutor-card-{uuid}.jpg` and return its public URL.
 */
export async function uploadTutorCardAvatar(
  croppedDataUrl: string,
  accountId: string
): Promise<string> {
  if (!accountId.trim()) {
    throw new Error("Không xác định được tài khoản để tải ảnh thẻ gia sư.");
  }
  if (!isSupabaseConfigured) {
    return croppedDataUrl;
  }

  const blob = dataUrlToJpegBlob(croppedDataUrl);
  if (blob.size > MAX_TUTOR_AVATAR_BYTES) {
    throw new Error("Ảnh thẻ sau khi cắt vượt quá dung lượng tối đa 10 MB.");
  }

  const filePath = `${accountId.trim()}/tutor-card-${createUniqueSuffix()}.jpg`;
  const { error: uploadError } = await supabase.storage.from("avatars").upload(filePath, blob, {
    contentType: "image/jpeg",
    upsert: true,
  });

  if (uploadError) {
    throw new Error("Chưa tải được ảnh thẻ gia sư lên kho lưu trữ. Vui lòng thử lại.");
  }

  const { data } = supabase.storage.from("avatars").getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error("Không lấy được đường dẫn ảnh thẻ gia sư sau khi tải lên.");
  }
  return data.publicUrl;
}
