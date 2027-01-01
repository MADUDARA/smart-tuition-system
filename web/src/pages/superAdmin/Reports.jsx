import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Box,
  Typography,
  Button,
  Avatar,
  MenuItem,
  Select,
  FormControl,
  InputLabel,
  Snackbar,
  Alert,
  TextField,
  Paper,
  Grid,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Chip,
  CircularProgress,
} from '@mui/material';
import { PDFDownloadLink, Document, Page, Text, View, StyleSheet } from '@react-pdf/renderer';
import {
  TrendingUp,
  School,
  Assessment,
  Description as DescriptionIcon,
  FileDownload,
  TableChart as CsvIcon,
  LockOutlined as LockIcon,
} from '@mui/icons-material';
import dayjs from 'dayjs';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import { useLanguage } from '../../context/LanguageContext';
import { useOrganization } from '../../context/OrganizationContext';
import { getBackendUrl } from '../../utils/networkConfig';

const API_BASE_URL = getBackendUrl();

const pdfStyles = StyleSheet.create({
  page: { padding: 36, fontFamily: 'Helvetica', fontSize: 10, color: '#0F172A' },
  headerBand: {
    backgroundColor: '#1E1B4B',
    padding: 18,
    borderRadius: 6,
    marginBottom: 20,
  },
  brandTitle: { fontSize: 18, fontWeight: 'bold', color: '#FFFFFF' },
  brandSub: { fontSize: 9, color: '#C7D2FE', marginTop: 4 },
  metaRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 16, fontSize: 9, color: '#475569' },
  summaryRow: { flexDirection: 'row', gap: 10, marginBottom: 18 },
  summaryBox: {
    flex: 1,
    padding: 10,
    backgroundColor: '#F8FAFC',
    border: '1pt solid #E2E8F0',
    borderRadius: 4,
  },
  summaryLabel: { fontSize: 8, color: '#64748B', textTransform: 'uppercase' },
  summaryValue: { fontSize: 13, fontWeight: 'bold', color: '#0F172A', marginTop: 4 },
  sectionTitle: { fontSize: 12, fontWeight: 'bold', color: '#1E1B4B', marginBottom: 8 },
  tableHeader: {
    flexDirection: 'row',
    backgroundColor: '#EEF2FF',
    borderBottom: '1pt solid #C7D2FE',
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  tableRow: {
    flexDirection: 'row',
    borderBottom: '0.5pt solid #E2E8F0',
    paddingVertical: 6,
    paddingHorizontal: 6,
  },
  colDate: { width: '16%' },
  colDesc: { width: '34%' },
  colCat: { width: '18%' },
  colType: { width: '14%' },
  colAmt: { width: '18%', textAlign: 'right' },
  headerText: { fontWeight: 'bold', fontSize: 9, color: '#312E81' },
  bodyText: { fontSize: 9, color: '#1E293B' },
  paragraph: { fontSize: 10, lineHeight: 1.6, color: '#1E293B', marginBottom: 12 },
  signatureRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 48 },
  signatureBox: { width: '42%', borderTop: '1pt solid #94A3B8', paddingTop: 6 },
  footer: {
    position: 'absolute',
    bottom: 24,
    left: 36,
    right: 36,
    textAlign: 'center',
    fontSize: 8,
    color: '#94A3B8',
    borderTop: '0.5pt solid #E2E8F0',
    paddingTop: 8,
  },
});

const FinancialReportPDF = ({ transactions, scope, year, summary, orgName = 'Genesis', orgTagline = 'Smart Tuition System', currency = 'LKR' }) => (
  <Document>
    <Page size="A4" style={pdfStyles.page}>
      <View style={pdfStyles.headerBand}>
        <Text style={pdfStyles.brandTitle}>{String(orgName).toUpperCase()} — {String(orgTagline).toUpperCase()}</Text>
        <Text style={pdfStyles.brandSub}>
          {scope === 'annual' ? `Annual Financial Report (${year})` : 'Complete Financial Transactions Report'}
        </Text>
      </View>

      <View style={pdfStyles.metaRow}>
        <Text>Generated: {dayjs().format('YYYY-MM-DD HH:mm')}</Text>
        <Text>Records: {transactions.length}</Text>
      </View>

      <View style={pdfStyles.summaryRow}>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Institute Share Revenue</Text>
          <Text style={pdfStyles.summaryValue}>{currency} {summary.revenue.toLocaleString()}</Text>
        </View>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Gross Student Fees</Text>
          <Text style={pdfStyles.summaryValue}>{currency} {(summary.grossFees ?? summary.revenue).toLocaleString()}</Text>
        </View>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Total Expenses</Text>
          <Text style={pdfStyles.summaryValue}>{currency} {summary.expenses.toLocaleString()}</Text>
        </View>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Net Institute Balance</Text>
          <Text style={pdfStyles.summaryValue}>{currency} {summary.net.toLocaleString()}</Text>
        </View>
      </View>

      <Text style={pdfStyles.sectionTitle}>Transaction Breakdown</Text>
      <View style={pdfStyles.tableHeader}>
        <Text style={[pdfStyles.headerText, pdfStyles.colDate]}>Date</Text>
        <Text style={[pdfStyles.headerText, pdfStyles.colDesc]}>Description</Text>
        <Text style={[pdfStyles.headerText, pdfStyles.colCat]}>Category</Text>
        <Text style={[pdfStyles.headerText, pdfStyles.colType]}>Type</Text>
        <Text style={[pdfStyles.headerText, pdfStyles.colAmt]}>Amount ({currency})</Text>
      </View>

      {transactions.length === 0 ? (
        <View style={pdfStyles.tableRow}>
          <Text style={pdfStyles.bodyText}>No financial transactions recorded for this period.</Text>
        </View>
      ) : (
        transactions.slice(0, 60).map((tx, idx) => (
          <View style={pdfStyles.tableRow} key={tx.id || idx}>
            <Text style={[pdfStyles.bodyText, pdfStyles.colDate]}>{tx.dateFormatted}</Text>
            <Text style={[pdfStyles.bodyText, pdfStyles.colDesc]}>{tx.description || '-'}</Text>
            <Text style={[pdfStyles.bodyText, pdfStyles.colCat]}>{tx.categoryName || '-'}</Text>
            <Text style={[pdfStyles.bodyText, pdfStyles.colType]}>{tx.isRevenue ? 'Revenue' : 'Expense'}</Text>
            <Text style={[pdfStyles.bodyText, pdfStyles.colAmt]}>{tx.amountNumber.toLocaleString()}</Text>
          </View>
        ))
      )}

      <Text style={pdfStyles.footer}>
        {orgName} — {orgTagline} • Confidential Financial Statement
      </Text>
    </Page>
  </Document>
);

const AttendanceReportPDF = ({ records, summary, teacherName, className, classId, periodLabel, orgName = 'Genesis', orgTagline = 'Smart Tuition System' }) => (
  <Document>
    <Page size="A4" style={pdfStyles.page}>
      <View style={pdfStyles.headerBand}>
        <Text style={pdfStyles.brandTitle}>{String(orgName).toUpperCase()} — {String(orgTagline).toUpperCase()}</Text>
        <Text style={pdfStyles.brandSub}>Attendance Report • {periodLabel}</Text>
      </View>

      <View style={pdfStyles.metaRow}>
        <Text>Teacher: {teacherName || 'N/A'}</Text>
        <Text>Class: {className || classId || 'N/A'}</Text>
      </View>
      <View style={pdfStyles.metaRow}>
        <Text>Generated: {dayjs().format('YYYY-MM-DD HH:mm')}</Text>
        <Text>Period: {periodLabel}</Text>
      </View>

      <View style={pdfStyles.summaryRow}>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Total Records</Text>
          <Text style={pdfStyles.summaryValue}>{summary.total}</Text>
        </View>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Present</Text>
          <Text style={pdfStyles.summaryValue}>{summary.present}</Text>
        </View>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Absent / Other</Text>
          <Text style={pdfStyles.summaryValue}>{summary.absent}</Text>
        </View>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Attendance Rate</Text>
          <Text style={pdfStyles.summaryValue}>{summary.rate}%</Text>
        </View>
      </View>

      <Text style={pdfStyles.sectionTitle}>Attendance Records</Text>
      <View style={pdfStyles.tableHeader}>
        <Text style={[pdfStyles.headerText, { width: '20%' }]}>Date</Text>
        <Text style={[pdfStyles.headerText, { width: '22%' }]}>Student ID</Text>
        <Text style={[pdfStyles.headerText, { width: '38%' }]}>Student Name</Text>
        <Text style={[pdfStyles.headerText, { width: '20%', textAlign: 'right' }]}>Status</Text>
      </View>

      {records.length === 0 ? (
        <View style={pdfStyles.tableRow}>
          <Text style={pdfStyles.bodyText}>No attendance records found for {periodLabel}.</Text>
        </View>
      ) : (
        records.slice(0, 80).map((rec, idx) => (
          <View style={pdfStyles.tableRow} key={rec.id || idx}>
            <Text style={[pdfStyles.bodyText, { width: '20%' }]}>
              {rec.attendance_date ? dayjs(rec.attendance_date).format('YYYY-MM-DD') : '-'}
            </Text>
            <Text style={[pdfStyles.bodyText, { width: '22%' }]}>{rec.student_id || '-'}</Text>
            <Text style={[pdfStyles.bodyText, { width: '38%' }]}>
              {rec.student?.name || rec.student_name || '-'}
            </Text>
            <Text style={[pdfStyles.bodyText, { width: '20%', textAlign: 'right' }]}>
              {String(rec.status || '-').toUpperCase()}
            </Text>
          </View>
        ))
      )}

      <Text style={pdfStyles.footer}>
        {orgName} — {orgTagline} • Official Class Attendance Report
      </Text>
    </Page>
  </Document>
);

