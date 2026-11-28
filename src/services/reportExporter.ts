import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import { toPng } from 'html-to-image';
import { ReportRow } from '../types/attendance';

export function exportAttendanceToExcel(
  rows: ReportRow[],
  filenameBase: string,
): void {
  const sheetData = rows.map((row) => ({
    'اسم الموظف': row.employeeName,
    التاريخ: row.formattedDate,
    'وقت الدخول': row.checkInTime,
    'وقت الخروج': row.checkOutTime,
    'مدة العمل': row.durationText,
    الحالة: row.statusLabel,
  }));

  const worksheet = XLSX.utils.json_to_sheet(sheetData);
  worksheet['!cols'] = [
    { wch: 24 },
    { wch: 14 },
    { wch: 14 },
    { wch: 14 },
    { wch: 22 },
    { wch: 18 },
  ];

  // Enable right-to-left display inside Excel
  worksheet['!views'] = [{ rightToLeft: true }];

  const workbook = XLSX.utils.book_new();
  workbook.Workbook = { Views: [{ RTL: true }] };
  XLSX.utils.book_append_sheet(workbook, worksheet, 'سجل الحضور');

  XLSX.writeFile(workbook, `${filenameBase}.xlsx`);
}

export async function exportReportElementToPdf(
  element: HTMLElement,
  filenameBase: string,
): Promise<void> {
  const dataUrl = await toPng(element, {
    quality: 1,
    pixelRatio: 2,
    backgroundColor: '#ffffff',
  });

  const img = new Image();
  img.src = dataUrl;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error('تعذر تجهيز صورة التقرير للتصدير'));
  });

  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 10;
  const usableWidth = pageWidth - margin * 2;
  const imgHeightMm = (img.height * usableWidth) / img.width;
  const usablePageHeight = pageHeight - margin * 2;

  let remainingHeight = imgHeightMm;
  let positionY = margin;

  pdf.addImage(dataUrl, 'PNG', margin, positionY, usableWidth, imgHeightMm);
  remainingHeight -= usablePageHeight;

  while (remainingHeight > 0) {
    positionY = margin - (imgHeightMm - remainingHeight);
    pdf.addPage();
    pdf.addImage(dataUrl, 'PNG', margin, positionY, usableWidth, imgHeightMm);
    remainingHeight -= usablePageHeight;
  }

  pdf.save(`${filenameBase}.pdf`);
}
