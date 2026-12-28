import type { jsPDF as JsPdf } from "jspdf";
import { dayNumber, directionText, longDate, moodLabel, moodLevels, shortDate, summariseMoods, summarySentences, type MoodCheckin } from "./moodSummary";
import { describeEvent, isClosed, resolutionLabels, type AlertCase } from "./alertCases";
import { formatPhone } from "./studentDetails";

export type ReportStudent = {
  name: string;
  studentNumber: string | null;
  faculty?: string | null;
  age?: number | null;
  gender?: string | null;
  phone?: string | null;
  email?: string | null;
  guardianName?: string | null;
  guardianRelationship?: string | null;
  guardianPhone?: string | null;
};

const ink = "#1e1b4b", muted = "#5b6278", purple = "#635bdf", line = "#e4e2fb", pale = "#f7f6ff";
const left = 16, right = 194, width = right - left, bottom = 278;

/** Helvetica in a PDF covers Western letters only, so swap anything else for its closest match. */
function plain(value: string) {
  return value.replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, "-")
    .replace(/[^\x20-\xFF]/g, (letter) => letter.normalize("NFKD").replace(/[^\x20-\x7E]/g, "") || "?");
}

export async function createMoodReportPdf(input: {
  student: ReportStudent;
  includeContacts: boolean;
  from: string;
  to: string;
  checkins: MoodCheckin[];
  alerts?: AlertCase[];
  createdAt?: Date;
}) {
  const { jsPDF } = await import("jspdf");
  const doc: JsPdf = new jsPDF({ unit: "mm", format: "a4", compress: true });
  const { student } = input;
  const summary = summariseMoods(input.checkins, input.from, input.to);
  const created = input.createdAt ?? new Date();
  doc.setProperties({ title: `Student mood report - ${plain(student.name)}`, author: "JomLuah", creator: "JomLuah" });

  const write = (text: string, x: number, y: number, size = 10, color = ink, bold = false, align: "left" | "right" | "center" = "left") => {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(color).text(plain(text), x, y, { align });
  };
  const fit = (text: string, max: number, size: number, bold = false): string[] => {
    doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size);
    return doc.splitTextToSize(plain(text), max);
  };
  const box = (x: number, y: number, w: number, h: number, fill: string, border?: string) => {
    doc.setFillColor(fill).setDrawColor(border ?? fill).setLineWidth(0.25).roundedRect(x, y, w, h, 2.5, 2.5, border ? "FD" : "F");
  };
  const heading = (text: string, y: number) => write(text, left, y, 12.5, ink, true);

  // Title band
  doc.setFillColor(purple).rect(0, 0, 210, 34, "F");
  write("JomLuah!", left, 15, 19, "#ffffff", true);
  write("An AI Companion for Student Emotional Well-Being", left, 22, 9, "#e6e4ff");
  write("Student mood report", right, 15, 14, "#ffffff", true, "right");
  write(`${longDate(input.from)} to ${longDate(input.to)}`, right, 22, 9, "#e6e4ff", false, "right");
  write("Confidential. For the assigned counsellor only.", right, 27.5, 9, "#e6e4ff", false, "right");

  // Student
  let y = 45;
  const nameLines = fit(student.name, width, 17, true);
  nameLines.forEach((text, index) => write(text, left, y + index * 7, 17, ink, true));
  y += nameLines.length * 7 - 1;
  const studentRows: [string, string | null | undefined][] = [
    ["Student ID", student.studentNumber],
    ["Faculty", student.faculty],
    ["Age and gender", [student.age, student.gender].filter(Boolean).join(", ")],
  ];
  const contactRows: [string, string | null | undefined][] = input.includeContacts ? [
    ["Phone", student.phone && formatPhone(student.phone)],
    ["Email", student.email],
    ["Guardian", student.guardianName && `${student.guardianName}${student.guardianRelationship ? ` (${student.guardianRelationship})` : ""}`],
    ["Guardian's phone", student.guardianPhone && formatPhone(student.guardianPhone)],
  ] : [];
  const columns = [studentRows, contactRows].filter((rows) => rows.length);
  const columnWidth = (width - 10) / columns.length;
  const labelWidth = 31;
  const cells = columns.map((rows) => rows.map(([label, value]) => ({ label, lines: fit(value || "Not shared", columnWidth - labelWidth - 7, 9.5) })));
  const cardHeight = 7 + Math.max(...cells.map((rows) => rows.reduce((sum, row) => sum + row.lines.length * 4.4 + 2, 0)));
  box(left, y, width, cardHeight, pale, line);
  cells.forEach((rows, column) => {
    let rowY = y + 7.5;
    const x = left + 5 + column * columnWidth;
    for (const row of rows) {
      write(row.label, x, rowY, 9, muted);
      row.lines.forEach((text, index) => write(text, x + labelWidth, rowY + index * 4.4, 9.5, ink, true));
      rowY += row.lines.length * 4.4 + 2;
    }
  });
  y += cardHeight + 11;

  // Summary
  heading("Summary", y);
  y += 4;
  const tiles: [string, string][] = [
    ["Check-ins", String(summary.rows.length)],
    ["Average mood", summary.average === null ? "No data" : `${summary.average.toFixed(1)} / 5`],
    ["Most common mood", summary.mostCommon?.label ?? "No data"],
    ["Second half of period", summary.direction ? directionText[summary.direction] : "Too few to compare"],
  ];
  tiles.forEach(([label, value], index) => {
    const x = left + index * (width + 4) / 4, w = (width + 4) / 4 - 4;
    box(x, y, w, 19, "#ffffff", line);
    write(label, x + 4, y + 6.5, 8.5, muted);
    write(value, x + 4, y + 14, value.length > 12 ? 10 : 13.5, ink, true);
  });
  y += 26;
  for (const sentence of summarySentences(summary)) {
    for (const text of fit(sentence, width, 10)) { write(text, left, y, 10); y += 5; }
  }
  y += 7;

  if (summary.rows.length) {
    // Mood over time: one point per day, a gap where the student did not check in for a while.
    heading("Mood over time", y);
    write("Average for each day", right, y, 8.5, muted, false, "right");
    y += 6;
    const chart = { x: left + 15, y, w: width - 18, h: 42 };
    const start = dayNumber(input.from), span = Math.max(1, summary.totalDays - 1);
    const px = (day: string) => chart.x + (summary.totalDays === 1 ? 0.5 : (dayNumber(day) - start) / span) * chart.w;
    const py = (score: number) => chart.y + chart.h - ((score - 1.6) / 3.8) * chart.h;
    for (const level of moodLevels) {
      doc.setDrawColor("#e9e8f4").setLineWidth(0.2).line(chart.x, py(level.score), chart.x + chart.w, py(level.score));
      write(level.label, chart.x - 3, py(level.score) + 1.2, 8.5, muted, false, "right");
    }
    doc.setDrawColor(purple).setLineWidth(0.6).setLineCap("round").setLineJoin("round");
    summary.days.forEach((point, index) => {
      const before = summary.days[index - 1];
      if (before && dayNumber(point.day) - dayNumber(before.day) <= 7) doc.line(px(before.day), py(before.average), px(point.day), py(point.average));
    });
    const radius = summary.days.length > 45 ? 0.8 : 1.2;
    doc.setFillColor(purple).setDrawColor("#ffffff").setLineWidth(0.35);
    for (const point of summary.days) doc.circle(px(point.day), py(point.average), radius, "FD");
    const ticks = Math.min(5, summary.totalDays);
    for (let tick = 0; tick < ticks; tick++) {
      const offset = ticks === 1 ? 0 : Math.round(tick * span / (ticks - 1));
      const day = new Date((start + offset) * 86_400_000).toISOString().slice(0, 10);
      write(shortDate(day), px(day), chart.y + chart.h + 5, 8.5, muted, false, tick === 0 ? "left" : tick === ticks - 1 ? "right" : "center");
    }
    y += chart.h + 16;

    // How often each mood was picked, beside mornings against evenings.
    heading("How often each mood was picked", y);
    write("Time of day", left + 116, y, 12.5, ink, true);
    y += 8;
    const most = Math.max(...summary.levels.map((level) => level.count), 1);
    summary.levels.forEach((level, index) => {
      const rowY = y + index * 7.5;
      write(level.label, left, rowY, 9.5);
      if (level.count) doc.setFillColor(level.color).setDrawColor(level.color).roundedRect(left + 16, rowY - 3.6, Math.max(2, level.count / most * 58), 4.8, 1, 1, "F");
      write(`${level.count} (${Math.round(level.share * 100)}%)`, left + 18 + (level.count ? Math.max(2, level.count / most * 58) : 0), rowY, 9, muted);
    });
    ([["Morning", summary.morning], ["Evening", summary.evening]] as const).forEach(([label, value], index) => {
      const rowY = y + index * 7.5;
      write(label, left + 116, rowY, 9.5);
      write(value === null ? "No check-ins" : `${value.toFixed(1)} / 5 on average`, right, rowY, 9.5, ink, true, "right");
      doc.setDrawColor(line).setLineWidth(0.25).line(left + 116, rowY + 2.6, right, rowY + 2.6);
    });

    // Every check-in, one day per row.
    doc.addPage();
    y = 22;
    const table = [left, left + 58, left + 118];
    const tableHead = (title: string) => {
      heading(title, y);
      y += 5;
      box(left, y, width, 8, pale);
      ["Date", "Morning", "Evening"].forEach((text, index) => write(text, table[index] + 4, y + 5.3, 9, muted, true));
      y += 8;
    };
    tableHead("All check-ins");
    for (const { day, entries } of summary.days) {
      if (y + 6.5 > bottom) { doc.addPage(); y = 22; tableHead("All check-ins, continued"); }
      write(longDate(day), table[0] + 4, y + 4.5, 9.5);
      (["morning", "evening"] as const).forEach((period, index) => {
        const entry = entries.find((row) => row.period === period);
        const x = table[index + 1] + 4;
        if (!entry) return write("-", x, y + 4.5, 9.5, muted);
        const label = moodLabel(entry);
        doc.setFillColor(moodLevels.find((level) => level.label === label)?.color ?? line).circle(x + 1.4, y + 3.3, 1.4, "F");
        write(`${label} (${entry.mood_score} / 5)`, x + 5, y + 4.5, 9.5);
      });
      y += 6.5;
      doc.setDrawColor("#eeedf8").setLineWidth(0.2).line(left, y, right, y);
    }
    y += 11;
  }

  // Safety alerts and what was done about each
  const time = (value: string) => new Date(value).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
  const alerts = input.alerts ?? [];
  const room = (needed: number) => { if (y + needed > bottom) { doc.addPage(); y = 22; } };
  if (alerts.length) {
    room(34);
    heading("Safety alerts", y);
    y += 5;
    for (const alert of alerts) {
      room(26);
      const status = alert.status === "resolved" ? `Resolved: ${alert.resolution ? resolutionLabels[alert.resolution] : ""}` : isClosed(alert.status) ? "Acknowledged" : { open: "New", seen: "Seen, not contacted yet", contacted: "Contacted, still open" }[alert.status as "open" | "seen" | "contacted"];
      box(left, y, width, 9, "#fff1f2");
      write(`Possible suicide risk, ${time(alert.last_occurred_at)}`, left + 4, y + 5.9, 9.5, ink, true);
      write(status, right - 4, y + 5.9, 9.5, ink, true, "right");
      y += 14.5;
      for (const event of alert.events) {
        const notes = [...(event.note ? fit(event.note, width - 50, 9.5) : []), ...(event.follow_up_on ? [`Follow up on ${longDate(event.follow_up_on)}`] : [])];
        // Keep an entry and its note on one page unless the note is very long.
        room(Math.min(60, 6 + notes.length * 4.7));
        write(time(event.at), left + 4, y, 8.5, muted);
        write(`${describeEvent(event)}${event.by ? ` (${event.by})` : ""}`, left + 46, y, 9.5, ink, true);
        y += 4.7;
        for (const text of notes) { room(5); write(text, left + 46, y, 9.5); y += 4.7; }
        y += 1.6;
      }
      y += 4;
    }
    y += 6;
  }

  // Space to write by hand during the session
  if (y + 53 > bottom) { doc.addPage(); y = 22; }
  heading("Counsellor's notes", y);
  doc.setDrawColor("#cfcce8").setLineWidth(0.2);
  for (let row = 1; row <= 4; row++) doc.line(left, y + row * 8, right, y + row * 8);
  y += 48;
  doc.line(left, y, left + 80, y).line(right - 50, y, right, y);
  write("Counsellor's name and signature", left, y + 5, 8.5, muted);
  write("Date", right - 50, y + 5, 8.5, muted);

  const pages = doc.getNumberOfPages();
  const stamp = created.toLocaleString("en-GB", { day: "numeric", month: "long", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true });
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page).setDrawColor(line).setLineWidth(0.25).line(left, 284, right, 284);
    write("Moods are chosen by the student and are not a diagnosis. Chats and diaries are not included.", left, 288.5, 8, muted);
    write(`${student.name.length > 44 ? `${student.name.slice(0, 44)}...` : student.name}. Created ${stamp}.`, left, 292.5, 8, muted);
    write(`Page ${page} of ${pages}`, right, 288.5, 8, muted, false, "right");
  }
  return doc.output("blob");
}