const TeacherPerformancePDF = ({ rows, totalClasses, activeClasses, orgName = 'Genesis', orgTagline = 'Smart Tuition System', currency = 'LKR', includeFinancial = true }) => (
  <Document>
    <Page size="A4" style={pdfStyles.page}>
      <View style={pdfStyles.headerBand}>
        <Text style={pdfStyles.brandTitle}>{String(orgName).toUpperCase()} — {String(orgTagline).toUpperCase()}</Text>
        <Text style={pdfStyles.brandSub}>Teacher Performance &amp; Workload Report</Text>
      </View>

      <View style={pdfStyles.metaRow}>
        <Text>Generated: {dayjs().format('YYYY-MM-DD HH:mm')}</Text>
        <Text>Faculty Count: {rows.length}</Text>
      </View>

      <View style={pdfStyles.summaryRow}>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Total Teachers</Text>
          <Text style={pdfStyles.summaryValue}>{rows.length}</Text>
        </View>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Total Classes</Text>
          <Text style={pdfStyles.summaryValue}>{totalClasses}</Text>
        </View>
        <View style={pdfStyles.summaryBox}>
          <Text style={pdfStyles.summaryLabel}>Active Classes</Text>
          <Text style={pdfStyles.summaryValue}>{activeClasses}</Text>
        </View>
      </View>

      <Text style={pdfStyles.sectionTitle}>Faculty Metrics</Text>
      <View style={pdfStyles.tableHeader}>
        <Text style={[pdfStyles.headerText, { width: includeFinancial ? '24%' : '28%' }]}>Teacher</Text>
        <Text style={[pdfStyles.headerText, { width: includeFinancial ? '20%' : '24%' }]}>Subjects</Text>
        <Text style={[pdfStyles.headerText, { width: includeFinancial ? '22%' : '28%' }]}>Qualification</Text>
        <Text style={[pdfStyles.headerText, { width: includeFinancial ? '16%' : '20%', textAlign: 'center' }]}>Classes</Text>
        {includeFinancial && (
          <Text style={[pdfStyles.headerText, { width: '18%', textAlign: 'right' }]}>Avg Fee ({currency})</Text>
        )}
      </View>

      {rows.length === 0 ? (
        <View style={pdfStyles.tableRow}>
          <Text style={pdfStyles.bodyText}>No teacher records available.</Text>
        </View>
      ) : (
        rows.map((row) => (
          <View style={pdfStyles.tableRow} key={row.id}>
            <Text style={[pdfStyles.bodyText, { width: includeFinancial ? '24%' : '28%' }]}>{row.name}</Text>
            <Text style={[pdfStyles.bodyText, { width: includeFinancial ? '20%' : '24%' }]}>{row.subjects}</Text>
            <Text style={[pdfStyles.bodyText, { width: includeFinancial ? '22%' : '28%' }]}>{row.qualification}</Text>
            <Text style={[pdfStyles.bodyText, { width: includeFinancial ? '16%' : '20%', textAlign: 'center' }]}>
              {row.activeClasses} / {row.totalClasses}
            </Text>
            {includeFinancial && (
              <Text style={[pdfStyles.bodyText, { width: '18%', textAlign: 'right' }]}>
                {row.avgFee.toLocaleString()}
              </Text>
            )}
          </View>
        ))
      )}

      <Text style={pdfStyles.footer}>
        {orgName} — {orgTagline} • Faculty Performance Summary
      </Text>
    </Page>
  </Document>
);

const TeacherAgreementPDF = ({ data, orgName = 'Genesis', orgTagline = 'Smart Tuition System', currency = 'LKR' }) => {
  const {
    teacherName,
    teacherId,
    date,
    subject,
    shareType = 'percentage',
    rental,
    percentage,
    totalRevenue,
    amountToOwner,
    totalInstituteShare = amountToOwner + Number(rental || 0),
    teacherPayout,
  } = data;

  const shareTypeLabel =
    shareType === 'owner'
      ? 'Institute Owner / Super Admin (100% Institute Revenue)'
      : shareType === 'rental'
        ? `Fixed Monthly Rental (${currency} ${Number(rental || 0).toLocaleString()}/month)`
        : shareType === 'both'
          ? `${percentage}% Revenue Share + ${currency} ${Number(rental || 0).toLocaleString()}/month Rental`
          : `${percentage}% of Monthly Student Fee Revenue`;

  return (
    <Document>
      <Page size="A4" style={pdfStyles.page}>
        <View style={pdfStyles.headerBand}>
          <Text style={pdfStyles.brandTitle}>{String(orgName).toUpperCase()} — {String(orgTagline).toUpperCase()}</Text>
          <Text style={pdfStyles.brandSub}>Official Faculty &amp; Revenue Sharing Agreement</Text>
        </View>

        <View style={pdfStyles.metaRow}>
          <Text>Agreement Date: {date}</Text>
          <Text>Faculty ID: {teacherId || 'N/A'}</Text>
        </View>

        <Text style={pdfStyles.sectionTitle}>1. Agreement Details</Text>
        <View style={pdfStyles.summaryRow}>
          <View style={pdfStyles.summaryBox}>
            <Text style={pdfStyles.summaryLabel}>Monthly Student Fees</Text>
            <Text style={pdfStyles.summaryValue}>{currency} {totalRevenue.toLocaleString()}</Text>
          </View>
          <View style={pdfStyles.summaryBox}>
            <Text style={pdfStyles.summaryLabel}>Total Institute Share</Text>
            <Text style={pdfStyles.summaryValue}>{currency} {totalInstituteShare.toLocaleString()}</Text>
          </View>
          <View style={pdfStyles.summaryBox}>
            <Text style={pdfStyles.summaryLabel}>Teacher Net Payout</Text>
            <Text style={pdfStyles.summaryValue}>{currency} {teacherPayout.toLocaleString()}</Text>
          </View>
        </View>

        <View style={{ marginBottom: 18 }}>
          <Text style={pdfStyles.paragraph}>Teacher Name: {teacherName || '___________________________'}</Text>
          <Text style={pdfStyles.paragraph}>Teacher ID: {teacherId || '___________________________'}</Text>
          <Text style={pdfStyles.paragraph}>Subject / Class: {subject || '___________________________'}</Text>
          <Text style={pdfStyles.paragraph}>Institute Share Model: {shareTypeLabel}</Text>
        </View>

        <Text style={pdfStyles.sectionTitle}>2. Terms &amp; Conditions</Text>
        <Text style={pdfStyles.paragraph}>
          This agreement is entered into on {date} between {orgName} — {orgTagline} (&quot;Institute&quot;) and {teacherName || 'the Teacher'} (ID: {teacherId || 'N/A'}) for conducting {subject || 'assigned A/L'} classes.
        </Text>
        <Text style={pdfStyles.paragraph}>
          {shareType === 'owner'
            ? `As the Institute Owner / Super Admin instructor, 100% of monthly gross class revenue (${currency} ${totalRevenue.toLocaleString()}) is retained directly as Institute Revenue with no external teacher payout split.`
            : shareType === 'rental'
              ? `Under the Fixed Monthly Rental model, the Institute receives a fixed monthly classroom rental of ${currency} ${Number(rental || 0).toLocaleString()} regardless of student fee revenue. Based on monthly gross class revenue of ${currency} ${totalRevenue.toLocaleString()}, the remaining net amount of ${currency} ${teacherPayout.toLocaleString()} is payable to the Teacher.`
              : shareType === 'both'
                ? `Based on monthly gross class revenue of ${currency} ${totalRevenue.toLocaleString()}, the Institute receives ${percentage}% (${currency} ${amountToOwner.toLocaleString()}) plus the agreed monthly classroom rental of ${currency} ${Number(rental || 0).toLocaleString()}, totaling ${currency} ${totalInstituteShare.toLocaleString()}. The remaining net amount of ${currency} ${teacherPayout.toLocaleString()} is payable to the Teacher.`
                : `Under the Monthly Revenue Share model, based on monthly gross class revenue of ${currency} ${totalRevenue.toLocaleString()}, the Institute receives ${percentage}% (${currency} ${amountToOwner.toLocaleString()}). The remaining net amount of ${currency} ${teacherPayout.toLocaleString()} is payable to the Teacher in accordance with the Institute's monthly settlement schedule.`}
        </Text>
        <Text style={pdfStyles.paragraph}>
          Both parties confirm that class schedules, student attendance, and academic materials will be maintained in compliance with {orgName} institute standards.
        </Text>

        <View style={pdfStyles.signatureRow}>
          <View style={pdfStyles.signatureBox}>
            <Text style={{ fontWeight: 'bold', fontSize: 9 }}>Authorized Signatory</Text>
            <Text style={{ fontSize: 8, color: '#64748B', marginTop: 2 }}>{orgName} — {orgTagline}</Text>
          </View>
          <View style={pdfStyles.signatureBox}>
            <Text style={{ fontWeight: 'bold', fontSize: 9 }}>{teacherName || 'Teacher Signature'}</Text>
            <Text style={{ fontSize: 8, color: '#64748B', marginTop: 2 }}>Faculty Member ({teacherId || 'ID'})</Text>
          </View>
        </View>

        <Text style={pdfStyles.footer}>
          {orgName} — {orgTagline} • Official Faculty Agreement Document
        </Text>
      </Page>
    </Document>
  );
};

