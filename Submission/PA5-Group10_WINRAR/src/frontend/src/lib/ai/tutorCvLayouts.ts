/** Three deterministic CV layouts; random selection changes presentation, never profile facts. */
export const CV_LAYOUTS = ["charcoal-sidebar", "blue-columns", "burgundy-header"] as const;
export type CvLayout = typeof CV_LAYOUTS[number];
export interface TutorCvData {
  full_name: string;
  initials: string;
  headline: string;
  applicant_group_label: string;
  institution: string;
  academic_details: string;
  subjects: string[];
  grade_levels_display: string[];
  teaching_formats_display: string[];
  teaching_areas: string[];
  bio_summary: string;
  teaching_methods: string;
  strengths: string;
  experience_summary: string;
  verified_badge: string;
}

export function renderCvPng(cv: TutorCvData, layout: CvLayout): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1200;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Không thể tạo ảnh CV trên trình duyệt này.");
  const font = '"Inter", system-ui, -apple-system, "Segoe UI", sans-serif';
  const wrap = (text: string, width: number, size: number, bold = false): string[] => {
    ctx.font = `${bold ? "bold " : ""}${size}px ${font}`;
    const lines: string[] = [];
    for (const paragraph of text.split(/\r?\n/)) {
      let current = "";
      for (const word of paragraph.split(/\s+/).filter(Boolean)) {
        if (current && ctx.measureText(current + " " + word).width > width) {
          lines.push(current); current = "";
        }
        for (const char of word) {
          if (current && ctx.measureText(current + char).width > width) {
            lines.push(current); current = "";
          }
          current += char;
        }
        current += " ";
      }
      if (current.trim()) lines.push(current.trim());
    }
    return lines;
  };
  type Section = { title: string; text: string[] };
  const education: Section = {title: "Học vấn & chuyên môn", text: [cv.institution, cv.applicant_group_label, cv.academic_details]};
  const teaching: Section = {title: "Thông tin giảng dạy", text: ["Môn dạy: " + cv.subjects.join(", "), "Khối lớp: " + cv.grade_levels_display.join(", "), "Hình thức: " + cv.teaching_formats_display.join(", "), ...(cv.teaching_areas.length ? ["Khu vực: " + cv.teaching_areas.join(", ")] : [])]};
  const bio: Section = {title: "Giới thiệu", text: [cv.bio_summary]};
  const methods: Section = {title: "Phương pháp giảng dạy", text: [cv.teaching_methods]};
  const strengths: Section = {title: "Điểm mạnh", text: [cv.strengths]};
  const experience: Section = {title: "Kinh nghiệm giảng dạy", text: [cv.experience_summary]};
  const sidebar = layout === "charcoal-sidebar";
  const columns = layout === "blue-columns";
  const accent = sidebar ? "#26313b" : columns ? "#214aa5" : "#7d2941";
  const nameX = sidebar ? 432 : 224;
  const nameWidth = 1136 - nameX;
  const nameLines = wrap(cv.full_name, nameWidth, 42, true);
  const subtitleLines = wrap(cv.headline + " · " + cv.verified_badge, nameWidth, 21);
  const headerHeight = Math.max(220, 80 + nameLines.length * 52 + subtitleLines.length * 32);
  const top = headerHeight + 56;
  const left = sidebar ? [education, teaching] : columns ? [education, teaching, experience] : [];
  const right = sidebar ? [bio, methods, strengths, experience] : columns ? [bio, methods, strengths] : [education, teaching, bio, methods, strengths, experience];
  const leftWidth = sidebar ? 256 : 492;
  const rightWidth = sidebar ? 704 : columns ? 492 : 1072;
  const measure = (sections: Section[], width: number) => sections.reduce((h, section) => {
    const text = section.text.filter(Boolean);
    if (!text.length) return h;
    return h + wrap(section.title, width, 22, true).length * 30 + 24 + text.reduce((sum, p) => sum + wrap(p, width, 23).length * 34 + 12, 0) + 26;
  }, 0);
  canvas.height = Math.max(1500, top + Math.max(measure(left, leftWidth), measure(right, rightWidth)) + 150);
  // Resizing clears the context; set every drawing style explicitly below.
  ctx.fillStyle = "#ffffff"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = accent;
  if (sidebar) ctx.fillRect(0, 0, 352, canvas.height);
  else ctx.fillRect(0, 0, 1200, headerHeight);
  ctx.fillStyle = sidebar ? "#26313b" : "#ffffff";
  ctx.font = `bold 42px ${font}`;
  let y = 82;
  for (const line of nameLines) {ctx.fillText(line, nameX, y); y += 52;}
  ctx.font = `21px ${font}`;
  for (const line of subtitleLines) {ctx.fillText(line, nameX, y + 8); y += 32;}
  ctx.fillStyle = sidebar ? "#e3d4ad" : "#f5eee3";
  ctx.beginPath();ctx.arc(sidebar ? 176 : 120, 106, 56, 0, Math.PI * 2);ctx.fill();
  ctx.fillStyle = accent;ctx.font = `bold 34px ${font}`;ctx.textAlign = "center";
  ctx.fillText(cv.initials, sidebar ? 176 : 120, 118);ctx.textAlign = "left";
  const draw = (sections: Section[], x: number, width: number, dark: boolean) => {
    let cursor = top;
    for (const section of sections) {
      const paragraphs = section.text.filter(Boolean);
      if (!paragraphs.length) continue;
      ctx.fillStyle = dark ? "#f0dfb1" : accent;ctx.font = `bold 22px ${font}`;
      for (const line of wrap(section.title, width, 22, true)) {ctx.fillText(line, x, cursor);cursor += 30;}
      ctx.strokeStyle = dark ? "#69747d" : "#d8dee5";ctx.beginPath();ctx.moveTo(x,cursor-14);ctx.lineTo(x+width,cursor-14);ctx.stroke();cursor += 24;
      ctx.fillStyle = dark ? "#ffffff" : "#273342";ctx.font = `23px ${font}`;
      for (const paragraph of paragraphs) {
        for (const line of wrap(paragraph,width,23)) {ctx.fillText(line,x,cursor);cursor += 34;}
        cursor += 12;
      }
      cursor += 26;
    }
  };
  draw(left, sidebar ? 48 : 64, leftWidth, sidebar);
  draw(right, sidebar ? 416 : columns ? 644 : 64, rightWidth, false);
  ctx.fillStyle = sidebar ? "#46526a" : accent;ctx.font = `18px ${font}`;
  ctx.fillText("TutorBridge · Thông tin được lấy từ hồ sơ gia sư",sidebar ? 416 : 64,canvas.height-54);
  return canvas.toDataURL("image/png");
}
