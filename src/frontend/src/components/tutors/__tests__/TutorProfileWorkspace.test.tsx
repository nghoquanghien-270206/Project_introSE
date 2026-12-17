import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { TutorProfileWorkspace } from "../TutorProfileWorkspace";

const {
  getMyTutorProfileMock,
  saveMyTutorProfileMock,
  createCredentialSignedUrlMock,
  uploadCredentialFileMock,
  deactivateCredentialMock,
  checkOperationStatusMock,
  getVerificationStatusMock,
  uploadTutorCardAvatarMock,
  validateTutorAvatarFileMock,
  routerPushMock,
  routerRefreshMock,
  authMock,
} = vi.hoisted(() => ({
  getMyTutorProfileMock: vi.fn(),
  saveMyTutorProfileMock: vi.fn(),
  createCredentialSignedUrlMock: vi.fn(),
  uploadCredentialFileMock: vi.fn(),
  deactivateCredentialMock: vi.fn(),
  checkOperationStatusMock: vi.fn(),
  getVerificationStatusMock: vi.fn(),
  uploadTutorCardAvatarMock: vi.fn(),
  validateTutorAvatarFileMock: vi.fn(() => null),
  routerPushMock: vi.fn(),
  routerRefreshMock: vi.fn(),
  authMock: {
    user: { id: "acc-tutor-1", email: "hien@example.com" },
    profile: {
      id: "acc-tutor-1",
      display_name: "Nguyễn Thúy Hiền",
      full_name: "Nguyễn Thúy Hiền",
      email: "hien@example.com",
      contact_phone: "0348167447",
      phone: "0348167447",
      avatar_url: null,
    },
    isTutor: true,
    mode: "tutor" as const,
    refreshProfile: vi.fn(),
    switchMode: vi.fn(),
  },
}));

vi.mock("@/lib/tutors/api", () => ({
  getMyTutorProfile: getMyTutorProfileMock,
  saveMyTutorProfile: saveMyTutorProfileMock,
  createCredentialSignedUrl: createCredentialSignedUrlMock,
  uploadCredentialFile: uploadCredentialFileMock,
  deactivateCredential: deactivateCredentialMock,
  checkOperationStatus: checkOperationStatusMock,
  getVerificationStatus: getVerificationStatusMock,
}));

vi.mock("@/lib/tutors/avatarUpload", () => ({
  uploadTutorCardAvatar: uploadTutorCardAvatarMock,
  validateTutorAvatarFile: validateTutorAvatarFileMock,
}));

