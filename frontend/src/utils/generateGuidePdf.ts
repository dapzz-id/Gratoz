import { ALL_ROLE_ORDER, ROLE_GUIDES, type RoleGuide } from '../data/roleGuides';
import type { UserRole } from '../types/gratoz';

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return [11, 122, 75];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function sanitizeFilename(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function formatDateId(date: Date): string {
  try {
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function drawRoleGuideSection(
  doc: import('jspdf').jsPDF,
  guide: RoleGuide,
  startOnNewPage: boolean,
  recipientName?: string
) {
  if (startOnNewPage) {
    doc.addPage();
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 18;
  const [ar, ag, ab] = hexToRgb(guide.accentHex);

  const ensureSpace = (neededMm: number, currentY: number): number => {
    if (currentY + neededMm <= bottomLimit) return currentY;
    doc.addPage();
    // Subtle continuation strip on overflow pages
    doc.setFillColor(ar, ag, ab);
    doc.rect(0, 0, pageWidth, 8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(`GRATOZ  •  ${guide.title}`, marginX, 5.5);
    return 18;
  };

  // Hero header block
  doc.setFillColor(ar, ag, ab);
  doc.roundedRect(0, 0, pageWidth, 42, 0, 0, 'F');

  // Subtle gold accent stripe
  doc.setFillColor(245, 183, 0);
  doc.rect(0, 42, pageWidth, 2.2, 'F');

  // Brand mark pill
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(marginX, 9, 28, 7.5, 2, 2, 'F');
  doc.setTextColor(ar, ag, ab);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('GRATOZ', marginX + 14, 14.3, { align: 'center' });

  // Role badge pill on right
  doc.setFillColor(245, 183, 0);
  doc.roundedRect(pageWidth - marginX - 38, 9.5, 38, 6.8, 3, 3, 'F');
  doc.setTextColor(4, 75, 47);
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  doc.text(guide.badgeLabel, pageWidth - marginX - 19, 14.0, { align: 'center' });

  // Title & subtitle
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15.5);
  const titleLines = doc.splitTextToSize(guide.title, contentWidth) as string[];
  doc.text(titleLines, marginX, 24.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.2);
  doc.setTextColor(232, 248, 240);
  const subLines = doc.splitTextToSize(guide.subtitle, contentWidth) as string[];
  doc.text(subLines.slice(0, 2), marginX, 31.5 + (titleLines.length > 1 ? 5 : 0));

  let y = 52;

  // Meta strip
  doc.setFillColor(244, 248, 245);
  doc.setDrawColor(214, 232, 222);
  doc.roundedRect(marginX, y, contentWidth, 11, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(4, 75, 47);
  const recipientText = recipientName ? `Disiapkan untuk: ${recipientName}` : `Kategori: ${guide.shortLabel}`;
  doc.text(recipientText, marginX + 4, y + 6.8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(71, 85, 105);
  doc.text(`Diperbarui: ${formatDateId(new Date())}`, pageWidth - marginX - 4, y + 6.8, {
    align: 'right',
  });
  y += 17;

  // Overview
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('1. Ringkasan Peran', marginX, y);
  y += 2;
  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, marginX + 26, y);
  y += 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const overviewLines = doc.splitTextToSize(guide.overview, contentWidth) as string[];
  doc.text(overviewLines, marginX, y);
  y += overviewLines.length * 4.8 + 6;

  // Quick Steps
  y = ensureSpace(24, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('2. Langkah Utama Penggunaan', marginX, y);
  y += 2;
  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, marginX + 26, y);
  y += 6;

  guide.quickSteps.forEach((step, idx) => {
    const descLines = doc.splitTextToSize(step.description, contentWidth - 13) as string[];
    const cardHeight = Math.max(15, 8 + descLines.length * 4.4);
    y = ensureSpace(cardHeight + 3, y);

    doc.setFillColor(250, 252, 251);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, contentWidth, cardHeight, 2.2, 2.2, 'FD');

    // Number badge
    doc.setFillColor(ar, ag, ab);
    doc.circle(marginX + 6.5, y + 7.2, 3.8, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(String(idx + 1), marginX + 6.5, y + 8.3, { align: 'center' });

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.text(step.title, marginX + 13, y + 6);

    doc.setTextColor(71, 85, 105);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.8);
    doc.text(descLines, marginX + 13, y + 10.7);

    y += cardHeight + 3;
  });

  y += 4;

  // Feature Sections
  y = ensureSpace(24, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Panduan Fitur per Modul', marginX, y);
  y += 2;
  doc.setDrawColor(ar, ag, ab);
  doc.setLineWidth(0.7);
  doc.line(marginX, y, marginX + 26, y);
  y += 6;

  guide.sections.forEach((sec) => {
    y = ensureSpace(16, y);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.8);
    doc.setTextColor(ar, ag, ab);
    doc.text(sec.title, marginX, y);
    y += 5;

    sec.items.forEach((item) => {
      const lines = doc.splitTextToSize(item, contentWidth - 7) as string[];
      y = ensureSpace(lines.length * 4.5 + 2, y);
      doc.setFillColor(ar, ag, ab);
      doc.circle(marginX + 2.2, y - 1.1, 1.0, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(51, 65, 85);
      doc.text(lines, marginX + 6, y);
      y += lines.length * 4.5 + 1.4;
    });
    y += 3;
  });

  // Security & Best Practice Tips
  const tipLinesAll = guide.tips.map((t) => doc.splitTextToSize(t, contentWidth - 10) as string[]);
  const tipsBoxHeight =
    11 + tipLinesAll.reduce((acc, lines) => acc + lines.length * 4.4 + 2, 0);
  y = ensureSpace(Math.min(tipsBoxHeight + 6, 90), y);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text('4. Tips Keamanan & Praktik Terbaik', marginX, y);
  y += 2;
  doc.setDrawColor(245, 183, 0);
  doc.setLineWidth(0.9);
  doc.line(marginX, y, marginX + 26, y);
  y += 5;

  guide.tips.forEach((_, idx) => {
    const lines = tipLinesAll[idx];
    const rowH = lines.length * 4.4 + 3.5;
    y = ensureSpace(rowH + 1.5, y);
    doc.setFillColor(255, 250, 232);
    doc.setDrawColor(245, 224, 152);
    doc.setLineWidth(0.25);
    doc.roundedRect(marginX, y, contentWidth, rowH, 1.8, 1.8, 'FD');

    doc.setFillColor(217, 155, 0);
    doc.circle(marginX + 4.5, y + 4.3, 1.3, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.9);
    doc.setTextColor(78, 52, 8);
    doc.text(lines, marginX + 8.5, y + 5.2);
    y += rowH + 1.8;
  });
}

function addPageFooters(doc: import('jspdf').jsPDF) {
  const totalPages = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 16;

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 12, pageWidth - marginX, pageHeight - 12);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.8);
    doc.setTextColor(100, 116, 139);
    doc.text('GRATOZ — Manfaat Nyata. Peluang Bersama.  •  Panduan Pengguna Resmi', marginX, pageHeight - 7.5);
    doc.text(`Halaman ${i} dari ${totalPages}`, pageWidth - marginX, pageHeight - 7.5, {
      align: 'right',
    });
  }
}

export async function downloadRoleGuidePdf(
  role: UserRole,
  recipientName?: string
): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const guide = ROLE_GUIDES[role] || ROLE_GUIDES.member;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  drawRoleGuideSection(doc, guide, false, recipientName);
  addPageFooters(doc);
  const filename = `GRATOZ-Panduan-${sanitizeFilename(guide.shortLabel)}.pdf`;
  doc.save(filename);
  return filename;
}

export async function downloadAllGuidesPdf(
  roles: UserRole[] = ALL_ROLE_ORDER,
  recipientName?: string
): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const list = roles.length > 0 ? roles : ALL_ROLE_ORDER;

  // Cover page when bundling multiple roles
  if (list.length > 1) {
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFillColor(4, 75, 47);
    doc.rect(0, 0, pageWidth, pageHeight, 'F');

    doc.setFillColor(245, 183, 0);
    doc.rect(0, pageHeight * 0.62, pageWidth, 4, 'F');

    doc.setFillColor(255, 255, 255);
    doc.roundedRect(22, 48, 46, 13, 4, 4, 'F');
    doc.setTextColor(4, 75, 47);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text('GRATOZ', 45, 56.8, { align: 'center' });

    doc.setTextColor(255, 255, 255);
    doc.setFontSize(28);
    doc.setFont('helvetica', 'bold');
    doc.text('Buku Panduan', 22, 92);
    doc.setTextColor(255, 210, 63);
    doc.text('Pengguna GRATOZ', 22, 105);

    doc.setTextColor(220, 245, 232);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    const intro = doc.splitTextToSize(
      'Panduan lengkap operasional & penggunaan untuk setiap kategori peran di ekosistem GRATOZ.',
      pageWidth - 44
    ) as string[];
    doc.text(intro, 22, 122);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(255, 255, 255);
    doc.text('Cakupan Peran:', 22, 152);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.2);
    doc.setTextColor(220, 245, 232);
    list.forEach((r, idx) => {
      doc.text(`${idx + 1}.  ${ROLE_GUIDES[r].title}`, 26, 161 + idx * 7.5);
    });

    doc.setFontSize(9.5);
    doc.setTextColor(190, 225, 205);
    if (recipientName) {
      doc.text(`Diunduh oleh: ${recipientName}`, 22, pageHeight - 36);
    }
    doc.text(`Tanggal terbit: ${formatDateId(new Date())}`, 22, pageHeight - 28);
  }

  list.forEach((r, idx) => {
    const startNewPage = list.length > 1 || idx > 0;
    drawRoleGuideSection(doc, ROLE_GUIDES[r], startNewPage, recipientName);
  });

  addPageFooters(doc);
  const filename =
    list.length === ALL_ROLE_ORDER.length
      ? 'GRATOZ-Panduan-Semua-Peran.pdf'
      : 'GRATOZ-Panduan-Pengguna.pdf';
  doc.save(filename);
  return filename;
}
