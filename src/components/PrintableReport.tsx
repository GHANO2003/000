import React from 'react';
import { ReportRow } from '../types/attendance';

interface PrintableReportProps {
  reportRef: React.RefObject<HTMLDivElement | null>;
  title: string;
  periodLabel: string;
  generatedAtLabel: string;
  rows: ReportRow[];
  summary: {
    presentCount: number;
    notCheckedOutCount: number;
    absentCount: number;
  };
}

/**
 * Uses explicit hex colors so html-to-image / PDF export renders reliably
 * across all browsers without Tailwind v4 oklch parsing edge cases.
 */
export function PrintableReport({
  reportRef,
  title,
  periodLabel,
  generatedAtLabel,
  rows,
  summary,
}: PrintableReportProps) {
  return (
    <div
      style={{
        position: 'fixed',
        left: '-99999px',
        top: 0,
        width: '900px',
        pointerEvents: 'none',
        zIndex: -1,
      }}
      aria-hidden="true"
    >
      <div
        ref={reportRef}
        dir="rtl"
        style={{
          backgroundColor: '#ffffff',
          color: '#0f172a',
          padding: '32px',
          fontFamily: '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif',
          width: '900px',
        }}
      >
        <div
          style={{
            borderBottom: '2px solid #0f172a',
            paddingBottom: '16px',
            marginBottom: '20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
          }}
        >
          <div>
            <h1 style={{ fontSize: '22px', fontWeight: 700, margin: '0 0 6px 0' }}>
              {title}
            </h1>
            <p style={{ fontSize: '13px', color: '#475569', margin: 0 }}>
              الفترة: {periodLabel}
            </p>
          </div>
          <div style={{ textAlign: 'left', fontSize: '12px', color: '#64748b' }}>
            <div>تاريخ التصدير: {generatedAtLabel}</div>
            <div>إجمالي السجلات: {rows.length}</div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            gap: '16px',
            marginBottom: '20px',
            fontSize: '13px',
            color: '#334155',
          }}
        >
          <span>الحضور المكتمل: {summary.presentCount}</span>
          <span>·</span>
          <span>لم يسجل الخروج: {summary.notCheckedOutCount}</span>
          <span>·</span>
          <span>الغياب: {summary.absentCount}</span>
        </div>

        <table
          style={{
            width: '100%',
            borderCollapse: 'collapse',
            fontSize: '13px',
          }}
        >
          <thead>
            <tr style={{ backgroundColor: '#f1f5f9', color: '#0f172a' }}>
              <th
                style={{
                  border: '1px solid #cbd5e1',
                  padding: '10px 12px',
                  textAlign: 'right',
                  fontWeight: 700,
                }}
              >
                اسم الموظف
              </th>
              <th
                style={{
                  border: '1px solid #cbd5e1',
                  padding: '10px 12px',
                  textAlign: 'right',
                  fontWeight: 700,
                }}
              >
                التاريخ
              </th>
              <th
                style={{
                  border: '1px solid #cbd5e1',
                  padding: '10px 12px',
                  textAlign: 'right',
                  fontWeight: 700,
                }}
              >
                وقت الدخول
              </th>
              <th
                style={{
                  border: '1px solid #cbd5e1',
                  padding: '10px 12px',
                  textAlign: 'right',
                  fontWeight: 700,
                }}
              >
                وقت الخروج
              </th>
              <th
                style={{
                  border: '1px solid #cbd5e1',
                  padding: '10px 12px',
                  textAlign: 'right',
                  fontWeight: 700,
                }}
              >
                مدة العمل
              </th>
              <th
                style={{
                  border: '1px solid #cbd5e1',
                  padding: '10px 12px',
                  textAlign: 'right',
                  fontWeight: 700,
                }}
              >
                الحالة
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, idx) => (
              <tr
                key={`${row.employeeId}_${row.date}_${idx}`}
                style={{
                  backgroundColor: idx % 2 === 0 ? '#ffffff' : '#f8fafc',
                }}
              >
                <td
                  style={{
                    border: '1px solid #e2e8f0',
                    padding: '9px 12px',
                    fontWeight: 600,
                  }}
                >
                  {row.employeeName}
                </td>
                <td style={{ border: '1px solid #e2e8f0', padding: '9px 12px' }}>
                  {row.formattedDate}
                </td>
                <td style={{ border: '1px solid #e2e8f0', padding: '9px 12px' }}>
                  {row.checkInTime}
                </td>
                <td style={{ border: '1px solid #e2e8f0', padding: '9px 12px' }}>
                  {row.checkOutTime}
                </td>
                <td style={{ border: '1px solid #e2e8f0', padding: '9px 12px' }}>
                  {row.durationText}
                </td>
                <td
                  style={{
                    border: '1px solid #e2e8f0',
                    padding: '9px 12px',
                    color:
                      row.status === 'present'
                        ? '#15803d'
                        : row.status === 'not_checked_out'
                          ? '#b45309'
                          : '#b91c1c',
                    fontWeight: 600,
                  }}
                >
                  {row.statusLabel}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
