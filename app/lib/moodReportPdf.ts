export type MoodReportCheckin = {
  checkin_date: string;
  period: "morning" | "evening";
  mood_score: number;
  mood_label: string;
  submitted_at: string;
};

function pdfText(value: string | number) {
  return String(value).normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-")
    .replace(/[^\x20-\x7E]/g, " ").replaceAll("\\", "\\\\").replaceAll("(", "\\(").replaceAll(")", "\\)");
}

function line(text: string, x: number, y: number, size = 10, font = "F1") {
  return `BT /${font} ${size} Tf ${x} ${y} Td (${pdfText(text)}) Tj ET\n`;
}

export function createMoodReportPdf(input: {
  studentName: string;
  studentNumber: string;
  from: string;
  to: string;
  checkins: MoodReportCheckin[];
}) {
  const sorted = [...input.checkins].sort((a, b) => `${a.checkin_date}-${a.period}`.localeCompare(`${b.checkin_date}-${b.period}`));
  const average = sorted.length ? (sorted.reduce((sum, row) => sum + row.mood_score, 0) / sorted.length).toFixed(2) : "No data";
  const rows = [
    "JomLuah - Individual Mood Report", "", `Student: ${input.studentName || "Name not set"}`,
    `Student number: ${input.studentNumber}`, `Report period: ${input.from} to ${input.to}`,
    `Mood check-ins: ${sorted.length}`, `Average score: ${average}${sorted.length ? " / 5" : ""}`,
    "", "Date                 Period             Mood         Score", "-------------------------------------------------------------",
    ...(sorted.length ? sorted.map((row) => `${row.checkin_date.padEnd(21)} ${row.period.padEnd(18)} ${(row.mood_label || "").padEnd(12)} ${row.mood_score} / 5`) : ["No mood check-ins were logged during this period."]),
    "", "This report contains numeric mood check-ins only.", "Private chat and diary content are not included.",
  ];
  const pages: string[][] = [];
  for (let index = 0; index < rows.length; index += 48) pages.push(rows.slice(index, index + 48));

  const objects: string[] = [];
  objects[1] = "<< /Type /Catalog /Pages 2 0 R >>";
  objects[3] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>";
  objects[4] = "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>";
  const pageIds: number[] = [];
  pages.forEach((pageRows, pageIndex) => {
    const pageId = 5 + pageIndex * 2;
    const contentId = pageId + 1;
    pageIds.push(pageId);
    let content = "";
    pageRows.forEach((text, rowIndex) => {
      const title = pageIndex === 0 && rowIndex === 0;
      content += line(text, 54, 746 - rowIndex * 14, title ? 16 : 10, title ? "F2" : "F1");
    });
    objects[pageId] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects[contentId] = `<< /Length ${content.length} >>\nstream\n${content}endstream`;
  });
  objects[2] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(" ")}] /Count ${pageIds.length} >>`;

  let pdf = "%PDF-1.4\n%JomLuah\n";
  const offsets = [0];
  for (let id = 1; id < objects.length; id += 1) {
    offsets[id] = pdf.length;
    pdf += `${id} 0 obj\n${objects[id]}\nendobj\n`;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length}\n0000000000 65535 f \n`;
  for (let id = 1; id < objects.length; id += 1) pdf += `${String(offsets[id]).padStart(10, "0")} 00000 n \n`;
  pdf += `trailer\n<< /Size ${objects.length} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return new Blob([pdf], { type: "application/pdf" });
}