const downloadCsv = (filename, headers, rows) => {
  const escapeCell = (val) => {
    const str = String(val ?? '');
    if (/[",\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
};

const reportCards = [
  {
    key: 'financial',
    titleKey: 'reports.financialTitle',
    icon: <TrendingUp fontSize="large" />,
    accent: '#10B981',
    descKey: 'reports.financialDesc',
    actionKey: 'reports.financialAction',
    superAdminOnly: true,
  },
  {
    key: 'attendance',
    titleKey: 'reports.attendanceTitle',
    icon: <School fontSize="large" />,
    accent: '#6366F1',
    descKey: 'reports.attendanceDesc',
    actionKey: 'reports.attendanceAction',
    superAdminOnly: false,
  },
  {
    key: 'performance',
    titleKey: 'reports.performanceTitle',
    icon: <Assessment fontSize="large" />,
    accent: '#0D9488',
    descKey: 'reports.performanceDesc',
    actionKey: 'reports.performanceAction',
    superAdminOnly: false,
  },
  {
    key: 'agreement',
    titleKey: 'reports.agreementTitle',
    icon: <DescriptionIcon fontSize="large" />,
    accent: '#F59E0B',
    descKey: 'reports.agreementDesc',
    actionKey: 'reports.agreementAction',
    superAdminOnly: true,
  },
];

const Reports = () => {
  const { darkMode } = useThemeContext();
  const { t } = useLanguage();
  const { settings: orgSettings } = useOrganization();
  const currentUser = useMemo(() => {
    try {
      return JSON.parse(sessionStorage.getItem('user') || localStorage.getItem('user') || '{}');
    } catch {
      return {};
    }
  }, []);
  const isSuperAdmin = currentUser?.role === 'superAdmin';
  const isTeacherAdmin = currentUser?.role === 'teachersAdmin';
  const isTeacher = currentUser?.role === 'teacher';
  const isScopedTeachingRole = isTeacherAdmin || isTeacher;
  const visibleReportCards = useMemo(
    () => (isSuperAdmin ? reportCards : reportCards.filter((card) => !card.superAdminOnly)),
    [isSuperAdmin]
  );
  const orgName = orgSettings.organizationName || 'Genesis';
  const orgTagline = orgSettings.organizationTagline || 'Smart Tuition System';
  const currency = orgSettings.currency || 'LKR';
  const orgSlug = orgName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'institute';
  const [openDialog, setOpenDialog] = useState(null);
  const [loading, setLoading] = useState(false);

  // Financial state
  const [transactions, setTransactions] = useState([]);
  const [instituteRevenueReport, setInstituteRevenueReport] = useState(null);
  const [financialScope, setFinancialScope] = useState('all');
  const [selectedYear, setSelectedYear] = useState(dayjs().year());

  // Attendance & Classes state
  const [classes, setClasses] = useState([]);
  const [attendanceTeacherId, setAttendanceTeacherId] = useState('');
  const [selectedClassId, setSelectedClassId] = useState('');
  const [attendancePeriod, setAttendancePeriod] = useState('monthly'); // 'all' | 'monthly' | 'annual'
  const [attendanceYear, setAttendanceYear] = useState(dayjs().year());
  const [attendanceMonth, setAttendanceMonth] = useState(dayjs().month() + 1); // 1..12
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [attendanceLoading, setAttendanceLoading] = useState(false);

  // Teachers state (for Performance + Agreement + Attendance)
  const [allTeachers, setAllTeachers] = useState([]);
  const [teachersLoading, setTeachersLoading] = useState(false);
  const [teachersError, setTeachersError] = useState('');

  // Agreement form state
  const [selectedTeacherId, setSelectedTeacherId] = useState('');
  const [teacherName, setTeacherName] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [agreementDate, setAgreementDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [subject, setSubject] = useState('');
  const [agreementShareType, setAgreementShareType] = useState('percentage');
  const [rental, setRental] = useState(0);
  const [monthlyRevenueInput, setMonthlyRevenueInput] = useState(0);
  const [percentage, setPercentage] = useState(orgSettings.defaultInstituteShare ?? 20);

  useEffect(() => {
    if (typeof orgSettings.defaultInstituteShare === 'number') {
      setPercentage(orgSettings.defaultInstituteShare);
    }
  }, [orgSettings.defaultInstituteShare]);

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });

  const authHeaders = useCallback(() => {
    const token = sessionStorage.getItem('token') || localStorage.getItem('token');
    return {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }, []);

  const fetchTeachers = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setTeachersLoading(true);
    setTeachersError('');
    const maxAttempts = 2;

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const res = await fetch(`${API_BASE_URL}/api/teachers`);
        if (!res.ok) {
          throw new Error(`Failed to load teachers (${res.status})`);
        }
        const rawTeachers = await res.json();
        const list = Array.isArray(rawTeachers)
          ? rawTeachers
          : rawTeachers?.teachers || rawTeachers?.data || [];
        setAllTeachers(list);
        setTeachersError('');
        setTeachersLoading(false);
        return list;
      } catch (err) {
        if (attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
        } else {
          console.error('Error loading registered teachers:', err);
          setTeachersError('Could not load registered teachers. Click Retry to try again.');
        }
      }
    }

    setTeachersLoading(false);
    return [];
  }, []);

  const fetchClasses = useCallback(async () => {
    try {
      const headers = authHeaders();
      const classesEndpoint = isScopedTeachingRole
        ? `${API_BASE_URL}/api/classes/teacher-admin`
        : `${API_BASE_URL}/api/classes`;
      const res = await fetch(classesEndpoint, { headers });
      if (res.ok) {
        const rawClasses = await res.json();
        const scopedClasses = Array.isArray(rawClasses)
          ? rawClasses
          : rawClasses?.classes || rawClasses?.data || [];
        setClasses(scopedClasses);
        return scopedClasses;
      }
    } catch (err) {
      console.error('Error loading classes for reports:', err);
    }
    return [];
  }, [authHeaders, isScopedTeachingRole]);

  const fetchTransactions = useCallback(async () => {
    if (!isSuperAdmin) return [];
    try {
      const headers = authHeaders();
      const [res, instRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/financial/transactions`, { headers }),
        fetch(`${API_BASE_URL}/api/financial/institute-revenue`, { headers }).catch(() => null),
      ]);
      if (instRes && instRes.ok) {
        const instJson = await instRes.json();
        if (instJson?.success) {
          setInstituteRevenueReport(instJson);
        }
      }
      if (res.ok) {
        const rawTx = await res.json();
        const list = Array.isArray(rawTx) ? rawTx : rawTx?.data || [];
        const normalized = list.map((tx) => {
          const typeStr = String(tx.transaction_type || tx.category?.type || '').toLowerCase();
          const isRevenue = ['revenue', 'income', 'payment', 'credit'].includes(typeStr);
          const rawDate = tx.date || tx.created_at;
          const amountNumber = Math.abs(parseFloat(tx.amount) || 0);
          const instituteShareNumber =
            tx.institute_share_amount !== undefined && tx.institute_share_amount !== null
              ? Math.abs(parseFloat(tx.institute_share_amount) || 0)
              : amountNumber;
          return {
            id: tx.id || tx.transaction_id,
            date: rawDate,
            dateFormatted: rawDate ? dayjs(rawDate).format('YYYY-MM-DD') : '-',
            description: tx.description || tx.source || 'Transaction',
            categoryName: tx.category?.name || tx.source || 'General',
            paymentMethod: tx.payment_method || '-',
            transactionType: typeStr || 'payment',
            isRevenue,
            amountNumber,
            instituteShareNumber,
            instituteShareType: tx.institute_share_type || null,
            instituteSharePercentage: tx.institute_share_percentage ?? null,
            monthlyRental: tx.monthly_rental ?? 0,
            teacherName: tx.teacher_name || null,
          };
        });
        setTransactions(normalized);
        return normalized;
      }
    } catch (err) {
      console.error('Error loading financial transactions:', err);
    }
    return [];
  }, [authHeaders, isSuperAdmin]);

  const fetchBaseData = useCallback(async () => {
    setLoading(true);
    try {
      await Promise.allSettled([
        fetchTeachers(),
        fetchClasses(),
        isSuperAdmin ? fetchTransactions() : Promise.resolve([]),
      ]);
    } catch (err) {
      console.error('Error loading report data:', err);
      setSnackbar({ open: true, message: 'Some report data could not be loaded.', severity: 'warning' });
    } finally {
      setLoading(false);
    }
  }, [fetchTeachers, fetchClasses, fetchTransactions, isSuperAdmin]);

  useEffect(() => {
    fetchBaseData();
  }, [fetchBaseData]);

  // Refresh relevant datasets when opening a report dialog so teachers are always up to date
  useEffect(() => {
    if (openDialog === 'agreement' || openDialog === 'attendance' || openDialog === 'performance') {
      fetchTeachers({ silent: allTeachers.length > 0 });
    }
    if ((openDialog === 'attendance' || openDialog === 'performance') && classes.length === 0) {
      fetchClasses();
    }
    if (openDialog === 'financial' && isSuperAdmin && transactions.length === 0) {
      fetchTransactions();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openDialog]);

  // Derive scoped teachers immediately as soon as teachers or classes load
  const teachers = useMemo(() => {
    if (isScopedTeachingRole) {
      const teacherIds = new Set(classes.map((c) => c.teacher_id).filter(Boolean));
      if (isTeacher && currentUser?.id) {
        teacherIds.add(currentUser.id);
      }
      const teacherNames = new Set(classes.map((c) => c.teacher_name).filter(Boolean));
      const scopedTeachers = allTeachers.filter(
        (teacher) => teacherIds.has(teacher.id) || (teacher.name && teacherNames.has(teacher.name))
      );
      if (scopedTeachers.length > 0) {
        return scopedTeachers;
      }
      if (classes.length > 0) {
        const fallbackMap = new Map();
        classes.forEach((c) => {
          const tid = c.teacher_id || c.teacher_name;
          if (tid && !fallbackMap.has(tid)) {
            fallbackMap.set(tid, {
              id: c.teacher_id || tid,
              name: c.teacher_name || 'Assigned Teacher',
              subjects: c.subject || '-',
              qualification: '-',
            });
          }
        });
        return Array.from(fallbackMap.values());
      }
      return [];
    }

    if (allTeachers.length > 0) {
      return allTeachers;
    }

    // Fallback to teachers assigned to classes if /api/teachers hasn't returned yet or failed
    if (classes.length > 0) {
      const fallbackMap = new Map();
      classes.forEach((c) => {
        const tid = c.teacher_id || c.teacher_name;
        if (tid && !fallbackMap.has(tid)) {
          fallbackMap.set(tid, {
            id: c.teacher_id || tid,
            name: c.teacher_name || 'Registered Teacher',
            subjects: c.subject || '-',
            qualification: '-',
          });
        }
      });
      return Array.from(fallbackMap.values());
    }

    return [];
  }, [allTeachers, classes, isScopedTeachingRole, isTeacher, currentUser?.id]);

  // Auto-select single teacher for scoped teaching roles
  useEffect(() => {
    if (isScopedTeachingRole && teachers.length === 1 && !attendanceTeacherId) {
      setAttendanceTeacherId(teachers[0].id);
    }
  }, [isScopedTeachingRole, teachers, attendanceTeacherId]);

  // Classes filtered by selected Teacher in Attendance Report (empty until a teacher is selected)
  const attendanceClassesForTeacher = useMemo(() => {
    if (!attendanceTeacherId) {
      return [];
    }
    const matchedTeacher = teachers.find((t) => t.id === attendanceTeacherId);
    return classes.filter(
      (cls) =>
        cls.teacher_id === attendanceTeacherId ||
        (matchedTeacher?.name && cls.teacher_name === matchedTeacher.name)
    );
  }, [classes, teachers, attendanceTeacherId]);

  // Reset selectedClassId whenever teacher changes or no longer matches
  useEffect(() => {
    if (!attendanceTeacherId || attendanceClassesForTeacher.length === 0) {
      if (selectedClassId !== '') setSelectedClassId('');
      return;
    }
    const stillValid = attendanceClassesForTeacher.some((c) => c.class_id === selectedClassId);
    if (!stillValid && selectedClassId !== '') {
      setSelectedClassId('');
    }
  }, [attendanceTeacherId, attendanceClassesForTeacher, selectedClassId]);

  // Load attendance records when Attendance modal opens or class changes
  useEffect(() => {
    if (openDialog !== 'attendance') return;
    if (!selectedClassId) {
      setAttendanceRecords([]);
      return;
    }
    const loadAttendance = async () => {
      setAttendanceLoading(true);
      try {
        const headers = authHeaders();
        const recordsRes = await fetch(`${API_BASE_URL}/api/attendance/class/${selectedClassId}`, { headers });

        if (recordsRes.ok) {
          const data = await recordsRes.json();
          setAttendanceRecords(Array.isArray(data) ? data : data?.attendance || data?.data || []);
        } else {
          setAttendanceRecords([]);
        }
      } catch (err) {
        console.error('Error loading attendance:', err);
        setAttendanceRecords([]);
      } finally {
        setAttendanceLoading(false);
      }
    };
    loadAttendance();
  }, [openDialog, selectedClassId, authHeaders]);

  const filteredAttendanceRecords = useMemo(() => {
    return attendanceRecords.filter((rec) => {
      if (attendancePeriod === 'all') return true;
      const rawDate = rec.attendance_date || rec.date || rec.created_at;
      if (!rawDate) return false;
      const d = dayjs(rawDate);
      if (!d.isValid()) return false;
      if (attendancePeriod === 'annual') {
        return d.year() === Number(attendanceYear);
      }
      if (attendancePeriod === 'monthly') {
        return d.year() === Number(attendanceYear) && d.month() + 1 === Number(attendanceMonth);
      }
      return true;
    });
  }, [attendanceRecords, attendancePeriod, attendanceYear, attendanceMonth]);

  const filteredTransactions = useMemo(() => {
    if (financialScope === 'annual') {
      return transactions.filter((tx) => tx.date && dayjs(tx.date).year() === Number(selectedYear));
    }
    return transactions;
  }, [transactions, financialScope, selectedYear]);

  const financialSummary = useMemo(() => {
    const expenses = filteredTransactions
      .filter((tx) => !tx.isRevenue)
      .reduce((sum, tx) => sum + tx.amountNumber, 0);

    if (instituteRevenueReport) {
      if (financialScope === 'annual') {
        const yearPrefix = `${Number(selectedYear)}-`;
        const yearMonths = (instituteRevenueReport.monthly || []).filter((m) =>
          String(m.monthKey || '').startsWith(yearPrefix)
        );
        const revenue = Math.round(yearMonths.reduce((s, m) => s + (m.instituteRevenue ?? m.revenue ?? 0), 0) * 100) / 100;
        const grossFees = Math.round(yearMonths.reduce((s, m) => s + (m.grossStudentFees || 0), 0) * 100) / 100;
        const percentageShare = Math.round(yearMonths.reduce((s, m) => s + (m.percentageShare || 0), 0) * 100) / 100;
        const rentalShare = Math.round(yearMonths.reduce((s, m) => s + (m.rentalShare || 0), 0) * 100) / 100;
        return { revenue, grossFees, percentageShare, rentalShare, expenses, net: revenue - expenses };
      }
      const s = instituteRevenueReport.summary || {};
      const revenue = Number(s.totalInstituteRevenue ?? s.totalRevenue ?? 0);
      const grossFees = Number(s.grossStudentFees ?? 0);
      return {
        revenue,
        grossFees,
        percentageShare: Number(s.percentageShareTotal ?? 0),
        rentalShare: Number(s.rentalShareTotal ?? 0),
        expenses,
        net: revenue - expenses,
      };
    }

    const grossFees = filteredTransactions
      .filter((tx) => tx.isRevenue)
      .reduce((sum, tx) => sum + tx.amountNumber, 0);
    const revenue = filteredTransactions
      .filter((tx) => tx.isRevenue)
      .reduce((sum, tx) => sum + (tx.instituteShareNumber ?? tx.amountNumber), 0);
    return { revenue, grossFees, percentageShare: revenue, rentalShare: 0, expenses, net: revenue - expenses };
  }, [filteredTransactions, instituteRevenueReport, financialScope, selectedYear]);

  const attendanceSummary = useMemo(() => {
    const total = filteredAttendanceRecords.length;
    const present = filteredAttendanceRecords.filter(
      (r) => String(r.status).toLowerCase() === 'present'
    ).length;
    const absent = total - present;
    const rate = total > 0 ? Math.round((present / total) * 100) : 0;
    return { total, present, absent, rate };
  }, [filteredAttendanceRecords]);

  const monthOptions = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' },
  ];

  const attendanceYears = useMemo(() => {
    const years = new Set([dayjs().year(), dayjs().year() - 1, dayjs().year() + 1]);
    attendanceRecords.forEach((rec) => {
      const rawDate = rec.attendance_date || rec.date || rec.created_at;
      if (rawDate && dayjs(rawDate).isValid()) {
        years.add(dayjs(rawDate).year());
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [attendanceRecords]);

  const teacherPerformanceRows = useMemo(() => {
    return teachers.map((teacher) => {
      const assignedClasses = classes.filter(
        (c) => c.teacher_id === teacher.id || (c.teacher_name && c.teacher_name === teacher.name)
      );
      const activeCount = assignedClasses.filter((c) => c.status === 'active').length;
      const avgFee =
        assignedClasses.length > 0
          ? Math.round(
              assignedClasses.reduce((sum, c) => sum + (parseFloat(c.class_fees) || 0), 0) /
                assignedClasses.length
            )
          : 0;
      return {
        id: teacher.id,
        name: teacher.name,
        email: teacher.email,
        subjects: teacher.subjects || '-',
        qualification: teacher.qualification || '-',
        experience: teacher.experience ? `${teacher.experience} yrs` : '-',
        totalClasses: assignedClasses.length,
        activeClasses: activeCount,
        avgFee,
      };
    });
  }, [teachers, classes]);

  const handleSelectAgreementTeacher = (id) => {
    setSelectedTeacherId(id);
    if (!id) return;
    const matched = teachers.find((teacher) => teacher.id === id);
    if (matched) {
      setTeacherId(matched.id);
      setTeacherName(matched.name || '');
      const assignedSubjects = classes
        .filter((c) => c.teacher_id === matched.id || (c.teacher_name && c.teacher_name === matched.name))
        .map((c) => c.subject)
        .filter(Boolean);
      const uniqueSubjects = Array.from(new Set(assignedSubjects)).join(', ');
      setSubject(matched.subjects && matched.subjects !== '-' ? matched.subjects : uniqueSubjects);

      const shareType = matched.is_super_admin_teacher
        ? 'owner'
        : (['percentage', 'rental', 'both', 'owner'].includes(matched.institute_share_type)
            ? matched.institute_share_type
            : 'percentage');
      setAgreementShareType(shareType);
      setPercentage(
        shareType === 'owner'
          ? 100
          : shareType === 'rental'
            ? 0
            : (matched.institute_share_percentage !== undefined && matched.institute_share_percentage !== null
                ? Number(matched.institute_share_percentage)
                : (orgSettings.defaultInstituteShare ?? 20))
      );
      setRental(
        shareType === 'owner' || shareType === 'percentage'
          ? 0
          : (Number(matched.monthly_rental) || 0)
      );

      // Auto-fill current month's gross student fee revenue for this teacher if available
      const revRow = (instituteRevenueReport?.teacherBreakdown || []).find((r) => r.id === matched.id);
      if (revRow) {
        setMonthlyRevenueInput(Number(revRow.currentMonthGrossFees || revRow.grossStudentFees || 0));
      }
    }
  };

  const effectivePercentage = agreementShareType === 'owner' ? 100 : agreementShareType === 'rental' ? 0 : (Number(percentage) || 0);
  const effectiveRental = agreementShareType === 'owner' || agreementShareType === 'percentage' ? 0 : (Number(rental) || 0);
  const amountToOwner = Math.round(((Number(monthlyRevenueInput) || 0) * effectivePercentage) / 100);
  const totalInstituteShare = amountToOwner + effectiveRental;
  const teacherPayout = Math.max(0, (Number(monthlyRevenueInput) || 0) - totalInstituteShare);

  const dialogPaperSx = {
    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
    color: darkMode ? '#F8FAFC' : '#0F172A',
    borderRadius: { xs: 0, sm: 3 },
    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.18)' : '#E2E8F0'}`,
    boxShadow: darkMode
      ? '0 24px 48px rgba(0, 0, 0, 0.5)'
      : '0 24px 48px rgba(15, 23, 42, 0.14)',
    overflow: 'hidden',
    position: 'relative',
    '&::before': {
      content: '""',
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      height: 4,
      background: 'linear-gradient(90deg, #4F46E5 0%, #6366F1 55%, #0D9488 100%)',
    },
  };

  const dialogTitleSx = {
    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
    borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
    py: 2.25,
    px: 3,
    display: 'flex',
    alignItems: 'center',
    gap: 2,
  };

  const dialogActionsSx = {
    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
    borderTop: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
    px: 3,
    py: 2,
    gap: 1.5,
  };

  const fieldSx = {
    '& .MuiOutlinedInput-root': {
      color: darkMode ? '#F8FAFC' : '#0F172A',
      backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
      borderRadius: '10px',
      '& fieldset': { borderColor: darkMode ? 'rgba(148, 163, 184, 0.25)' : '#CBD5E1' },
      '&:hover fieldset': { borderColor: darkMode ? '#818CF8' : '#4F46E5' },
      '&.Mui-focused fieldset': { borderColor: '#6366F1' },
      '& input[type="date"]::-webkit-calendar-picker-indicator': {
        filter: darkMode ? 'invert(1)' : 'none',
      },
    },
    '& .MuiInputLabel-root': {
      color: darkMode ? '#94A3B8' : '#475569',
      '&.Mui-focused': { color: darkMode ? '#818CF8' : '#4F46E5' },
    },
    '& .MuiSelect-icon': { color: darkMode ? '#94A3B8' : '#475569' },
  };

  const menuProps = {
    PaperProps: {
      sx: {
        backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
        color: darkMode ? '#F8FAFC' : '#0F172A',
        border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.24)' : '#E2E8F0'}`,
        maxHeight: 320,
      },
    },
  };

  const statCardSx = {
    p: 2,
    borderRadius: '12px',
    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
    border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
  };

  const tableHeadCellSx = {
    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
    color: darkMode ? '#94A3B8' : '#475569',
    fontWeight: 700,
    fontSize: '0.75rem',
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
  };

  const tableBodyCellSx = {
    color: darkMode ? '#E2E8F0' : '#0F172A',
    borderBottom: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.1)' : '#F1F5F9'}`,
  };

  const availableYears = useMemo(() => {
    const years = new Set([dayjs().year(), dayjs().year() - 1]);
    transactions.forEach((tx) => {
      if (tx.date) years.add(dayjs(tx.date).year());
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [transactions]);

  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        minHeight: '100%',
        backgroundColor: darkMode ? '#0B1120' : '#F8FAFC',
        px: { xs: 2, md: 3 },
        pb: 3,
      }}
    >
      <Snackbar
        open={snackbar.open}
        autoHideDuration={5000}
        onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        sx={{ zIndex: 10010, top: { xs: '72px !important', md: '82px !important' } }}
      >
        <Alert
          onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
          severity={snackbar.severity}
          variant="filled"
          sx={{ width: '100%', borderRadius: '10px' }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      {/* Header */}
      <Box
        sx={{
          display: 'flex',
          flexDirection: { xs: 'column', sm: 'row' },
          justifyContent: 'space-between',
          alignItems: { xs: 'stretch', sm: 'center' },
          mb: 3,
          p: { xs: 2.5, sm: 3 },
          backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
          borderRadius: '16px',
          border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
          boxShadow: darkMode
            ? '0 8px 24px rgba(0, 0, 0, 0.28)'
            : '0 4px 20px rgba(15, 23, 42, 0.05)',
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          <Avatar
            sx={{
              background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
              width: { xs: 48, sm: 54 },
              height: { xs: 48, sm: 54 },
              borderRadius: '14px',
              boxShadow: '0 8px 20px rgba(79, 70, 229, 0.3)',
            }}
          >
            <Assessment sx={{ color: '#FFFFFF', fontSize: { xs: 24, sm: 28 } }} />
          </Avatar>
          <Box>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 0.5 }}>
              <Typography
                variant="h4"
                sx={{
                  fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                  color: darkMode ? '#F8FAFC' : '#0F172A',
                  fontWeight: 800,
                  fontSize: { xs: '1.4rem', sm: '1.75rem', md: '2rem' },
                }}
              >
                {t('reports.title')}
              </Typography>
              {!isSuperAdmin && (
                <Chip
                  icon={<LockIcon sx={{ fontSize: 15 }} />}
                  label="Limited Access"
                  size="small"
                  sx={{
                    fontWeight: 700,
                    fontSize: '0.75rem',
                    borderRadius: '8px',
                    backgroundColor: darkMode ? 'rgba(245, 158, 11, 0.16)' : '#FEF3C7',
                    color: darkMode ? '#FBBF24' : '#B45309',
                    '& .MuiChip-icon': { color: 'inherit' },
                  }}
                />
              )}
            </Box>
            <Typography
              variant="body2"
              sx={{
                color: darkMode ? '#94A3B8' : '#64748B',
                fontSize: { xs: '0.875rem', sm: '0.95rem' },
              }}
            >
              {isSuperAdmin
                ? t('reports.subtitle')
                : 'Access, generate, and download attendance and faculty workload reports'}
            </Typography>
          </Box>
        </Box>
      </Box>

      {!isSuperAdmin && (
        <Alert
          severity="info"
          icon={<LockIcon fontSize="small" />}
          sx={{
            mb: 3,
            borderRadius: '12px',
            backgroundColor: darkMode ? 'rgba(59, 130, 246, 0.12)' : '#EFF6FF',
            color: darkMode ? '#BFDBFE' : '#1E40AF',
            border: `1px solid ${darkMode ? 'rgba(59, 130, 246, 0.3)' : '#BFDBFE'}`,
            '& .MuiAlert-icon': { color: darkMode ? '#60A5FA' : '#2563EB' },
          }}
        >
          {isTeacherAdmin
            ? 'Showing reports scoped to your assigned teacher and classes. Institute-wide financial statements and agreements are restricted to Super Admin.'
            : 'You have limited reporting access. Financial statements, fee breakdowns, and teacher revenue-sharing agreements are restricted to Super Admin.'}
        </Alert>
      )}

      {/* Report Cards Grid */}
      <Grid container spacing={3}>
        {visibleReportCards.map((card) => (
          <Grid item xs={12} sm={6} lg={isSuperAdmin ? 3 : 6} key={card.key}>
            <Paper
              elevation={0}
              sx={{
                height: '100%',
                borderRadius: '16px',
                p: 3,
                background: darkMode ? '#1E293B' : '#FFFFFF',
                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
                boxShadow: darkMode
                  ? '0 4px 20px rgba(0, 0, 0, 0.25)'
                  : '0 4px 20px rgba(15, 23, 42, 0.05)',
                minHeight: 260,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                transition: 'all 0.25s ease',
                '&:hover': {
                  transform: 'translateY(-4px)',
                  borderColor: darkMode ? 'rgba(129, 140, 248, 0.45)' : '#C7D2FE',
                  boxShadow: darkMode
                    ? '0 12px 32px rgba(0, 0, 0, 0.4)'
                    : '0 12px 30px rgba(79, 70, 229, 0.12)',
                },
              }}
            >
              <Box sx={{ textAlign: 'center', mb: 2 }}>
                <Box
                  sx={{
                    width: 60,
                    height: 60,
                    borderRadius: '16px',
                    mx: 'auto',
                    mb: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.14)' : '#EEF2FF',
                    color: darkMode ? '#818CF8' : '#4F46E5',
                  }}
                >
                  {card.icon}
                </Box>
                <Typography
                  variant="h6"
                  sx={{
                    fontWeight: 700,
                    mb: 1,
                    color: darkMode ? '#F8FAFC' : '#0F172A',
                    fontSize: '1.15rem',
                  }}
                >
                  {t(card.titleKey)}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    color: darkMode ? '#94A3B8' : '#64748B',
                    fontSize: '0.88rem',
                    lineHeight: 1.5,
                  }}
                >
                  {t(card.descKey)}
                </Typography>
              </Box>

              <Box sx={{ display: 'flex', justifyContent: 'center' }}>
                <Button
                  variant="contained"
                  onClick={() => setOpenDialog(card.key)}
                  sx={{
                    fontWeight: 600,
                    px: 3,
                    py: 1.1,
                    borderRadius: '10px',
                    textTransform: 'none',
                    background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
                    boxShadow: '0 6px 16px rgba(79, 70, 229, 0.28)',
                    '&:hover': {
                      background: 'linear-gradient(135deg, #4338CA 0%, #4F46E5 100%)',
                    },
                  }}
                >
                  {t(card.actionKey)}
                </Button>
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>

      {/* 1. Financial Report Dialog (Super Admin only) */}
      {isSuperAdmin && (
      <Dialog
        open={openDialog === 'financial'}
        onClose={() => setOpenDialog(null)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogTitle sx={dialogTitleSx}>
          <Avatar sx={{ background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)', borderRadius: '12px' }}>
            <TrendingUp sx={{ color: '#FFFFFF' }} />
          </Avatar>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
              {t('reports.financialTitle')}
            </Typography>
            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
              Live summary of recorded revenue, expenses, and transactions
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ px: 3, pb: 3, pt: '24px !important' }}>
          <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
            <FormControl size="small" sx={{ minWidth: 200, ...fieldSx }}>
              <InputLabel>Report Scope</InputLabel>
              <Select
                value={financialScope}
                label="Report Scope"
                onChange={(e) => setFinancialScope(e.target.value)}
                MenuProps={menuProps}
              >
                <MenuItem value="all">All Transactions</MenuItem>
                <MenuItem value="annual">Annual Statement</MenuItem>
              </Select>
            </FormControl>

            {financialScope === 'annual' && (
              <FormControl size="small" sx={{ minWidth: 140, ...fieldSx }}>
                <InputLabel>Year</InputLabel>
                <Select
                  value={selectedYear}
                  label="Year"
                  onChange={(e) => setSelectedYear(e.target.value)}
                  MenuProps={menuProps}
                >
                  {availableYears.map((yr) => (
                    <MenuItem key={yr} value={yr}>
                      {yr}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
          </Box>

          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  INSTITUTE SHARE REVENUE
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#10B981', mt: 0.5 }}>
                  {currency} {financialSummary.revenue.toLocaleString()}
                </Typography>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', display: 'block', mt: 0.25 }}>
                  % Share: {currency} {(financialSummary.percentageShare || 0).toLocaleString()} • Rental: {currency} {(financialSummary.rentalShare || 0).toLocaleString()}
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  GROSS STUDENT FEES
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#E2E8F0' : '#0F172A', mt: 0.5 }}>
                  {currency} {(financialSummary.grossFees || 0).toLocaleString()}
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  TOTAL EXPENSES
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#F87171', mt: 0.5 }}>
                  {currency} {financialSummary.expenses.toLocaleString()}
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  NET INSTITUTE BALANCE
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#A5B4FC' : '#4F46E5', mt: 0.5 }}>
                  {currency} {financialSummary.net.toLocaleString()}
                </Typography>
              </Box>
            </Grid>
          </Grid>

          {loading ? (
            <Box display="flex" justifyContent="center" p={4}>
              <CircularProgress sx={{ color: '#6366F1' }} />
            </Box>
          ) : (
            <TableContainer
              sx={{
                maxHeight: 320,
                borderRadius: '12px',
                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
              }}
            >
              <Table stickyHeader size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={tableHeadCellSx}>Date</TableCell>
                    <TableCell sx={tableHeadCellSx}>Description</TableCell>
                    <TableCell sx={tableHeadCellSx}>Category</TableCell>
                    <TableCell sx={tableHeadCellSx}>Type</TableCell>
                    <TableCell align="right" sx={tableHeadCellSx}>
                      Amount (LKR)
                    </TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredTransactions.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} align="center" sx={{ ...tableBodyCellSx, py: 4, color: darkMode ? '#94A3B8' : '#64748B' }}>
                        No financial transactions found for this period.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredTransactions.map((tx, idx) => (
                      <TableRow key={tx.id || idx}>
                        <TableCell sx={tableBodyCellSx}>{tx.dateFormatted}</TableCell>
                        <TableCell sx={tableBodyCellSx}>{tx.description}</TableCell>
                        <TableCell sx={tableBodyCellSx}>{tx.categoryName}</TableCell>
                        <TableCell sx={tableBodyCellSx}>
                          <Chip
                            size="small"
                            label={tx.isRevenue ? 'Revenue' : 'Expense'}
                            sx={{
                              fontWeight: 600,
                              fontSize: '0.72rem',
                              backgroundColor: tx.isRevenue
                                ? darkMode ? 'rgba(16, 185, 129, 0.18)' : '#D1FAE5'
                                : darkMode ? 'rgba(239, 68, 68, 0.18)' : '#FEE2E2',
                              color: tx.isRevenue
                                ? darkMode ? '#6EE7B7' : '#065F46'
                                : darkMode ? '#FCA5A5' : '#991B1B',
                            }}
                          />
                        </TableCell>
                        <TableCell align="right" sx={{ ...tableBodyCellSx, fontWeight: 600 }}>
                          {tx.amountNumber.toLocaleString()}
                          {tx.isRevenue && tx.instituteShareType && tx.instituteShareType !== 'direct' && (
                            <Typography variant="caption" sx={{ display: 'block', color: '#10B981', fontWeight: 600 }}>
                              {tx.instituteShareType === 'owner'
                                ? `Owner (100%): ${tx.instituteShareNumber.toLocaleString()}`
                                : tx.instituteShareType === 'rental'
                                  ? `Rental (${currency} ${Number(tx.monthlyRental || 0).toLocaleString()}/mo)`
                                  : `Share (${tx.instituteSharePercentage}%): ${tx.instituteShareNumber.toLocaleString()}`}
                            </Typography>
                          )}
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions sx={dialogActionsSx}>
          <Button
            onClick={() => setOpenDialog(null)}
            sx={{ color: darkMode ? '#94A3B8' : '#475569', textTransform: 'none', fontWeight: 600 }}
          >
            {t('common.close')}
          </Button>
          <Button
            variant="outlined"
            startIcon={<CsvIcon fontSize="small" />}
            onClick={() => {
              downloadCsv(
                `${orgSlug}-financial-report-${financialScope === 'annual' ? selectedYear : dayjs().format('YYYY-MM-DD')}.csv`,
                ['Date', 'Description', 'Category', 'Type', 'Method', `Amount (${currency})`],
                filteredTransactions.map((tx) => [
                  tx.dateFormatted,
                  tx.description,
                  tx.categoryName,
                  tx.isRevenue ? 'Revenue' : 'Expense',
                  tx.paymentMethod,
                  tx.amountNumber,
                ])
              );
              setSnackbar({ open: true, message: 'Financial CSV exported!', severity: 'success' });
            }}
            sx={{
              borderColor: darkMode ? 'rgba(129, 140, 248, 0.5)' : '#C7D2FE',
              color: darkMode ? '#A5B4FC' : '#4F46E5',
              borderRadius: '10px',
              textTransform: 'none',
              fontWeight: 600,
            }}
          >
            {t('reports.exportCsv')}
          </Button>
          <PDFDownloadLink
            document={
              <FinancialReportPDF
                transactions={filteredTransactions}
                scope={financialScope}
                year={selectedYear}
                summary={financialSummary}
                orgName={orgName}
                orgTagline={orgTagline}
                currency={currency}
              />
            }
            fileName={`${orgSlug}-financial-report-${financialScope === 'annual' ? selectedYear : dayjs().format('YYYY-MM-DD')}.pdf`}
            style={{ textDecoration: 'none' }}
          >
            {({ loading: pdfLoading }) => (
              <Button
                variant="contained"
                disabled={pdfLoading}
                startIcon={<FileDownload fontSize="small" />}
                sx={{
                  background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  textTransform: 'none',
                  fontWeight: 700,
                  '&:hover': { background: '#4338CA' },
                }}
              >
                {pdfLoading ? 'Preparing PDF...' : t('reports.downloadPdf')}
              </Button>
            )}
          </PDFDownloadLink>
        </DialogActions>
      </Dialog>
      )}

      {/* 2. Attendance Report Dialog */}
      <Dialog
        open={openDialog === 'attendance'}
        onClose={() => setOpenDialog(null)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogTitle sx={dialogTitleSx}>
          <Avatar sx={{ background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)', borderRadius: '12px' }}>
            <School sx={{ color: '#FFFFFF' }} />
          </Avatar>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
              {t('reports.attendanceTitle')}
            </Typography>
            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
              Class-level attendance breakdown and export
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ px: 3, pb: 3, pt: '24px !important' }}>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            {/* 1. Teacher Selector */}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small" sx={fieldSx}>
                <InputLabel shrink>Teacher</InputLabel>
                <Select
                  value={attendanceTeacherId}
                  label="Teacher"
                  displayEmpty
                  notched
                  onChange={(e) => {
                    setAttendanceTeacherId(e.target.value);
                    setSelectedClassId('');
                  }}
                  MenuProps={menuProps}
                >
                  <MenuItem value="">
                    <em>{teachersLoading && teachers.length === 0 ? 'Loading teachers...' : 'Select a teacher...'}</em>
                  </MenuItem>
                  {teachers.map((teacher) => (
                    <MenuItem key={teacher.id} value={teacher.id}>
                      {teacher.name} {teacher.subjects ? `— ${teacher.subjects}` : ''}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* 2. Class Selector (only shows classes for selected Teacher) */}
            <Grid item xs={12} sm={6}>
              <FormControl fullWidth size="small" sx={fieldSx}>
                <InputLabel shrink>Class</InputLabel>
                <Select
                  value={selectedClassId}
                  label="Class"
                  displayEmpty
                  notched
                  onChange={(e) => setSelectedClassId(e.target.value)}
                  MenuProps={menuProps}
                  disabled={!attendanceTeacherId || attendanceClassesForTeacher.length === 0}
                >
                  <MenuItem value="">
                    <em>
                      {!attendanceTeacherId
                        ? 'Select a teacher first'
                        : attendanceClassesForTeacher.length === 0
                          ? 'No classes assigned to this teacher'
                          : 'Select a class...'}
                    </em>
                  </MenuItem>
                  {attendanceClassesForTeacher.map((cls) => (
                    <MenuItem key={cls.class_id} value={cls.class_id}>
                      {cls.class_name || `${cls.subject} - A/L ${cls.al_year}`} ({cls.class_id})
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            </Grid>

            {/* 3. Filter Period: Monthly / Annual / All Time */}
            <Grid item xs={12} sm={attendancePeriod === 'monthly' ? 4 : attendancePeriod === 'annual' ? 6 : 12}>
              <FormControl fullWidth size="small" sx={fieldSx}>
                <InputLabel>Report Period</InputLabel>
                <Select
                  value={attendancePeriod}
                  label="Report Period"
                  onChange={(e) => setAttendancePeriod(e.target.value)}
                  MenuProps={menuProps}
                >
                  <MenuItem value="monthly">Monthly Wise</MenuItem>
                  <MenuItem value="annual">Annual Wise</MenuItem>
                  <MenuItem value="all">All Time</MenuItem>
                </Select>
              </FormControl>
            </Grid>

            {/* 4a. Month Selector (when Monthly) */}
            {attendancePeriod === 'monthly' && (
              <Grid item xs={6} sm={4}>
                <FormControl fullWidth size="small" sx={fieldSx}>
                  <InputLabel>Month</InputLabel>
                  <Select
                    value={attendanceMonth}
                    label="Month"
                    onChange={(e) => setAttendanceMonth(Number(e.target.value))}
                    MenuProps={menuProps}
                  >
                    {monthOptions.map((m) => (
                      <MenuItem key={m.value} value={m.value}>
                        {m.label}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            )}

            {/* 4b. Year Selector (when Monthly or Annual) */}
            {(attendancePeriod === 'monthly' || attendancePeriod === 'annual') && (
              <Grid item xs={attendancePeriod === 'monthly' ? 6 : 12} sm={attendancePeriod === 'monthly' ? 4 : 6}>
                <FormControl fullWidth size="small" sx={fieldSx}>
                  <InputLabel>Year</InputLabel>
                  <Select
                    value={attendanceYear}
                    label="Year"
                    onChange={(e) => setAttendanceYear(Number(e.target.value))}
                    MenuProps={menuProps}
                  >
                    {attendanceYears.map((yr) => (
                      <MenuItem key={yr} value={yr}>
                        {yr}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid>
            )}
          </Grid>

          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={6} sm={3}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  TOTAL RECORDS
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', mt: 0.5 }}>
                  {attendanceSummary.total}
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  PRESENT
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#10B981', mt: 0.5 }}>
                  {attendanceSummary.present}
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  ABSENT / OTHER
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#F87171', mt: 0.5 }}>
                  {attendanceSummary.absent}
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={6} sm={3}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  ATTENDANCE RATE
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#A5B4FC' : '#4F46E5', mt: 0.5 }}>
                  {attendanceSummary.rate}%
                </Typography>
              </Box>
            </Grid>
          </Grid>

          {attendanceLoading ? (
            <Box display="flex" justifyContent="center" p={4}>
              <CircularProgress sx={{ color: '#6366F1' }} />
            </Box>
          ) : (
            <TableContainer
              sx={{
                maxHeight: 300,
                borderRadius: '12px',
                border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
              }}
            >
              <Table stickyHeader size="small">
                <TableHead>
                  <TableRow>
                    <TableCell sx={tableHeadCellSx}>Date</TableCell>
                    <TableCell sx={tableHeadCellSx}>Student ID</TableCell>
                    <TableCell sx={tableHeadCellSx}>Student Name</TableCell>
                    <TableCell sx={tableHeadCellSx}>Status</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {filteredAttendanceRecords.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} align="center" sx={{ ...tableBodyCellSx, py: 4, color: darkMode ? '#94A3B8' : '#64748B' }}>
                        {!attendanceTeacherId
                          ? 'Select a teacher first to view their classes.'
                          : attendanceClassesForTeacher.length === 0
                            ? 'No classes assigned to the selected teacher.'
                            : !selectedClassId
                              ? 'Select a class above to view attendance records.'
                              : attendancePeriod === 'monthly'
                                ? `No attendance records found for ${monthOptions.find((m) => m.value === attendanceMonth)?.label} ${attendanceYear}.`
                                : attendancePeriod === 'annual'
                                  ? `No attendance records found for ${attendanceYear}.`
                                  : 'No attendance records marked for this class yet.'}
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredAttendanceRecords.map((rec, idx) => (
                      <TableRow key={rec.id || idx}>
                        <TableCell sx={tableBodyCellSx}>
                          {rec.attendance_date ? dayjs(rec.attendance_date).format('YYYY-MM-DD') : '-'}
                        </TableCell>
                        <TableCell sx={tableBodyCellSx}>{rec.student_id || '-'}</TableCell>
                        <TableCell sx={tableBodyCellSx}>{rec.student?.name || rec.student_name || '-'}</TableCell>
                        <TableCell sx={tableBodyCellSx}>
                          <Chip
                            size="small"
                            label={rec.status || 'unknown'}
                            sx={{
                              textTransform: 'capitalize',
                              fontWeight: 600,
                              fontSize: '0.72rem',
                              backgroundColor:
                                String(rec.status).toLowerCase() === 'present'
                                  ? darkMode ? 'rgba(16, 185, 129, 0.18)' : '#D1FAE5'
                                  : darkMode ? 'rgba(239, 68, 68, 0.18)' : '#FEE2E2',
                              color:
                                String(rec.status).toLowerCase() === 'present'
                                  ? darkMode ? '#6EE7B7' : '#065F46'
                                  : darkMode ? '#FCA5A5' : '#991B1B',
                            }}
                          />
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </TableContainer>
          )}
        </DialogContent>
        <DialogActions sx={dialogActionsSx}>
          <Button
            onClick={() => setOpenDialog(null)}
            sx={{ color: darkMode ? '#94A3B8' : '#475569', textTransform: 'none', fontWeight: 600 }}
          >
            {t('common.close')}
          </Button>
          <Button
            variant="outlined"
            disabled={!selectedClassId}
            startIcon={<CsvIcon fontSize="small" />}
            onClick={() => {
              const periodSuffix =
                attendancePeriod === 'monthly'
                  ? `${attendanceYear}-${String(attendanceMonth).padStart(2, '0')}`
                  : attendancePeriod === 'annual'
                    ? `${attendanceYear}`
                    : dayjs().format('YYYY-MM-DD');
              downloadCsv(
                `${orgSlug}-attendance-${selectedClassId || 'all'}-${periodSuffix}.csv`,
                ['Date', 'Student ID', 'Student Name', 'Status'],
                filteredAttendanceRecords.map((rec) => [
                  rec.attendance_date ? dayjs(rec.attendance_date).format('YYYY-MM-DD') : '-',
                  rec.student_id || '-',
                  rec.student?.name || rec.student_name || '-',
                  rec.status || '-',
                ])
              );
              setSnackbar({ open: true, message: 'Attendance CSV exported!', severity: 'success' });
            }}
            sx={{
              borderColor: darkMode ? 'rgba(129, 140, 248, 0.5)' : '#C7D2FE',
              color: darkMode ? '#A5B4FC' : '#4F46E5',
              borderRadius: '10px',
              textTransform: 'none',
              fontWeight: 600,
              '&.Mui-disabled': {
                borderColor: darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0',
                color: darkMode ? '#64748B' : '#94A3B8',
              },
            }}
          >
            {t('reports.exportCsv')}
          </Button>
          {selectedClassId ? (
            <PDFDownloadLink
              document={
                <AttendanceReportPDF
                  records={filteredAttendanceRecords}
                  summary={attendanceSummary}
                  teacherName={teachers.find((teacher) => teacher.id === attendanceTeacherId)?.name || 'N/A'}
                  className={classes.find((c) => c.class_id === selectedClassId)?.class_name || selectedClassId}
                  classId={selectedClassId}
                  periodLabel={
                    attendancePeriod === 'monthly'
                      ? `${monthOptions.find((m) => m.value === attendanceMonth)?.label} ${attendanceYear}`
                      : attendancePeriod === 'annual'
                        ? `Annual ${attendanceYear}`
                        : 'All Time'
                  }
                  orgName={orgName}
                  orgTagline={orgTagline}
                />
              }
              fileName={`${orgSlug}-attendance-${selectedClassId}-${
                attendancePeriod === 'monthly'
                  ? `${attendanceYear}-${String(attendanceMonth).padStart(2, '0')}`
                  : attendancePeriod === 'annual'
                    ? `${attendanceYear}`
                    : dayjs().format('YYYY-MM-DD')
              }.pdf`}
              style={{ textDecoration: 'none' }}
            >
              {({ loading: pdfLoading }) => (
                <Button
                  variant="contained"
                  disabled={pdfLoading}
                  startIcon={<FileDownload fontSize="small" />}
                  sx={{
                    background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
                    color: '#FFFFFF',
                    borderRadius: '10px',
                    textTransform: 'none',
                    fontWeight: 700,
                    '&:hover': { background: '#4338CA' },
                  }}
                >
                  {pdfLoading ? 'Preparing PDF...' : t('reports.downloadPdf')}
                </Button>
              )}
            </PDFDownloadLink>
          ) : (
            <Button
              variant="contained"
              disabled
              startIcon={<FileDownload fontSize="small" />}
              sx={{
                borderRadius: '10px',
                textTransform: 'none',
                fontWeight: 700,
                '&.Mui-disabled': {
                  background: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0',
                  color: darkMode ? '#64748B' : '#94A3B8',
                },
              }}
            >
              {t('reports.downloadPdf')}
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* 3. Teacher Performance Dialog */}
      <Dialog
        open={openDialog === 'performance'}
        onClose={() => setOpenDialog(null)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogTitle sx={dialogTitleSx}>
          <Avatar sx={{ background: 'linear-gradient(135deg, #0D9488 0%, #0F766E 100%)', borderRadius: '12px' }}>
            <Assessment sx={{ color: '#FFFFFF' }} />
          </Avatar>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
              {t('reports.performanceTitle')}
            </Typography>
            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
              {isSuperAdmin
                ? 'Overview of registered faculty, assigned classes, and average class fees'
                : 'Overview of registered faculty and assigned classes'}
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ px: 3, pb: 3, pt: '24px !important' }}>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12} sm={4}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  TOTAL TEACHERS
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A', mt: 0.5 }}>
                  {teachers.length}
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  TOTAL CLASSES
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: '#0D9488', mt: 0.5 }}>
                  {classes.length}
                </Typography>
              </Box>
            </Grid>
            <Grid item xs={12} sm={4}>
              <Box sx={statCardSx}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', fontWeight: 600 }}>
                  ACTIVE CLASSES
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800, color: darkMode ? '#A5B4FC' : '#4F46E5', mt: 0.5 }}>
                  {classes.filter((c) => c.status === 'active').length}
                </Typography>
              </Box>
            </Grid>
          </Grid>

          <TableContainer
            sx={{
              maxHeight: 340,
              borderRadius: '12px',
              border: `1px solid ${darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'}`,
            }}
          >
            <Table stickyHeader size="small">
              <TableHead>
                <TableRow>
                  <TableCell sx={tableHeadCellSx}>Teacher</TableCell>
                  <TableCell sx={tableHeadCellSx}>Subjects</TableCell>
                  <TableCell sx={tableHeadCellSx}>Qualification</TableCell>
                  <TableCell sx={tableHeadCellSx}>Experience</TableCell>
                  <TableCell align="center" sx={tableHeadCellSx}>
                    Active Classes
                  </TableCell>
                  {isSuperAdmin && (
                    <TableCell align="right" sx={tableHeadCellSx}>
                      Avg Fee ({currency})
                    </TableCell>
                  )}
                </TableRow>
              </TableHead>
              <TableBody>
                {teacherPerformanceRows.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={isSuperAdmin ? 6 : 5} align="center" sx={{ ...tableBodyCellSx, py: 4, color: darkMode ? '#94A3B8' : '#64748B' }}>
                      No teacher records found.
                    </TableCell>
                  </TableRow>
                ) : (
                  teacherPerformanceRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell sx={tableBodyCellSx}>
                        <Typography variant="body2" sx={{ fontWeight: 600, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                          {row.name}
                        </Typography>
                        <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                          {row.id}
                        </Typography>
                      </TableCell>
                      <TableCell sx={tableBodyCellSx}>{row.subjects}</TableCell>
                      <TableCell sx={tableBodyCellSx}>{row.qualification}</TableCell>
                      <TableCell sx={tableBodyCellSx}>{row.experience}</TableCell>
                      <TableCell align="center" sx={tableBodyCellSx}>
                        <Chip
                          size="small"
                          label={`${row.activeClasses} / ${row.totalClasses}`}
                          sx={{
                            fontWeight: 700,
                            fontSize: '0.75rem',
                            backgroundColor: darkMode ? 'rgba(99, 102, 241, 0.2)' : '#EEF2FF',
                            color: darkMode ? '#A5B4FC' : '#4F46E5',
                          }}
                        />
                      </TableCell>
                      {isSuperAdmin && (
                        <TableCell align="right" sx={{ ...tableBodyCellSx, fontWeight: 600 }}>
                          {row.avgFee.toLocaleString()}
                        </TableCell>
                      )}
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </TableContainer>
        </DialogContent>
        <DialogActions sx={dialogActionsSx}>
          <Button
            onClick={() => setOpenDialog(null)}
            sx={{ color: darkMode ? '#94A3B8' : '#475569', textTransform: 'none', fontWeight: 600 }}
          >
            {t('common.close')}
          </Button>
          <Button
            variant="outlined"
            startIcon={<CsvIcon fontSize="small" />}
            onClick={() => {
              const csvHeaders = isSuperAdmin
                ? ['Teacher ID', 'Name', 'Email', 'Subjects', 'Qualification', 'Experience', 'Active Classes', 'Total Classes', `Avg Fee (${currency})`]
                : ['Teacher ID', 'Name', 'Email', 'Subjects', 'Qualification', 'Experience', 'Active Classes', 'Total Classes'];
              downloadCsv(
                `${orgSlug}-teacher-performance-${dayjs().format('YYYY-MM-DD')}.csv`,
                csvHeaders,
                teacherPerformanceRows.map((r) =>
                  isSuperAdmin
                    ? [r.id, r.name, r.email, r.subjects, r.qualification, r.experience, r.activeClasses, r.totalClasses, r.avgFee]
                    : [r.id, r.name, r.email, r.subjects, r.qualification, r.experience, r.activeClasses, r.totalClasses]
                )
              );
              setSnackbar({ open: true, message: 'Teacher performance CSV exported!', severity: 'success' });
            }}
            sx={{
              borderColor: darkMode ? 'rgba(129, 140, 248, 0.5)' : '#C7D2FE',
              color: darkMode ? '#A5B4FC' : '#4F46E5',
              borderRadius: '10px',
              textTransform: 'none',
              fontWeight: 600,
            }}
          >
            {t('reports.exportCsv')}
          </Button>
          <PDFDownloadLink
            document={
              <TeacherPerformancePDF
                rows={teacherPerformanceRows}
                totalClasses={classes.length}
                activeClasses={classes.filter((c) => c.status === 'active').length}
                orgName={orgName}
                orgTagline={orgTagline}
                currency={currency}
                includeFinancial={isSuperAdmin}
              />
            }
            fileName={`${orgSlug}-teacher-performance-${dayjs().format('YYYY-MM-DD')}.pdf`}
            style={{ textDecoration: 'none' }}
          >
            {({ loading: pdfLoading }) => (
              <Button
                variant="contained"
                disabled={pdfLoading}
                startIcon={<FileDownload fontSize="small" />}
                sx={{
                  background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  textTransform: 'none',
                  fontWeight: 700,
                  '&:hover': { background: '#4338CA' },
                }}
              >
                {pdfLoading ? 'Preparing PDF...' : t('reports.downloadPdf')}
              </Button>
            )}
          </PDFDownloadLink>
        </DialogActions>
      </Dialog>

      {/* 4. Teacher Agreement Generator Dialog (Super Admin only) */}
      {isSuperAdmin && (
      <Dialog
        open={openDialog === 'agreement'}
        onClose={() => setOpenDialog(null)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: dialogPaperSx }}
      >
        <DialogTitle sx={dialogTitleSx}>
          <Avatar sx={{ background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)', borderRadius: '12px' }}>
            <DescriptionIcon sx={{ color: '#FFFFFF' }} />
          </Avatar>
          <Box>
            <Typography variant="h6" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
              {t('reports.agreementTitle')}
            </Typography>
            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
              Select a faculty member and customize monthly revenue-sharing terms
            </Typography>
          </Box>
        </DialogTitle>
        <DialogContent sx={{ px: 3, pb: 3, pt: '24px !important' }}>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            <Grid item xs={12}>
              <FormControl fullWidth size="small" sx={fieldSx}>
                <InputLabel shrink>Select Registered Teacher (Optional Auto-Fill)</InputLabel>
                <Select
                  value={selectedTeacherId}
                  label="Select Registered Teacher (Optional Auto-Fill)"
                  displayEmpty
                  notched
                  onChange={(e) => handleSelectAgreementTeacher(e.target.value)}
                  MenuProps={menuProps}
                >
                  <MenuItem value="">
                    <em>Custom / Enter manually</em>
                  </MenuItem>
                  {teachersLoading && teachers.length === 0 ? (
                    <MenuItem disabled value="__loading__">
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <CircularProgress size={16} sx={{ color: '#6366F1' }} />
                        <span>Loading registered teachers...</span>
                      </Box>
                    </MenuItem>
                  ) : teachers.length === 0 ? (
                    <MenuItem disabled value="__empty__">
                      <em>No registered teachers found</em>
                    </MenuItem>
                  ) : (
                    teachers.map((teacher) => (
                      <MenuItem key={teacher.id} value={teacher.id}>
                        {teacher.name} ({teacher.id}) — {teacher.subjects || 'General'}
                      </MenuItem>
                    ))
                  )}
                </Select>
              </FormControl>
              {teachersError && teachers.length === 0 && (
                <Alert
                  severity="warning"
                  sx={{ mt: 1, py: 0.25, borderRadius: '10px' }}
                  action={
                    <Button
                      color="inherit"
                      size="small"
                      onClick={() => fetchTeachers()}
                      sx={{ fontWeight: 700, textTransform: 'none' }}
                    >
                      Retry
                    </Button>
                  }
                >
                  {teachersError}
                </Alert>
              )}
            </Grid>

            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Teacher Name"
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                sx={fieldSx}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Teacher ID"
                value={teacherId}
                onChange={(e) => setTeacherId(e.target.value)}
                sx={fieldSx}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                label="Subject / Class"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                sx={fieldSx}
              />
            </Grid>
            <Grid item xs={12} sm={6}>
              <TextField
                fullWidth
                size="small"
                type="date"
                label="Agreement Date"
                InputLabelProps={{ shrink: true }}
                value={agreementDate}
                onChange={(e) => setAgreementDate(e.target.value)}
                sx={fieldSx}
              />
            </Grid>
            <Grid item xs={12}>
              <FormControl fullWidth size="small" sx={fieldSx}>
                <InputLabel shrink>Institute Share Type</InputLabel>
                <Select
                  value={agreementShareType}
                  label="Institute Share Type"
                  notched
                  onChange={(e) => {
                    const nextType = e.target.value;
                    setAgreementShareType(nextType);
                    if (nextType === 'owner') {
                      setPercentage(100);
                      setRental(0);
                    } else if (nextType === 'rental') {
                      setPercentage(0);
                    } else if (nextType === 'percentage') {
                      setRental(0);
                      if (!percentage || percentage === 100) setPercentage(orgSettings.defaultInstituteShare ?? 20);
                    }
                  }}
                  MenuProps={menuProps}
                >
                  <MenuItem value="percentage">Monthly Revenue (%) — Percentage of Student Fees</MenuItem>
                  <MenuItem value="rental">Monthly Rental — Fixed Monthly Amount ({currency})</MenuItem>
                  <MenuItem value="both">Monthly Revenue (%) + Monthly Rental</MenuItem>
                  <MenuItem value="owner">Institute Owner / Super Admin — 100% Institute Revenue</MenuItem>
                </Select>
              </FormControl>
            </Grid>
            <Grid item xs={12} sm={agreementShareType === 'owner' ? 12 : agreementShareType === 'both' ? 4 : 6}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label={`Monthly Student Fees Revenue (${currency})`}
                value={monthlyRevenueInput}
                onChange={(e) => setMonthlyRevenueInput(Number(e.target.value) || 0)}
                sx={fieldSx}
              />
            </Grid>
            {(agreementShareType === 'rental' || agreementShareType === 'both') && (
              <Grid item xs={12} sm={agreementShareType === 'both' ? 4 : 6}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label={`Monthly Rental (${currency})`}
                  value={rental}
                  onChange={(e) => setRental(Number(e.target.value) || 0)}
                  sx={fieldSx}
                />
              </Grid>
            )}
            {(agreementShareType === 'percentage' || agreementShareType === 'both') && (
              <Grid item xs={12} sm={agreementShareType === 'both' ? 4 : 6}>
                <TextField
                  fullWidth
                  size="small"
                  type="number"
                  label="Institute Share (%)"
                  inputProps={{ min: 0, max: 100 }}
                  value={percentage}
                  onChange={(e) => setPercentage(Number(e.target.value) || 0)}
                  sx={fieldSx}
                />
              </Grid>
            )}
          </Grid>

          <Box
            sx={{
              p: 2.25,
              borderRadius: '12px',
              backgroundColor: darkMode ? 'rgba(79, 70, 229, 0.14)' : '#EEF2FF',
              border: `1px solid ${darkMode ? 'rgba(129, 140, 248, 0.3)' : '#C7D2FE'}`,
            }}
          >
            <Typography variant="subtitle2" sx={{ fontWeight: 700, color: darkMode ? '#C7D2FE' : '#3730A3', mb: 1 }}>
              Live Settlement Breakdown
            </Typography>
            <Grid container spacing={2}>
              <Grid item xs={12} sm={3}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                  Revenue Share ({effectivePercentage}%)
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                  {currency} {amountToOwner.toLocaleString()}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                  Classroom Rental
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                  {currency} {effectiveRental.toLocaleString()}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                  Total Institute Share
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, color: darkMode ? '#A5B4FC' : '#4F46E5' }}>
                  {currency} {totalInstituteShare.toLocaleString()}
                </Typography>
              </Grid>
              <Grid item xs={12} sm={3}>
                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                  Teacher Net Payout
                </Typography>
                <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#10B981' }}>
                  {currency} {teacherPayout.toLocaleString()}
                </Typography>
              </Grid>
            </Grid>
          </Box>
        </DialogContent>
        <DialogActions sx={dialogActionsSx}>
          <Button
            onClick={() => setOpenDialog(null)}
            sx={{ color: darkMode ? '#94A3B8' : '#475569', textTransform: 'none', fontWeight: 600 }}
          >
            {t('common.close')}
          </Button>
          <PDFDownloadLink
            document={
              <TeacherAgreementPDF
                data={{
                  teacherName,
                  teacherId,
                  date: agreementDate,
                  subject,
                  shareType: agreementShareType,
                  rental: effectiveRental,
                  percentage: effectivePercentage,
                  totalRevenue: Number(monthlyRevenueInput) || 0,
                  amountToOwner,
                  totalInstituteShare,
                  teacherPayout,
                }}
                orgName={orgName}
                orgTagline={orgTagline}
                currency={currency}
              />
            }
            fileName={`${orgSlug}-teacher-agreement-${(teacherName || 'teacher').replace(/\s+/g, '-')}-${agreementDate}.pdf`}
            style={{ textDecoration: 'none' }}
          >
            {({ loading: pdfLoading }) => (
              <Button
                variant="contained"
                disabled={pdfLoading || !teacherName.trim()}
                startIcon={<FileDownload fontSize="small" />}
                sx={{
                  background: 'linear-gradient(135deg, #4F46E5 0%, #6366F1 100%)',
                  color: '#FFFFFF',
                  borderRadius: '10px',
                  textTransform: 'none',
                  fontWeight: 700,
                  '&:hover': { background: '#4338CA' },
                  '&.Mui-disabled': {
                    background: darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0',
                    color: darkMode ? '#64748B' : '#94A3B8',
                  },
                }}
              >
                {pdfLoading ? 'Generating PDF...' : t('reports.downloadPdf')}
              </Button>
            )}
          </PDFDownloadLink>
        </DialogActions>
      </Dialog>
      )}
    </Box>
  );
};

export default Reports;