vi.mock("@/context/AuthContext", () => ({
  useAuth: () => authMock,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPushMock, refresh: routerRefreshMock }),
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

function makeBaseProfileResponse() {
  return {
    display_name: "Nguyễn Thúy Hiền",
    avatar_url: "",
    declared_full_name: "Nguyễn Thúy Hiền",
    application_phone: "0348167447",
    application_email: "hien@example.com",
    profile: {
      id: "tutor-uuid-1",
      account_id: "acc-tutor-1",
      tutor_code: "100001",
      tutor_avatar_url: "https://cdn.example.com/avatar-3x4.jpg",
      declared_full_name: "Nguyễn Thúy Hiền",
      verification_status: "verified" as const,
      verified_at: "2026-10-01T08:00:00Z",
      is_public: true,
      teaching_formats: ["in_person", "online"] as const,
      teaching_areas: ["Quận 1", "Bình Thạnh"],
      draft_teaching_areas: ["Quận 1", "Bình Thạnh"],
      approved_applicant_group: "student" as const,
      approved_gender: "female" as const,
      approved_institution: "Trường Đại học Khoa học Tự nhiên - ĐHQG TP.HCM",
      approved_academic_details: "Sinh viên năm 2 Công nghệ thông tin, điểm thi 26.45",
      approved_subjects: ["Toán", "Tiếng Anh"],
      approved_grade_levels: ["grade_6", "grade_7"] as const,
      approved_bio: "Sinh viên năm 2 kiên nhẫn, giảng dạy bám sát năng lực từng bạn.",
      approved_teaching_methods: "Cô đọng trọng tâm theo từng chuyên đề và luyện đề mỗi tuần.",
      approved_strengths: "Kiên nhẫn, ứng xử mềm mỏng đúng lúc.",
      approved_has_experience: true,
      approved_experience_items: [
        {
          workplace: "Gia sư 1-1 tại Quận 5",
          period: "09/2023 - 05/2024",
          summary: "Kèm học sinh lớp 6 từ 5 lên 9 điểm.",
        },
      ],
      approved_experience_workplace: "Gia sư 1-1 tại Quận 5",
      approved_experience_period: "09/2023 - 05/2024",
      approved_experience_summary: "Kèm học sinh lớp 6 từ 5 lên 9 điểm.",
      created_at: "2026-10-01T08:00:00Z",
      updated_at: "2026-10-01T08:00:00Z",
    },
    verified_credentials: [
      {
        id: "cred-cccd-front",
        owner_type: "tutor_profile" as const,
        category: "cccd_front" as const,
        target_subjects: [],
        file_name: "cccd-mat-truoc.jpg",
        mime_type: "image/jpeg",
        file_size_bytes: 245760,
        storage_path: "acc-tutor-1/cccd-mat-truoc.jpg",
        is_active: true,
        status: "verified" as const,
        review_version: 1,
        created_at: "2026-10-01T08:00:00Z",
        uploaded_at: "2026-10-01T08:00:00Z",
      },
      {
        id: "cred-degree-pdf",
        owner_type: "tutor_profile" as const,
        category: "degree_cert" as const,
        target_subjects: [],
        file_name: "bang-diem-hcmus.pdf",
        mime_type: "application/pdf",
        file_size_bytes: 524288,
        storage_path: "acc-tutor-1/bang-diem-hcmus.pdf",
        is_active: true,
        status: "verified" as const,
        review_version: 1,
        created_at: "2026-10-01T08:00:00Z",
        uploaded_at: "2026-10-01T08:00:00Z",
      },
    ],
    pending_revision: null,
    latest_rejected_revision: null,
  };
}

describe("TutorProfileWorkspace", () => {
  let createObjectUrlMock: ReturnType<typeof vi.fn>;
  let revokeObjectUrlMock: ReturnType<typeof vi.fn>;
  const originalCreateObjectUrl = URL.createObjectURL;
  const originalRevokeObjectUrl = URL.revokeObjectURL;

  beforeEach(() => {
    vi.clearAllMocks();
    window.localStorage.clear();
    window.sessionStorage.clear();
    authMock.user = { id: "acc-tutor-1", email: "hien@example.com" };
    authMock.profile = {
      id: "acc-tutor-1",
      display_name: "Nguyễn Thúy Hiền",
      full_name: "Nguyễn Thúy Hiền",
      email: "hien@example.com",
      contact_phone: "0348167447",
      phone: "0348167447",
      avatar_url: null,
    };
    authMock.isTutor = true;
    authMock.mode = "tutor";

    let blobSeq = 0;
    createObjectUrlMock = vi.fn(() => `blob:mock-${++blobSeq}`);
    revokeObjectUrlMock = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: createObjectUrlMock,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: revokeObjectUrlMock,
    });

    getMyTutorProfileMock.mockResolvedValue(makeBaseProfileResponse());
    saveMyTutorProfileMock.mockResolvedValue({
      immediate_applied: true,
      revision_id: null,
      revision_status: null,
      message: "Đã cập nhật hồ sơ thành công.",
    });
    createCredentialSignedUrlMock.mockImplementation(async (id: string) => ({
      signed_url: `https://signed.example.com/${id}.jpg`,
      expires_in: 120,
      expires_in_seconds: 120,
    }));
    deactivateCredentialMock.mockResolvedValue({ status: "ok" });
  });

  afterEach(() => {
    cleanup();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      writable: true,
      value: originalCreateObjectUrl,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      writable: true,
      value: originalRevokeObjectUrl,
    });
  });

  test("renders 5-card View Mode with private rail, single edit button, and zero contact-admin copy", async () => {
    const { container } = render(<TutorProfileWorkspace />);

    await screen.findByText(/Mã số:\s*100001/);
    expect(screen.getByText("0348167447")).toBeTruthy();
    expect(screen.getByText("hien@example.com")).toBeTruthy();
    expect(screen.getByText("Gia sư 1-1 tại Quận 5")).toBeTruthy();
    expect(screen.getAllByText(/Bằng cấp \/ chứng chỉ/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole("button", { name: /Chỉnh sửa hồ sơ/i })).toBeTruthy();
    expect(screen.queryAllByRole("button", { name: /Chỉnh sửa/i })).toHaveLength(1);
    expect(container.textContent?.toLowerCase()).not.toContain("liên hệ admin");
  });

  test("saves Step 1 immediate changes (area toggle, custom subject add/remove, multi-entry experience) without creating a revision", async () => {
    render(<TutorProfileWorkspace />);

    const editBtn = await screen.findByRole("button", { name: /Chỉnh sửa hồ sơ/i });
    fireEvent.click(editBtn);

    expect(screen.queryByText(/Cập nhật luôn khi bấm Lưu/i)).toBeNull();
    expect(screen.queryByText(/Chưa có thay đổi ở nhóm/i)).toBeNull();

    // Toggle Quận 12
    const q12Btn = screen.getByRole("button", { name: "Quận 12" });
    fireEvent.click(q12Btn);

    // Add a custom subject, then add another and remove the first custom chip
    const customInput = screen.getByLabelText("Thêm môn dạy khác");
    fireEvent.change(customInput, { target: { value: "Python" } });
    fireEvent.click(screen.getByRole("button", { name: "Thêm" }));
    expect(screen.getByRole("button", { name: /Python/i })).toBeTruthy();

    fireEvent.change(customInput, { target: { value: "Báo bài" } });
    fireEvent.click(screen.getByRole("button", { name: "Thêm" }));
    fireEvent.click(screen.getByRole("button", { name: /Python/i }));

    // Add second experience milestone
    fireEvent.click(screen.getByRole("button", { name: /Thêm mốc kinh nghiệm/i }));
    const workplaceInputs = screen.getAllByPlaceholderText(/Trung tâm|Gia sư/i);
    const periodInputs = screen.getAllByPlaceholderText(/09\/2023|2024/i);
    fireEvent.change(workplaceInputs[1], { target: { value: "Trung tâm Ánh Dương" } });
    fireEvent.change(periodInputs[1], { target: { value: "06/2024 - nay" } });

    // Advance Step 1 -> Step 2 -> Step 3
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));
    await screen.findByLabelText(/Họ và tên theo CCCD/i);
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));
    await screen.findByText(/1\. Thông tin cập nhật ngay khi lưu/i);

    fireEvent.click(screen.getByRole("button", { name: /Lưu hồ sơ/i }));

    await waitFor(() => {
      expect(saveMyTutorProfileMock).toHaveBeenCalledTimes(1);
    });

    const payload = saveMyTutorProfileMock.mock.calls[0][0];
    expect(payload.reviewed_changes).toBeNull();
    expect(payload.immediate_changes.teaching_areas).toEqual(
      expect.arrayContaining(["Quận 1", "Bình Thạnh", "Quận 12"])
    );
    expect(payload.immediate_changes.subjects).toContain("Báo bài");
    expect(payload.immediate_changes.subjects).not.toContain("Python");
    expect(payload.immediate_changes.experience_items).toHaveLength(2);
    expect(payload.immediate_changes.experience_items[1]).toMatchObject({
      workplace: "Trung tâm Ánh Dương",
      period: "06/2024 - nay",
    });
  });

  test("Step 2 loads inline image thumbnails via signed URL, shows PDF tile, and saves moderated_only revision", async () => {
    render(<TutorProfileWorkspace />);

    const editBtn = await screen.findByRole("button", { name: /Chỉnh sửa hồ sơ/i });
    fireEvent.click(editBtn);
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));

    const cccdNameInput = await screen.findByLabelText(/Họ và tên theo CCCD/i);

    // Signed URL fetched only for the image credential, not the PDF
    await waitFor(() => {
      expect(createCredentialSignedUrlMock).toHaveBeenCalledWith("cred-cccd-front");
    });
    expect(createCredentialSignedUrlMock).toHaveBeenCalledTimes(1);

    await waitFor(() => {
      const thumbImg = screen.getByAltText(/cccd-mat-truoc\.jpg/) as HTMLImageElement;
      expect(thumbImg.src).toBe("https://signed.example.com/cred-cccd-front.jpg");
    });
    expect(screen.getByText("bang-diem-hcmus.pdf")).toBeTruthy();

    fireEvent.change(cccdNameInput, { target: { value: "Nguyễn Thúy Hiền (Cập nhật)" } });
    fireEvent.change(screen.getByLabelText(/Trường học \/ Đại học đang theo học/i), {
      target: { value: "Trường Đại học Bách khoa - ĐHQG TP.HCM" },
    });

    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));
    await screen.findByText(/Họ và tên CCCD \(riêng tư\)/i);
    fireEvent.click(screen.getByRole("button", { name: /Lưu hồ sơ/i }));

    await waitFor(() => {
      expect(saveMyTutorProfileMock).toHaveBeenCalledTimes(1);
    });

    const payload = saveMyTutorProfileMock.mock.calls[0][0];
    expect(payload.immediate_changes).toBeNull();
    expect(payload.reviewed_changes).toEqual({
      revision_kind: "profile_update",
      proposed_declared_full_name: "Nguyễn Thúy Hiền (Cập nhật)",
      proposed_institution: "Trường Đại học Bách khoa - ĐHQG TP.HCM",
    });
    expect(payload.reviewed_changes).not.toHaveProperty("moderated_only");
    expect(payload.reviewed_changes).not.toHaveProperty("proposed_applicant_group");
    expect(payload.reviewed_changes).not.toHaveProperty("proposed_academic_details");
  });

  test("uploading teaching_proof file stages blob preview and removing it calls URL.revokeObjectURL", async () => {
    uploadCredentialFileMock.mockResolvedValue({
      id: "cred-staged-1",
      category: "teaching_proof",
      file_name: "teaching-cert.png",
      mime_type: "image/png",
      file_size_bytes: 12345,
      checksum_sha256: "abc123",
      storage_bucket: "tutor-credentials",
      storage_path: "acc-tutor-1/staging/1/teaching_proof/teaching-cert.png",
      upload_operation_id: "op-up-1",
    });

    render(<TutorProfileWorkspace />);
    const editBtn = await screen.findByRole("button", { name: /Chỉnh sửa hồ sơ/i });
    fireEvent.click(editBtn);
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));
    await screen.findByLabelText(/Loại giấy tờ muốn tải lên/i);

    fireEvent.change(screen.getByLabelText(/Loại giấy tờ muốn tải lên/i), {
      target: { value: "teaching_proof" },
    });
    const fileInput = screen.getByLabelText("Chọn tệp giấy tờ xác minh tải lên");
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], "teaching-cert.png", {
      type: "image/png",
    });
    fireEvent.change(fileInput, { target: { files: [pngFile] } });

    await waitFor(() => {
      expect(uploadCredentialFileMock).toHaveBeenCalledTimes(1);
    });
    expect(uploadCredentialFileMock.mock.calls[0][0].category).toBe("teaching_proof");
    await screen.findByText(/teaching-cert\.png/);

    const removeButtons = screen.getAllByRole("button", { name: /Gỡ tệp/i });
    fireEvent.click(removeButtons[removeButtons.length - 1]);
    expect(revokeObjectUrlMock).toHaveBeenCalledWith("blob:mock-1");
    expect(screen.queryByText(/teaching-cert\.png/)).toBeNull();
  });

  test("removing pending server credential requires confirmation dialog before calling deactivateCredential", async () => {
    const base = makeBaseProfileResponse();
    (base as { pending_revision: unknown }).pending_revision = {
      id: "rev-pending-1",
      tutor_profile_id: "tutor-uuid-1",
      account_id: "acc-tutor-1",
      revision_kind: "credential_update",
      moderated_only: true,
      review_version: 2,
      proposed_subjects: ["Toán", "Tiếng Anh"],
      proposed_grade_levels: ["grade_6", "grade_7"],
      proposed_bio: base.profile.approved_bio,
      proposed_teaching_methods: base.profile.approved_teaching_methods,
      proposed_strengths: base.profile.approved_strengths,
      proposed_has_experience: true,
      status: "pending",
      created_at: "2026-10-02T08:00:00Z",
      updated_at: "2026-10-02T08:00:00Z",
      credentials: [
        {
          id: "cred-pending-1",
          owner_type: "tutor_profile_revision",
          category: "teaching_proof",
          target_subjects: [],
          file_name: "chung-chi-moi.pdf",
          mime_type: "application/pdf",
          file_size_bytes: 4096,
          storage_path: "acc-tutor-1/revisions/2/chung-chi-moi.pdf",
          is_active: true,
          status: "pending",
          review_version: 2,
          created_at: "2026-10-02T08:00:00Z",
          uploaded_at: "2026-10-02T08:00:00Z",
        },
      ],
    };
    getMyTutorProfileMock.mockResolvedValue(base);

    render(<TutorProfileWorkspace />);
    const editBtn = await screen.findByRole("button", { name: /Chỉnh sửa hồ sơ/i });
    fireEvent.click(editBtn);
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));
    await screen.findAllByText(/chung-chi-moi\.pdf/);

    fireEvent.click(screen.getByRole("button", { name: /Gỡ tệp/i }));
    expect(deactivateCredentialMock).not.toHaveBeenCalled();
    await screen.findByText("Xác nhận gỡ giấy tờ chờ duyệt");

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận gỡ tệp" }));
    await waitFor(() => {
      expect(deactivateCredentialMock).toHaveBeenCalledWith("cred-pending-1");
    });
  });

  test("Step 2 -> Step 1 -> Step 2 resolves delayed signed URL without deadlock and Step 3 pill validates Step 2", async () => {
    let resolveThumb!: (v: { signed_url: string; expires_in: number; expires_in_seconds: number }) => void;
    createCredentialSignedUrlMock.mockImplementationOnce(
      () =>
        new Promise<{ signed_url: string; expires_in: number; expires_in_seconds: number }>((resolve) => {
          resolveThumb = resolve;
        })
    );

    render(<TutorProfileWorkspace />);
    const editBtn = await screen.findByRole("button", { name: /Chỉnh sửa hồ sơ/i });
    fireEvent.click(editBtn);
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));
    await screen.findByLabelText(/Họ và tên theo CCCD/i);

    // Bounce Step 2 -> Step 1 -> Step 2 while signed URL promise is still pending
    fireEvent.click(screen.getByRole("button", { name: "1. Giảng dạy & Giới thiệu" }));
    await screen.findByLabelText("Thêm môn dạy khác");
    fireEvent.click(screen.getByRole("button", { name: "2. Định danh, Học vấn & Giấy tờ" }));
    const instInput = await screen.findByLabelText(/Trường học \/ Đại học đang theo học/i);

    // Resolve signed URL after navigating back
    resolveThumb({
      signed_url: "https://signed.example.com/delayed-thumb.jpg",
      expires_in: 120,
      expires_in_seconds: 120,
    });
    await waitFor(() => {
      const thumbImg = screen.getByAltText(/cccd-mat-truoc\.jpg/) as HTMLImageElement;
      expect(thumbImg.src).toBe("https://signed.example.com/delayed-thumb.jpg");
    });

    // Clear Step 2 required field, go to Step 1, then click Step 3 pill -> redirects to Step 2 with error
    fireEvent.change(instInput, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "1. Giảng dạy & Giới thiệu" }));
    await screen.findByLabelText("Thêm môn dạy khác");
    fireEvent.click(screen.getByRole("button", { name: "3. Kiểm tra & Lưu" }));
    await screen.findByText(/Vui lòng nhập tên trường học hoặc đơn vị công tác/i);
  });

  test("switching accountId clears previous tutor PII and resets active editor state", async () => {
    const view = render(<TutorProfileWorkspace />);
    const editBtn = await screen.findByRole("button", { name: /Chỉnh sửa hồ sơ/i });
    fireEvent.click(editBtn);
    expect(screen.getByDisplayValue(/Kèm học sinh lớp 6/i)).toBeTruthy();

    const secondProfile = makeBaseProfileResponse();
    secondProfile.display_name = "Trần Minh Khoa";
    secondProfile.declared_full_name = "Trần Minh Khoa (CCCD mới)";
    secondProfile.profile.account_id = "acc-tutor-2";
    secondProfile.profile.tutor_code = "200002";
    getMyTutorProfileMock.mockResolvedValue(secondProfile);

    authMock.user = { id: "acc-tutor-2", email: "khoa@example.com" };
    authMock.profile = {
      id: "acc-tutor-2",
      display_name: "Trần Minh Khoa",
      full_name: "Trần Minh Khoa",
      email: "khoa@example.com",
      contact_phone: "0988777666",
      phone: "0988777666",
      avatar_url: null,
    };

    view.rerender(<TutorProfileWorkspace />);
    await screen.findByText(/Mã số:\s*200002/);
    expect(screen.queryByDisplayValue(/Kèm học sinh lớp 6/i)).toBeNull();
    expect(screen.queryByText("Nguyễn Thúy Hiền")).toBeNull();
  });

  test("recovers interrupted save draft and staged credentials from sessionStorage", async () => {
    window.sessionStorage.setItem(
      "tb_tutor_op_recovery_v1:acc-tutor-1:tutor_profile_save",
      JSON.stringify({
        accountId: "acc-tutor-1",
        flow: "tutor_profile_save",
        operationId: "op-rec-123",
        createdAt: new Date().toISOString(),
        draft: {
          bio: "Bản nháp đang lưu dở trước khi mất kết nối mạng.",
          teaching_methods: "Phương pháp cô đọng trọng tâm.",
          teaching_formats: ["online"],
          subjects: ["Toán"],
          grade_levels: ["grade_10"],
          staged_credentials: [
            {
              id: "cred-rec-1",
              category: "teaching_proof",
              file_name: "chung-chi-khoi-phuc.pdf",
              mime_type: "application/pdf",
              file_size_bytes: 2048,
              checksum_sha256: "rec-sha",
              storage_bucket: "tutor-credentials",
              storage_path: "acc-tutor-1/staging/99/teaching_proof/chung-chi-khoi-phuc.pdf",
              upload_operation_id: "op-up-99",
            },
          ],
        },
      })
    );

    render(<TutorProfileWorkspace />);
    await screen.findByText(/op-rec-123/i);
    expect(screen.getByDisplayValue("Bản nháp đang lưu dở trước khi mất kết nối mạng.")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "2. Định danh, Học vấn & Giấy tờ" }));
    await screen.findAllByText(/chung-chi-khoi-phuc\.pdf/);
  });

  test("thumbnail <img onError> on newly signed URL falls back cleanly without infinite loop and preserves URL constructor", async () => {
    expect(new URL("https://example.com/a.jpg").hostname).toBe("example.com");

    render(<TutorProfileWorkspace />);
    const editBtn = await screen.findByRole("button", { name: /Chỉnh sửa hồ sơ/i });
    fireEvent.click(editBtn);
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));

    const thumbImg = (await screen.findByAltText(/cccd-mat-truoc\.jpg/)) as HTMLImageElement;
    expect(createCredentialSignedUrlMock).toHaveBeenCalledTimes(1);

    // Firing image load error right after initial fetch immediately transitions to error fallback with 0 extra calls
    fireEvent.error(thumbImg);
    await screen.findByText(/Không tải được ảnh · Bấm để xem/);
    expect(createCredentialSignedUrlMock).toHaveBeenCalledTimes(1);
  });

  test("switching accountId during in-flight upload and save unlocks wizardBusy and blocks late banner leakage", async () => {
    let rejectUpload!: (err: unknown) => void;
    let resolveUpload!: (val: unknown) => void;
    uploadCredentialFileMock.mockImplementationOnce(
      () =>
        new Promise((resolve, reject) => {
          resolveUpload = resolve;
          rejectUpload = reject;
        })
    );
    let resolveSave!: (val: unknown) => void;
    saveMyTutorProfileMock.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSave = resolve;
        })
    );

    const view = render(<TutorProfileWorkspace />);
    fireEvent.click(await screen.findByRole("button", { name: /Chỉnh sửa hồ sơ/i }));

    // Trigger in-flight save + step back to Step 2? Simulate save directly after editing bio
    const bioInput = screen.getByLabelText(/Giới thiệu bản thân/i);
    fireEvent.change(bioInput, { target: { value: "Gia sư Toán chuyên luyện thi lớp 10 lâu năm." } });
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));

    // Start in-flight credential upload on account 1
    const fileInput = await screen.findByLabelText("Chọn tệp giấy tờ xác minh tải lên");
    const pngFile = new File([new Uint8Array([137, 80, 78, 71])], "late.png", { type: "image/png" });
    fireEvent.change(fileInput, { target: { files: [pngFile] } });
    await waitFor(() => expect(uploadCredentialFileMock).toHaveBeenCalledTimes(1));

    // Switch account mid-flight while uploadCredentialFile is still pending -> new account editor must NOT be stuck busy
    const secondProfile = makeBaseProfileResponse();
    secondProfile.display_name = "Trần Minh Khoa";
    secondProfile.declared_full_name = "Trần Minh Khoa";
    secondProfile.profile.account_id = "acc-tutor-2";
    secondProfile.profile.tutor_code = "200002";
    getMyTutorProfileMock.mockResolvedValueOnce(secondProfile);

    authMock.user = { id: "acc-tutor-2", email: "khoa@example.com" };
    authMock.profile = {
      id: "acc-tutor-2",
      display_name: "Trần Minh Khoa",
      full_name: "Trần Minh Khoa",
      email: "khoa@example.com",
      contact_phone: "0988777666",
      phone: "0988777666",
      avatar_url: null,
    };
    view.rerender(<TutorProfileWorkspace />);
    await screen.findByText(/Mã số:\s*200002/);

    // Resolve stale upload from account 1 and verify account 2 editor controls stay interactive
    resolveUpload({
      id: "cred-stale-1",
      category: "transcript",
      file_name: "late.png",
      mime_type: "image/png",
      file_size_bytes: 1024,
      checksum_sha256: "stale",
      storage_bucket: "tutor-credentials",
      storage_path: "acc-tutor-1/staging/1/transcript/late.png",
      upload_operation_id: "op-stale",
    });

    fireEvent.click(screen.getByRole("button", { name: /Chỉnh sửa hồ sơ/i }));
    const nextBtn = screen.getByRole("button", { name: /Tiếp tục/i }) as HTMLButtonElement;
    expect(nextBtn.disabled).toBe(false);

    // Trigger in-flight save on account 2, then switch to account 3 before save resolves -> no leaked banner on account 3
    fireEvent.change(screen.getByLabelText(/Giới thiệu bản thân/i), {
      target: { value: "Gia sư Khoa giảng dạy dễ hiểu tận tâm." },
    });
    fireEvent.click(nextBtn);
    await screen.findByLabelText(/Họ và tên theo CCCD/i);
    fireEvent.click(screen.getByRole("button", { name: /Tiếp tục/i }));
    await screen.findByText(/1\. Thông tin cập nhật ngay khi lưu/i);
    fireEvent.click(screen.getByRole("button", { name: /Lưu hồ sơ/i }));
    await waitFor(() => expect(saveMyTutorProfileMock).toHaveBeenCalledTimes(1));

    const thirdProfile = makeBaseProfileResponse();
    thirdProfile.display_name = "Lê Minh An";
    thirdProfile.profile.account_id = "acc-tutor-3";
    thirdProfile.profile.tutor_code = "300003";
    getMyTutorProfileMock.mockResolvedValueOnce(thirdProfile);
    authMock.user = { id: "acc-tutor-3", email: "an@example.com" };
    authMock.profile = {
      id: "acc-tutor-3",
      display_name: "Lê Minh An",
      full_name: "Lê Minh An",
      email: "an@example.com",
      contact_phone: "0977666555",
      phone: "0977666555",
      avatar_url: null,
    };
    view.rerender(<TutorProfileWorkspace />);
    await screen.findByText(/Mã số:\s*300003/);

    resolveSave({
      immediate_applied: true,
      revision_id: null,
      revision_status: null,
      message: "LEAKED_BANNER_FROM_ACC_2",
    });
    await Promise.resolve();
    expect(screen.queryByText("LEAKED_BANNER_FROM_ACC_2")).toBeNull();
    void rejectUpload;
  });
});
