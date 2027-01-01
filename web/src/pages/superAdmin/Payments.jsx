import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
    Box,
    Typography,
    Button,
    Paper,
    Grid,
    Table,
    TableBody,
    TableCell,
    TableContainer,
    TableHead,
    TableRow,
    TablePagination,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    IconButton,
    Tooltip,
    Chip,
    Alert,
    Snackbar,
    CircularProgress,
    Autocomplete,
    Divider,
    Checkbox,
    FormControlLabel,
    InputAdornment,
    Tabs,
    Tab,
} from '@mui/material';
import {
    Payment as PaymentIcon,
    Add as AddIcon,
    Search as SearchIcon,
    Clear as ClearIcon,
    ReceiptLong as ReceiptIcon,
    Print as PrintIcon,
    Download as DownloadIcon,
    Undo as RefundIcon,
    AccountBalanceWallet as CashIcon,
    AccountBalance as BankIcon,
    CreditCard as CardIcon,
    Today as TodayIcon,
    CalendarMonth as MonthIcon,
    TrendingUp as RevenueIcon,
    CheckCircle as CheckCircleIcon,
    Close as CloseIcon,
    Email as EmailIcon,
    CardGiftcard as FreeCardIcon,
    Delete as DeleteIcon,
    ShoppingBag as MaterialReqIcon,
} from '@mui/icons-material';
import jsPDF from 'jspdf';
import { useTheme as useThemeContext } from '../../context/ThemeContext';
import { useOrganization } from '../../context/OrganizationContext';
import useRealtimeSync from '../../hooks/useRealtimeSync';
import MaterialPurchaseRequestsPanel from '../../components/MaterialPurchaseRequestsPanel';
import { getBackendUrl } from '../../utils/networkConfig';

const API_BASE_URL = getBackendUrl();

const PAYMENT_METHODS = [
    { value: 'cash', label: 'Cash', icon: CashIcon },
    { value: 'bank_transfer', label: 'Bank Transfer', icon: BankIcon },
    { value: 'card', label: 'Card', icon: CardIcon },
];

const formatCurrency = (amount) => {
    const num = Number(amount || 0);
    return `LKR ${num.toLocaleString('en-LK', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`;
};

const formatDateTime = (dateValue) => {
    if (!dateValue) return '-';
    const d = new Date(dateValue);
    if (Number.isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('en-GB', {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
    });
};

const getMethodLabel = (method) => {
    switch (String(method || '').toLowerCase()) {
        case 'cash':
            return 'Cash';
        case 'bank_transfer':
            return 'Bank Transfer';
        case 'card':
            return 'Card';
        default:
            return method || 'Other';
    }
};

const getCurrentMonthString = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${y}-${m}`;
};

const getTodayDateString = () => {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
};

const isStudentBlocked = (student) => {
    const status = String(student?.status || 'active').toLowerCase();
    return status === 'blocked' || status === 'inactive';
};

const Payments = () => {
    const { darkMode } = useThemeContext();
    const { settings: orgSettings } = useOrganization();
    const orgName = orgSettings.organizationName || 'Genesis';
    const orgTagline = orgSettings.organizationTagline || 'Smart Tuition Management System';

    const [payments, setPayments] = useState([]);
    const [summary, setSummary] = useState({
        completedCount: 0,
        totalCollected: 0,
        todayCollected: 0,
        monthCollected: 0,
        instituteRevenue: 0,
        instituteRevenueThisMonth: 0,
        instituteShareBreakdown: { ownerShare: 0, percentageShare: 0, rentalShare: 0 },
        methodBreakdown: { cash: 0, bank_transfer: 0, card: 0 },
    });
    const [students, setStudents] = useState([]);
    const [classes, setClasses] = useState([]);
    const [studentEnrolledClassIds, setStudentEnrolledClassIds] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Search & filter state
    const [searchQuery, setSearchQuery] = useState('');
    const [classFilter, setClassFilter] = useState('all');
    const [teacherFilter, setTeacherFilter] = useState('all');
    const [methodFilter, setMethodFilter] = useState('all');
    const [statusFilter, setStatusFilter] = useState('all');
    const [page, setPage] = useState(0);
    const [rowsPerPage, setRowsPerPage] = useState(10);

    // Record payment dialog state
    const [recordDialogOpen, setRecordDialogOpen] = useState(false);
    const [openReceiptAfterSave, setOpenReceiptAfterSave] = useState(true);
    const [formData, setFormData] = useState({
        student: null,
        classItem: null,
        amount: '',
        payment_method: 'cash',
        billing_month: getCurrentMonthString(),
        payment_date: getTodayDateString(),
        reference_number: '',
        description: '',
    });
    const [formErrors, setFormErrors] = useState({});

    // Receipt preview dialog state
    const [receiptDialog, setReceiptDialog] = useState({
        open: false,
        payment: null,
    });

    // Free cards state
    const [activeTab, setActiveTab] = useState('payments');
    const [pendingMaterialReqCount, setPendingMaterialReqCount] = useState(0);
    const [freeCards, setFreeCards] = useState([]);
    const [freeCardStatusFilter, setFreeCardStatusFilter] = useState('active');
    const [freeCardSearch, setFreeCardSearch] = useState('');
    const [freeCardDialog, setFreeCardDialog] = useState({
        open: false,
        teacher: null,
        classItem: null,
        student: null,
        reason: '',
        saving: false,
    });
    const [freeCardClassStudents, setFreeCardClassStudents] = useState([]);
    const [loadingFreeCardStudents, setLoadingFreeCardStudents] = useState(false);

    // Email receipt dialog state
    const [emailDialog, setEmailDialog] = useState({
        open: false,
        payment: null,
        email: '',
        sending: false,
    });

    // Refund dialog state
    const [refundDialog, setRefundDialog] = useState({
        open: false,
        payment: null,
        refund_amount: '',
        reason: '',
        loading: false,
    });

    // Snackbar state
    const [snackbar, setSnackbar] = useState({
        open: false,
        message: '',
        severity: 'success',
    });

    const fetchAllData = useCallback(async ({ silent = false } = {}) => {
        if (!silent) setLoading(true);
        try {
            const token = localStorage.getItem('token');
            const headers = {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
            };

            const [paymentsRes, studentsRes, classesRes, freeCardsRes] = await Promise.all([
                fetch(`${API_BASE_URL}/api/student-payments/all?limit=500`, { headers }),
                fetch(`${API_BASE_URL}/api/students`, { headers }),
                fetch(`${API_BASE_URL}/api/classes`, { headers }),
                fetch(`${API_BASE_URL}/api/free-cards`, { headers }),
            ]);

            if (paymentsRes.ok) {
                const pJson = await paymentsRes.json();
                setPayments(pJson?.data?.payments || []);
                if (pJson?.data?.summary) {
                    setSummary(pJson.data.summary);
                }
            }

            if (studentsRes.ok) {
                const sJson = await studentsRes.json();
                const uniqueMap = new Map();
                (Array.isArray(sJson) ? sJson : []).forEach((st) => {
                    if (st?.id && !uniqueMap.has(st.id)) {
                        uniqueMap.set(st.id, st);
                    }
                });
                setStudents(Array.from(uniqueMap.values()));
            }

            if (classesRes.ok) {
                const cJson = await classesRes.json();
                setClasses(Array.isArray(cJson) ? cJson : []);
            }

            if (freeCardsRes.ok) {
                const fJson = await freeCardsRes.json();
                setFreeCards(Array.isArray(fJson?.data) ? fJson.data : []);
            }
        } catch (err) {
            console.error('Error loading payments page data:', err);
            if (!silent) {
                setSnackbar({
                    open: true,
                    message: 'Failed to load payment records. Please try again.',
                    severity: 'error',
                });
            }
        } finally {
            if (!silent) setLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchAllData();
    }, [fetchAllData]);

    useRealtimeSync(
        ['payments', 'finance', 'students', 'teachers', 'classes', 'enrollments', 'free_cards'],
        () => fetchAllData({ silent: true })
    );

    // Fetch student's active enrollments when selecting a student in the Record Payment dialog
    useEffect(() => {
        const studentId = formData.student?.id;
        if (!studentId) {
            setStudentEnrolledClassIds([]);
            return;
        }
        let cancelled = false;
        const loadEnrollments = async () => {
            try {
                const token = localStorage.getItem('token');
                const res = await fetch(
                    `${API_BASE_URL}/api/enrollments/student/${studentId}?status=active`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                if (res.ok && !cancelled) {
                    const data = await res.json();
                    const ids = (data.data || []).map((e) => e.class_id).filter(Boolean);
                    setStudentEnrolledClassIds(ids);

                    // Auto-select class if student has an enrolled class and none selected yet
                    if (ids.length > 0 && !formData.classItem) {
                        const matched = classes.find((c) => c.class_id === ids[0]);
                        if (matched) {
                            setFormData((prev) => ({
                                ...prev,
                                classItem: prev.classItem || matched,
                                amount:
                                    prev.amount ||
                                    (matched.class_fees ? String(matched.class_fees) : ''),
                            }));
                        }
                    }
                }
            } catch (e) {
                // Ignore enrollment lookup errors
            }
        };
        loadEnrollments();
        return () => {
            cancelled = true;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formData.student?.id, classes]);

    const sortedClassOptions = useMemo(() => {
        if (studentEnrolledClassIds.length === 0) return classes;
        const enrolledSet = new Set(studentEnrolledClassIds);
        return [...classes].sort((a, b) => {
            const aEnrolled = enrolledSet.has(a.class_id) ? 0 : 1;
            const bEnrolled = enrolledSet.has(b.class_id) ? 0 : 1;
            if (aEnrolled !== bEnrolled) return aEnrolled - bEnrolled;
            return String(a.class_name || a.subject || '').localeCompare(
                String(b.class_name || b.subject || '')
            );
        });
    }, [classes, studentEnrolledClassIds]);

    const getPaymentTeacher = useCallback(
        (p) => {
            if (p.class?.teacher_name) return String(p.class.teacher_name).trim();
            const cls = classes.find((c) => String(c.class_id) === String(p.class_id));
            return String(cls?.teacher_name || '').trim();
        },
        [classes]
    );

    const teacherOptions = useMemo(() => {
        const names = new Set();
        classes.forEach((c) => {
            const name = String(c.teacher_name || '').trim();
            if (name) names.add(name);
        });
        payments.forEach((p) => {
            const name = String(p.class?.teacher_name || '').trim();
            if (name) names.add(name);
        });
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [classes, payments]);

    const classFilterOptions = useMemo(() => {
        if (teacherFilter === 'all') return classes;
        return classes.filter((c) => String(c.teacher_name || '').trim() === teacherFilter);
    }, [classes, teacherFilter]);

    // Active free cards: "studentId|classId" -> true
    const activeFreeCardKeys = useMemo(() => {
        const keys = new Set();
        freeCards.forEach((c) => {
            if (c.status === 'active') keys.add(`${c.student_id}|${c.class_id}`);
        });
        return keys;
    }, [freeCards]);

    const hasActiveFreeCard = useCallback(
        (studentId, classId) => activeFreeCardKeys.has(`${studentId}|${classId}`),
        [activeFreeCardKeys]
    );

    const activeClasses = useMemo(
        () => classes.filter((c) => String(c.status || 'active').toLowerCase() === 'active'),
        [classes]
    );

    const freeCardTeacherOptions = useMemo(() => {
        const names = new Set();
        activeClasses.forEach((c) => {
            const name = String(c.teacher_name || '').trim();
            if (name) names.add(name);
        });
        return Array.from(names).sort((a, b) => a.localeCompare(b));
    }, [activeClasses]);

    const freeCardClassOptions = useMemo(() => {
        if (!freeCardDialog.teacher) return [];
        return activeClasses.filter(
            (c) => String(c.teacher_name || '').trim() === freeCardDialog.teacher
        );
    }, [activeClasses, freeCardDialog.teacher]);

    // Fetch students enrolled in the selected class for Give Free Card dialog
    useEffect(() => {
        const cls = freeCardDialog.classItem;
        if (!freeCardDialog.open || !cls?.class_id) {
            setFreeCardClassStudents([]);
            setLoadingFreeCardStudents(false);
            return;
        }
        let cancelled = false;
        const loadClassStudents = async () => {
            setLoadingFreeCardStudents(true);
            try {
                const token = localStorage.getItem('token');
                const res = await fetch(
                    `${API_BASE_URL}/api/enrollments/class/${encodeURIComponent(cls.class_id)}?status=active`,
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                const merged = new Map();
                if (res.ok) {
                    const json = await res.json();
                    (json?.data || []).forEach((e) => {
                        if (e.student?.id) {
                            merged.set(e.student.id, {
                                id: e.student.id,
                                name: e.student.name,
                                email: e.student.email,
                            });
                        }
                    });
                }
                // Also include students whose profile directly references this class
                students.forEach((s) => {
                    if (
                        s?.id &&
                        !isStudentBlocked(s) &&
                        (String(s.class_id || '') === String(cls.class_id) ||
                            (cls.class_name && s.class_name === cls.class_name))
                    ) {
                        if (!merged.has(s.id)) merged.set(s.id, s);
                    }
                });
                if (!cancelled) {
                    setFreeCardClassStudents(Array.from(merged.values()));
                }
            } catch (err) {
                if (!cancelled) setFreeCardClassStudents([]);
            } finally {
                if (!cancelled) setLoadingFreeCardStudents(false);
            }
        };
        loadClassStudents();
        return () => {
            cancelled = true;
        };
    }, [freeCardDialog.open, freeCardDialog.classItem, students]);

    const freeCardStudentOptions = useMemo(() => {
        if (!freeCardDialog.classItem) return [];
        if (freeCardClassStudents.length > 0) return freeCardClassStudents;
        return students.filter((s) => !isStudentBlocked(s));
    }, [freeCardDialog.classItem, freeCardClassStudents, students]);

    const filteredFreeCards = useMemo(() => {
        const q = freeCardSearch.trim().toLowerCase();
        return freeCards.filter((c) => {
            if (freeCardStatusFilter === 'active' && c.status !== 'active') return false;
            if (freeCardStatusFilter === 'ended' && c.status === 'active') return false;
            if (!q) return true;
            return (
                String(c.student?.name || '').toLowerCase().includes(q) ||
                String(c.student_id || '').toLowerCase().includes(q) ||
                String(c.class?.class_name || c.class?.subject || '').toLowerCase().includes(q) ||
                String(c.class?.teacher_name || '').toLowerCase().includes(q) ||
                String(c.reason || '').toLowerCase().includes(q)
            );
        });
    }, [freeCards, freeCardStatusFilter, freeCardSearch]);

    const filteredPayments = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return payments.filter((p) => {
            if (teacherFilter !== 'all' && getPaymentTeacher(p) !== teacherFilter) {
                return false;
            }
            if (classFilter !== 'all' && String(p.class_id || '') !== classFilter) {
                return false;
            }
            if (
                methodFilter !== 'all' &&
                String(p.payment_method || '').toLowerCase() !== methodFilter
            ) {
                return false;
            }
            if (
                statusFilter !== 'all' &&
                String(p.status || 'completed').toLowerCase() !== statusFilter
            ) {
                return false;
            }
            if (!q) return true;
            return (
                String(p.transaction_id || '').toLowerCase().includes(q) ||
                String(p.student_id || '').toLowerCase().includes(q) ||
                String(p.student?.name || '').toLowerCase().includes(q) ||
                String(p.student?.email || '').toLowerCase().includes(q) ||
                String(p.class?.class_name || p.class?.subject || '')
                    .toLowerCase()
                    .includes(q) ||
                getPaymentTeacher(p).toLowerCase().includes(q) ||
                String(p.description || '').toLowerCase().includes(q)
            );
        });
    }, [payments, searchQuery, classFilter, teacherFilter, methodFilter, statusFilter, getPaymentTeacher]);

    const paginatedPayments = useMemo(
        () =>
            filteredPayments.slice(
                page * rowsPerPage,
                page * rowsPerPage + rowsPerPage
            ),
        [filteredPayments, page, rowsPerPage]
    );

    const handleOpenRecordDialog = () => {
        setFormData({
            student: null,
            classItem: null,
            amount: '',
            payment_method: 'cash',
            billing_month: getCurrentMonthString(),
            payment_date: getTodayDateString(),
            reference_number: '',
            description: '',
        });
        setFormErrors({});
        setStudentEnrolledClassIds([]);
        setRecordDialogOpen(true);
    };

    const handleCloseRecordDialog = () => {
        if (submitting) return;
        setRecordDialogOpen(false);
    };

    const validatePaymentForm = () => {
        const errs = {};
        if (!formData.student?.id) {
            errs.student = 'Please select a student';
        } else if (isStudentBlocked(formData.student)) {
            errs.student = 'Blocked students cannot make payments';
        }
        if (!formData.classItem?.class_id) {
            errs.classItem = 'Please select a class';
        } else if (
            formData.student?.id &&
            hasActiveFreeCard(formData.student.id, formData.classItem.class_id)
        ) {
            errs.classItem = 'This student has a free card for this class';
        }
        const amt = parseFloat(formData.amount);
        if (!formData.amount || Number.isNaN(amt) || amt <= 0) {
            errs.amount = 'Enter a valid amount greater than 0';
        }
        if (!formData.payment_method) {
            errs.payment_method = 'Select a payment method';
        }
        setFormErrors(errs);
        return Object.keys(errs).length === 0;
    };

    const handleSubmitPayment = async () => {
        if (!validatePaymentForm()) return;

        setSubmitting(true);
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/student-payments/process`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    student_id: formData.student.id,
                    class_id: formData.classItem.class_id,
                    amount: parseFloat(formData.amount),
                    payment_method: formData.payment_method,
                    billing_month: formData.billing_month,
                    payment_date: formData.payment_date,
                    reference_number: formData.reference_number.trim(),
                    description: formData.description.trim(),
                    currency: 'LKR',
                }),
            });

            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || 'Failed to record payment');
            }

            setSnackbar({
                open: true,
                message: `Payment ${result.data?.transaction_id || ''} recorded successfully.`,
                severity: 'success',
            });
            setRecordDialogOpen(false);
            await fetchAllData();

            if (openReceiptAfterSave && result.data) {
                setReceiptDialog({
                    open: true,
                    payment: result.data,
                });
            }
        } catch (err) {
            console.error('Error recording payment:', err);
            setSnackbar({
                open: true,
                message: err.message || 'Failed to record payment',
                severity: 'error',
            });
        } finally {
            setSubmitting(false);
        }
    };

    const buildReceiptPDF = (payment) => {
        const doc = new jsPDF({ unit: 'pt', format: 'a4' });
        const pageW = doc.internal.pageSize.getWidth();
        const margin = 48;
        let y = 52;

        // Top accent bar
        doc.setFillColor(30, 64, 175);
        doc.rect(0, 0, pageW, 10, 'F');

        // Organization Header
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(22);
        doc.setTextColor(15, 23, 42);
        doc.text(orgName, margin, y);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(100, 116, 139);
        doc.text(orgTagline, margin, y + 16);

        // Receipt title on right
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(18);
        doc.setTextColor(30, 64, 175);
        doc.text('PAYMENT RECEIPT', pageW - margin, y, { align: 'right' });

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(71, 85, 105);
        doc.text(`Receipt No: ${payment.transaction_id || '-'}`, pageW - margin, y + 16, {
            align: 'right',
        });
        doc.text(
            `Date: ${formatDateTime(payment.date || payment.created_at)}`,
            pageW - margin,
            y + 30,
            { align: 'right' }
        );

        y += 50;
        doc.setDrawColor(226, 232, 240);
        doc.setLineWidth(1);
        doc.line(margin, y, pageW - margin, y);

        // Status badge
        y += 26;
        const isRefunded = String(payment.status || '').toLowerCase() === 'refunded';
        doc.setFillColor(isRefunded ? 254 : 236, isRefunded ? 226 : 253, isRefunded ? 226 : 245);
        doc.roundedRect(margin, y - 14, 96, 22, 4, 4, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(isRefunded ? 185 : 5, isRefunded ? 28 : 150, isRefunded ? 28 : 105);
        doc.text(isRefunded ? 'REFUNDED' : 'PAID IN FULL', margin + 48, y + 1, { align: 'center' });

        // Student & Class Info boxes
        y += 30;
        const colW = (pageW - margin * 2 - 20) / 2;

        doc.setFillColor(248, 250, 252);
        doc.roundedRect(margin, y, colW, 92, 6, 6, 'F');
        doc.roundedRect(margin + colW + 20, y, colW, 92, 6, 6, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text('RECEIVED FROM (STUDENT)', margin + 14, y + 18);
        doc.text('CLASS DETAILS', margin + colW + 34, y + 18);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text(
            String(payment.student?.name || payment.student_name || 'Student'),
            margin + 14,
            y + 38
        );
        doc.text(
            String(
                payment.class?.class_name ||
                    payment.class_name ||
                    payment.class?.subject ||
                    'Class'
            ),
            margin + colW + 34,
            y + 38
        );

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(71, 85, 105);
        doc.text(`ID: ${payment.student?.id || payment.student_id || '-'}`, margin + 14, y + 56);
        doc.text(`Email: ${payment.student?.email || '-'}`, margin + 14, y + 72);

        doc.text(
            `Subject: ${payment.class?.subject || '-'}${
                payment.class?.al_year ? ` (A/L ${payment.class.al_year})` : ''
            }`,
            margin + colW + 34,
            y + 56
        );
        doc.text(
            `Teacher: ${payment.class?.teacher_name || '-'}`,
            margin + colW + 34,
            y + 72
        );

        // Payment Breakdown Table
        y += 120;
        doc.setFillColor(241, 245, 249);
        doc.rect(margin, y, pageW - margin * 2, 28, 'F');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10);
        doc.setTextColor(51, 65, 85);
        doc.text('DESCRIPTION', margin + 14, y + 18);
        doc.text('METHOD', pageW - margin - 180, y + 18);
        doc.text('AMOUNT', pageW - margin - 14, y + 18, { align: 'right' });

        y += 46;
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(10.5);
        doc.setTextColor(15, 23, 42);
        const descLines = doc.splitTextToSize(
            String(payment.description || 'Tuition Class Fee Payment'),
            pageW - margin * 2 - 220
        );
        doc.text(descLines, margin + 14, y);
        doc.text(getMethodLabel(payment.payment_method), pageW - margin - 180, y);
        doc.setFont('helvetica', 'bold');
        doc.text(formatCurrency(payment.amount), pageW - margin - 14, y, { align: 'right' });

        y += Math.max(descLines.length * 16, 26) + 14;
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y, pageW - margin, y);

        // Total row
        y += 28;
        doc.setFillColor(238, 242, 255);
        doc.roundedRect(pageW - margin - 230, y - 18, 230, 36, 6, 6, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(30, 64, 175);
        doc.text('TOTAL PAID:', pageW - margin - 216, y + 4);
        doc.setFontSize(13);
        doc.text(formatCurrency(payment.amount), pageW - margin - 14, y + 4, {
            align: 'right',
        });

        // Footer
        y += 72;
        doc.setDrawColor(226, 232, 240);
        doc.line(margin, y, pageW - margin, y);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(100, 116, 139);
        doc.text(
            `This is a computer-generated receipt issued by ${orgName}. Thank you for your payment.`,
            pageW / 2,
            y + 20,
            { align: 'center' }
        );

        return doc;
    };

    const handleDownloadReceiptPDF = (payment) => {
        if (!payment) return;
        const doc = buildReceiptPDF(payment);
        doc.save(`Receipt_${payment.transaction_id || payment.id}.pdf`);
    };

    const handleGrantFreeCard = async () => {
        const { student, classItem, reason } = freeCardDialog;
        if (!student?.id || !classItem?.class_id) {
            setSnackbar({
                open: true,
                message: 'Please select a student and a class.',
                severity: 'error',
            });
            return;
        }
        setFreeCardDialog((prev) => ({ ...prev, saving: true }));
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/free-cards`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    student_id: student.id,
                    class_id: classItem.class_id,
                    reason: reason.trim(),
                }),
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Failed to give free card');
            }
            setSnackbar({
                open: true,
                message: result.message || 'Free card given',
                severity: 'success',
            });
            setFreeCardDialog({ open: false, teacher: null, classItem: null, student: null, reason: '', saving: false });
            await fetchAllData();
        } catch (err) {
            setSnackbar({
                open: true,
                message: err.message || 'Failed to give free card',
                severity: 'error',
            });
            setFreeCardDialog((prev) => ({ ...prev, saving: false }));
        }
    };

    const handleRevokeFreeCard = async (card) => {
        const label = `${card.student?.name || card.student_id} - ${
            card.class?.class_name || card.class?.subject || card.class_id
        }`;
        if (!window.confirm(`Remove the free card for ${label}? The student will have to pay for this class again.`)) {
            return;
        }
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/free-cards/${card.id}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${token}` },
            });
            const result = await response.json().catch(() => ({}));
            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Failed to remove free card');
            }
            setSnackbar({ open: true, message: 'Free card removed', severity: 'success' });
            await fetchAllData();
        } catch (err) {
            setSnackbar({
                open: true,
                message: err.message || 'Failed to remove free card',
                severity: 'error',
            });
        }
    };

    const handleOpenEmailDialog = (payment) => {
        if (!payment) return;
        setEmailDialog({
            open: true,
            payment,
            email: payment.student?.email || '',
            sending: false,
        });
    };

    const handleSendReceiptEmail = async () => {
        const payment = emailDialog.payment;
        const email = emailDialog.email.trim();
        if (!payment) return;
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
            setSnackbar({
                open: true,
                message: 'Please enter a valid email address.',
                severity: 'error',
            });
            return;
        }

        setEmailDialog((prev) => ({ ...prev, sending: true }));
        try {
            const pdfDataUri = buildReceiptPDF(payment).output('datauristring');
            const pdfBase64 = pdfDataUri.substring(pdfDataUri.indexOf(',') + 1);
            const token = localStorage.getItem('token');
            const receiptId = payment.id || payment.transaction_id;
            const response = await fetch(
                `${API_BASE_URL}/api/student-payments/receipt/${encodeURIComponent(receiptId)}/email`,
                {
                    method: 'POST',
                    headers: {
                        Authorization: `Bearer ${token}`,
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ email, pdfBase64 }),
                }
            );
            const result = await response.json().catch(() => ({}));
            if (!response.ok || !result.success) {
                throw new Error(result.message || 'Failed to send receipt email');
            }
            setSnackbar({
                open: true,
                message: result.message || `Receipt emailed to ${email}`,
                severity: 'success',
            });
            setEmailDialog({ open: false, payment: null, email: '', sending: false });
        } catch (err) {
            console.error('Error sending receipt email:', err);
            setSnackbar({
                open: true,
                message: err.message || 'Failed to send receipt email',
                severity: 'error',
            });
            setEmailDialog((prev) => ({ ...prev, sending: false }));
        }
    };

    const handlePrintReceipt = (payment) => {
        if (!payment) return;
        const isRefunded = String(payment.status || '').toLowerCase() === 'refunded';
        const printWindow = window.open('', '_blank', 'width=800,height=700');
        if (!printWindow) return;

        printWindow.document.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Payment Receipt - ${payment.transaction_id || ''}</title>
                <style>
                    body { font-family: 'Segoe UI', Arial, sans-serif; color: #0F172A; margin: 0; padding: 32px; background: #fff; }
                    .receipt { max-width: 680px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 12px; overflow: hidden; }
                    .bar { height: 8px; background: #1E40AF; }
                    .content { padding: 28px 32px; }
                    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid #E2E8F0; padding-bottom: 18px; margin-bottom: 20px; }
                    .org-name { font-size: 22px; font-weight: 800; margin: 0; }
                    .muted { color: #64748B; font-size: 13px; margin: 4px 0 0; }
                    .title { font-size: 18px; font-weight: 800; color: #1E40AF; text-align: right; margin: 0; }
                    .badge { display: inline-block; padding: 4px 12px; border-radius: 6px; font-size: 12px; font-weight: 700; margin-bottom: 18px; background: ${isRefunded ? '#FEE2E2' : '#ECFDF5'}; color: ${isRefunded ? '#B91C1C' : '#047857'}; }
                    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin-bottom: 22px; }
                    .box { background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 14px 16px; }
                    .box-label { font-size: 11px; font-weight: 700; color: #64748B; letter-spacing: 0.05em; margin-bottom: 6px; }
                    .box-val { font-size: 15px; font-weight: 700; margin: 0 0 4px; }
                    .box-sub { font-size: 13px; color: #475569; margin: 2px 0; }
                    table { width: 100%; border-collapse: collapse; margin-bottom: 20px; }
                    th { text-align: left; font-size: 12px; color: #475569; background: #F1F5F9; padding: 10px 12px; text-transform: uppercase; }
                    td { padding: 14px 12px; border-bottom: 1px solid #E2E8F0; font-size: 14px; }
                    .right { text-align: right; }
                    .total-row { display: flex; justify-content: flex-end; }
                    .total-box { background: #EEF2FF; color: #1E40AF; padding: 12px 20px; border-radius: 8px; font-weight: 800; font-size: 16px; }
                    .footer { text-align: center; font-size: 12px; color: #64748B; margin-top: 28px; padding-top: 14px; border-top: 1px solid #E2E8F0; }
                    @media print { body { padding: 0; } .receipt { border: none; } }
                </style>
            </head>
            <body>
                <div class="receipt">
                    <div class="bar"></div>
                    <div class="content">
                        <div class="header">
                            <div>
                                <p class="org-name">${orgName}</p>
                                <p class="muted">${orgTagline}</p>
                            </div>
                            <div>
                                <p class="title">PAYMENT RECEIPT</p>
                                <p class="muted" style="text-align:right">Receipt No: <strong>${payment.transaction_id || '-'}</strong></p>
                                <p class="muted" style="text-align:right">Date: ${formatDateTime(payment.date || payment.created_at)}</p>
                            </div>
                        </div>
                        <span class="badge">${isRefunded ? 'REFUNDED' : 'PAID IN FULL'}</span>
                        <div class="grid">
                            <div class="box">
                                <div class="box-label">RECEIVED FROM (STUDENT)</div>
                                <p class="box-val">${payment.student?.name || payment.student_name || '-'}</p>
                                <p class="box-sub">ID: ${payment.student?.id || payment.student_id || '-'}</p>
                                <p class="box-sub">${payment.student?.email || ''}</p>
                            </div>
                            <div class="box">
                                <div class="box-label">CLASS DETAILS</div>
                                <p class="box-val">${payment.class?.class_name || payment.class_name || payment.class?.subject || '-'}</p>
                                <p class="box-sub">Subject: ${payment.class?.subject || '-'}${payment.class?.al_year ? ` (A/L ${payment.class.al_year})` : ''}</p>
                                <p class="box-sub">Teacher: ${payment.class?.teacher_name || '-'}</p>
                            </div>
                        </div>
                        <table>
                            <thead>
                                <tr>
                                    <th>Description</th>
                                    <th>Method</th>
                                    <th class="right">Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>${payment.description || 'Tuition Class Fee Payment'}</td>
                                    <td>${getMethodLabel(payment.payment_method)}</td>
                                    <td class="right"><strong>${formatCurrency(payment.amount)}</strong></td>
                                </tr>
                            </tbody>
                        </table>
                        <div class="total-row">
                            <div class="total-box">Total Paid: ${formatCurrency(payment.amount)}</div>
                        </div>
                        <div class="footer">
                            This is an official payment receipt generated by ${orgName}. Thank you!
                        </div>
                    </div>
                </div>
                <script>window.onload = function() { window.print(); };</script>
            </body>
            </html>
        `);
        printWindow.document.close();
    };

    const handleOpenRefundDialog = (payment) => {
        setRefundDialog({
            open: true,
            payment,
            refund_amount: String(payment.amount || ''),
            reason: '',
            loading: false,
        });
    };

    const handleConfirmRefund = async () => {
        const target = refundDialog.payment;
        if (!target) return;
        const amt = parseFloat(refundDialog.refund_amount);
        if (Number.isNaN(amt) || amt <= 0 || amt > parseFloat(target.amount)) {
            setSnackbar({
                open: true,
                message: 'Enter a valid refund amount up to the original payment.',
                severity: 'error',
            });
            return;
        }

        setRefundDialog((prev) => ({ ...prev, loading: true }));
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${API_BASE_URL}/api/student-payments/refund`, {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    transaction_id: target.transaction_id,
                    refund_amount: amt,
                    reason: refundDialog.reason.trim() || 'Refunded by administrator',
                }),
            });
            const result = await response.json();
            if (!response.ok) {
                throw new Error(result.message || 'Refund failed');
            }

            setSnackbar({
                open: true,
                message: `Refund ${result.data?.refund_id || ''} processed successfully.`,
                severity: 'success',
            });
            setRefundDialog({
                open: false,
                payment: null,
                refund_amount: '',
                reason: '',
                loading: false,
            });
            await fetchAllData();
        } catch (err) {
            setSnackbar({
                open: true,
                message: err.message || 'Refund processing failed',
                severity: 'error',
            });
            setRefundDialog((prev) => ({ ...prev, loading: false }));
        }
    };

    const cardSx = {
        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
        color: 'var(--org-card-text, #0F172A)',
        borderRadius: '16px',
        border: '1px solid var(--org-card-border, #E2E8F0)',
        boxShadow: darkMode
            ? '0 4px 16px rgba(0, 0, 0, 0.24)'
            : '0 4px 16px rgba(15, 23, 42, 0.04)',
    };

    const cellTextSx = {
        color: darkMode ? '#F8FAFC' : '#1E293B',
        fontWeight: 400,
        fontSize: '0.875rem',
        py: 1.75,
        px: { xs: 1.25, sm: 2 },
    };

    return (
        <Box
            sx={{
                p: { xs: 2, sm: 3 },
                minHeight: '100vh',
                backgroundColor: 'var(--org-page-bg, #F8FAFC)',
            }}
        >
            {/* Header Banner */}
            <Paper
                elevation={0}
                sx={{
                    ...cardSx,
                    p: { xs: 2.25, sm: 3 },
                    mb: 3,
                    display: 'flex',
                    flexDirection: { xs: 'column', sm: 'row' },
                    alignItems: { xs: 'flex-start', sm: 'center' },
                    justifyContent: 'space-between',
                    gap: 2,
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Box
                        sx={{
                            width: 52,
                            height: 52,
                            borderRadius: '14px',
                            background:
                                'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            boxShadow:
                                '0 8px 20px var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                            flexShrink: 0,
                        }}
                    >
                        <PaymentIcon sx={{ color: '#FFFFFF', fontSize: 28 }} />
                    </Box>
                    <Box>
                        <Typography
                            variant="h5"
                            sx={{
                                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                fontWeight: 800,
                                color: darkMode ? '#F8FAFC' : '#0F172A',
                                letterSpacing: '-0.02em',
                            }}
                        >
                            Student Payments & Receipts
                        </Typography>
                        <Typography
                            variant="body2"
                            sx={{ color: darkMode ? '#94A3B8' : '#64748B', mt: 0.25 }}
                        >
                            Record Cash, Bank Transfer, and Card fee payments and issue official receipts
                        </Typography>
                    </Box>
                </Box>

                <Button
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={handleOpenRecordDialog}
                    sx={{
                        background:
                            'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        color: '#FFFFFF',
                        borderRadius: '12px',
                        px: 3,
                        py: 1.25,
                        fontWeight: 700,
                        textTransform: 'none',
                        fontSize: '0.95rem',
                        boxShadow:
                            '0 6px 18px var(--org-primary-border, rgba(79, 70, 229, 0.35))',
                        '&:hover': {
                            background: 'var(--org-primary-dark, #4338CA)',
                            transform: 'translateY(-1px)',
                        },
                        transition: 'all 0.2s ease',
                        whiteSpace: 'nowrap',
                    }}
                >
                    Record Payment
                </Button>
            </Paper>

            <Paper elevation={0} sx={{ ...cardSx, mb: 3, px: 1 }}>
                <Tabs
                    value={activeTab}
                    onChange={(e, v) => setActiveTab(v)}
                    sx={{ minHeight: 48 }}
                >
                    <Tab
                        value="payments"
                        icon={<ReceiptIcon fontSize="small" />}
                        iconPosition="start"
                        label="Payments"
                        sx={{ textTransform: 'none', fontWeight: 700, minHeight: 48 }}
                    />
                    <Tab
                        value="freeCards"
                        icon={<FreeCardIcon fontSize="small" />}
                        iconPosition="start"
                        label={`Free Cards (${freeCards.filter((c) => c.status === 'active').length})`}
                        sx={{ textTransform: 'none', fontWeight: 700, minHeight: 48 }}
                    />
                    <Tab
                        value="materialRequests"
                        icon={<MaterialReqIcon fontSize="small" />}
                        iconPosition="start"
                        label={
                            pendingMaterialReqCount > 0
                                ? `Material Requests (${pendingMaterialReqCount} Pending)`
                                : 'Material Requests'
                        }
                        sx={{ textTransform: 'none', fontWeight: 700, minHeight: 48 }}
                    />
                </Tabs>
            </Paper>

            {activeTab === 'materialRequests' && (
                <MaterialPurchaseRequestsPanel onPendingCountChange={setPendingMaterialReqCount} />
            )}

            {activeTab === 'freeCards' && (
                <Paper elevation={0} sx={{ ...cardSx, p: 2.5, mb: 3 }}>
                    <Box
                        sx={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 2,
                            mb: 2,
                        }}
                    >
                        <Box>
                            <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                                Free Cards
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                            >
                                Students with a free card do not pay for that class. The card ends
                                automatically when the class becomes inactive.
                            </Typography>
                        </Box>
                        <Button
                            variant="contained"
                            startIcon={<FreeCardIcon />}
                            onClick={() =>
                                setFreeCardDialog({
                                    open: true,
                                    teacher: null,
                                    classItem: null,
                                    student: null,
                                    reason: '',
                                    saving: false,
                                })
                            }
                            sx={{
                                borderRadius: '12px',
                                textTransform: 'none',
                                fontWeight: 700,
                                background: 'var(--org-primary, #4F46E5)',
                            }}
                        >
                            Give Free Card
                        </Button>
                    </Box>

                    <Grid container spacing={2} sx={{ mb: 2 }}>
                        <Grid item xs={12} md={8}>
                            <TextField
                                fullWidth
                                size="small"
                                placeholder="Search by student, class, teacher or reason..."
                                value={freeCardSearch}
                                onChange={(e) => setFreeCardSearch(e.target.value)}
                                InputProps={{
                                    startAdornment: (
                                        <SearchIcon
                                            sx={{ mr: 1, fontSize: 20, color: darkMode ? '#94A3B8' : '#64748B' }}
                                        />
                                    ),
                                    sx: {
                                        borderRadius: '12px',
                                        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    },
                                }}
                            />
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <FormControl fullWidth size="small">
                                <InputLabel>Show</InputLabel>
                                <Select
                                    label="Show"
                                    value={freeCardStatusFilter}
                                    onChange={(e) => setFreeCardStatusFilter(e.target.value)}
                                    sx={{
                                        borderRadius: '12px',
                                        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                    }}
                                >
                                    <MenuItem value="active">Active cards</MenuItem>
                                    <MenuItem value="ended">Ended / removed</MenuItem>
                                    <MenuItem value="all">All</MenuItem>
                                </Select>
                            </FormControl>
                        </Grid>
                    </Grid>

                    <TableContainer sx={{ overflowX: 'auto' }}>
                        <Table size="medium">
                            <TableHead>
                                <TableRow>
                                    {['Student', 'Class', 'Teacher', 'Reason', 'Given', 'Status', 'Actions'].map(
                                        (label) => (
                                            <TableCell
                                                key={label}
                                                align={label === 'Actions' ? 'center' : 'left'}
                                                sx={{
                                                    fontWeight: 700,
                                                    fontSize: '0.82rem',
                                                    textTransform: 'uppercase',
                                                    whiteSpace: 'nowrap',
                                                    color: darkMode ? '#CBD5E1' : '#334155',
                                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                }}
                                            >
                                                {label}
                                            </TableCell>
                                        )
                                    )}
                                </TableRow>
                            </TableHead>
                            <TableBody>
                                {filteredFreeCards.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={7}
                                            align="center"
                                            sx={{ py: 5, color: darkMode ? '#94A3B8' : '#64748B' }}
                                        >
                                            No free cards found.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    filteredFreeCards.map((card) => (
                                        <TableRow key={card.id} hover>
                                            <TableCell sx={cellTextSx}>
                                                {card.student?.name || card.student_id}
                                                {` (${card.student_id})`}
                                            </TableCell>
                                            <TableCell sx={cellTextSx}>
                                                {card.class?.class_name || card.class?.subject || card.class_id}
                                            </TableCell>
                                            <TableCell sx={cellTextSx}>
                                                {card.class?.teacher_name || '-'}
                                            </TableCell>
                                            <TableCell sx={cellTextSx}>{card.reason || '-'}</TableCell>
                                            <TableCell sx={{ ...cellTextSx, whiteSpace: 'nowrap' }}>
                                                {formatDateTime(card.created_at)}
                                                {card.granted_by_name ? ` by ${card.granted_by_name}` : ''}
                                            </TableCell>
                                            <TableCell>
                                                <Chip
                                                    size="small"
                                                    label={
                                                        card.status === 'active'
                                                            ? 'Active'
                                                            : card.status === 'expired'
                                                                ? 'Ended (class inactive)'
                                                                : 'Removed'
                                                    }
                                                    color={
                                                        card.status === 'active'
                                                            ? 'success'
                                                            : card.status === 'expired'
                                                                ? 'warning'
                                                                : 'default'
                                                    }
                                                    sx={{ fontWeight: 600 }}
                                                />
                                            </TableCell>
                                            <TableCell align="center">
                                                {card.status === 'active' && (
                                                    <Tooltip title="Remove free card">
                                                        <IconButton
                                                            size="small"
                                                            color="error"
                                                            onClick={() => handleRevokeFreeCard(card)}
                                                        >
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </TableContainer>
                </Paper>
            )}

            {activeTab === 'payments' && (
                <>
            {/* Summary KPI Cards */}
            <Grid container spacing={2.5} sx={{ mb: 3 }}>
                {[
                    {
                        label: 'Total Collected',
                        value: formatCurrency(summary.totalCollected),
                        sub: `${summary.completedCount} completed payment${summary.completedCount === 1 ? '' : 's'}`,
                        icon: <RevenueIcon sx={{ color: '#FFFFFF', fontSize: 22 }} />,
                        bg: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                    },
                    {
                        label: 'Institute Revenue',
                        value: formatCurrency(summary.instituteRevenue || 0),
                        valueColor: '#10B981',
                        sub: (() => {
                            const b = summary.instituteShareBreakdown || {};
                            const parts = [];
                            if (b.ownerShare > 0) parts.push(`Owner 100%: ${formatCurrency(b.ownerShare)}`);
                            if (b.percentageShare > 0 || parts.length === 0) parts.push(`% Share: ${formatCurrency(b.percentageShare || 0)}`);
                            if (b.rentalShare > 0) parts.push(`Rental: ${formatCurrency(b.rentalShare)}`);
                            return parts.join(' • ');
                        })(),
                        icon: <BankIcon sx={{ color: '#FFFFFF', fontSize: 22 }} />,
                        bg: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                    },
                    {
                        label: 'This Month',
                        value: formatCurrency(summary.monthCollected),
                        sub: `Institute Share: ${formatCurrency(summary.instituteRevenueThisMonth || 0)}`,
                        icon: <MonthIcon sx={{ color: '#FFFFFF', fontSize: 22 }} />,
                        bg: 'linear-gradient(135deg, #0D9488 0%, #14B8A6 100%)',
                    },
                    {
                        label: 'Collected Today',
                        value: formatCurrency(summary.todayCollected),
                        sub: 'Recorded today',
                        icon: <TodayIcon sx={{ color: '#FFFFFF', fontSize: 22 }} />,
                        bg: 'linear-gradient(135deg, #2563EB 0%, #3B82F6 100%)',
                    },
                    {
                        label: 'By Payment Method',
                        value: `Card: ${formatCurrency(summary.methodBreakdown?.card || 0)}`,
                        sub: `Cash: ${formatCurrency(summary.methodBreakdown?.cash || 0)} • Bank: ${formatCurrency(summary.methodBreakdown?.bank_transfer || 0)}`,
                        icon: <ReceiptIcon sx={{ color: '#FFFFFF', fontSize: 22 }} />,
                        bg: 'linear-gradient(135deg, #D97706 0%, #F59E0B 100%)',
                    },
                ].map((stat) => (
                    <Grid item xs={12} sm={6} md={4} lg={2.4} key={stat.label}>
                        <Paper elevation={0} sx={{ ...cardSx, p: 2.5, height: '100%' }}>
                            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1.5 }}>
                                <Typography
                                    variant="caption"
                                    sx={{
                                        fontWeight: 700,
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.05em',
                                        color: darkMode ? '#94A3B8' : '#64748B',
                                    }}
                                >
                                    {stat.label}
                                </Typography>
                                <Box
                                    sx={{
                                        width: 38,
                                        height: 38,
                                        borderRadius: '10px',
                                        background: stat.bg,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        flexShrink: 0,
                                    }}
                                >
                                    {stat.icon}
                                </Box>
                            </Box>
                            <Typography
                                variant="h6"
                                sx={{
                                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                                    fontWeight: 800,
                                    color: stat.valueColor || (darkMode ? '#F8FAFC' : '#0F172A'),
                                    fontSize: { xs: '1.02rem', sm: '1.1rem' },
                                }}
                            >
                                {stat.value}
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{
                                    color: darkMode ? '#94A3B8' : '#64748B',
                                    display: 'block',
                                    mt: 0.5,
                                }}
                            >
                                {stat.sub}
                            </Typography>
                        </Paper>
                    </Grid>
                ))}
            </Grid>

            {/* Search & Filters */}
            <Paper elevation={0} sx={{ ...cardSx, p: 2.5, mb: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mb: 1.75 }}>
                    <SearchIcon
                        sx={{
                            color: darkMode
                                ? 'var(--org-primary-light, #818CF8)'
                                : 'var(--org-primary, #4F46E5)',
                            fontSize: 22,
                        }}
                    />
                    <Typography
                        variant="subtitle1"
                        sx={{
                            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                            color: darkMode ? '#F8FAFC' : '#0F172A',
                            fontWeight: 700,
                        }}
                    >
                        Search & Filter Payments
                    </Typography>
                </Box>
                <Grid container spacing={2} alignItems="center">
                    <Grid item xs={12} md={3}>
                        <TextField
                            fullWidth
                            size="small"
                            placeholder="Search by receipt #, student, class, teacher..."
                            value={searchQuery}
                            onChange={(e) => {
                                setSearchQuery(e.target.value);
                                setPage(0);
                            }}
                            InputProps={{
                                startAdornment: (
                                    <SearchIcon
                                        sx={{
                                            mr: 1,
                                            color: darkMode ? '#94A3B8' : '#64748B',
                                            fontSize: 20,
                                        }}
                                    />
                                ),
                                endAdornment: searchQuery ? (
                                    <IconButton
                                        size="small"
                                        onClick={() => {
                                            setSearchQuery('');
                                            setPage(0);
                                        }}
                                    >
                                        <ClearIcon fontSize="small" />
                                    </IconButton>
                                ) : null,
                                sx: {
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                },
                            }}
                        />
                    </Grid>
                    <Grid item xs={12} sm={6} md={2.5}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Teacher</InputLabel>
                            <Select
                                label="Teacher"
                                value={teacherFilter}
                                onChange={(e) => {
                                    const value = e.target.value;
                                    setTeacherFilter(value);
                                    if (
                                        value !== 'all' &&
                                        classFilter !== 'all' &&
                                        !classes.some(
                                            (c) =>
                                                String(c.class_id) === String(classFilter) &&
                                                String(c.teacher_name || '').trim() === value
                                        )
                                    ) {
                                        setClassFilter('all');
                                    }
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                }}
                            >
                                <MenuItem value="all">All Teachers</MenuItem>
                                {teacherOptions.map((name) => (
                                    <MenuItem key={name} value={name}>
                                        {name}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={12} sm={6} md={2.5}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Class</InputLabel>
                            <Select
                                label="Class"
                                value={classFilter}
                                onChange={(e) => {
                                    setClassFilter(e.target.value);
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                }}
                            >
                                <MenuItem value="all">All Classes</MenuItem>
                                {classFilterOptions.map((cls) => (
                                    <MenuItem key={cls.class_id} value={cls.class_id}>
                                        {cls.class_name || `${cls.subject} (${cls.al_year})`}
                                    </MenuItem>
                                ))}
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={6} sm={6} md={2}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Method</InputLabel>
                            <Select
                                label="Method"
                                value={methodFilter}
                                onChange={(e) => {
                                    setMethodFilter(e.target.value);
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                }}
                            >
                                <MenuItem value="all">All Methods</MenuItem>
                                <MenuItem value="cash">Cash</MenuItem>
                                <MenuItem value="bank_transfer">Bank Transfer</MenuItem>
                                <MenuItem value="card">Card</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                    <Grid item xs={6} sm={6} md={2}>
                        <FormControl fullWidth size="small">
                            <InputLabel>Status</InputLabel>
                            <Select
                                label="Status"
                                value={statusFilter}
                                onChange={(e) => {
                                    setStatusFilter(e.target.value);
                                    setPage(0);
                                }}
                                sx={{
                                    borderRadius: '12px',
                                    backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                }}
                            >
                                <MenuItem value="all">All Statuses</MenuItem>
                                <MenuItem value="completed">Completed</MenuItem>
                                <MenuItem value="refunded">Refunded</MenuItem>
                            </Select>
                        </FormControl>
                    </Grid>
                </Grid>
            </Paper>

            {/* Payments History Table */}
            <TableContainer
                component={Paper}
                elevation={0}
                sx={{
                    ...cardSx,
                    overflow: 'hidden',
                    overflowX: 'auto',
                }}
            >
                <Table stickyHeader size="medium">
                    <TableHead>
                        <TableRow>
                            {[
                                { key: 'receipt', label: 'Receipt No' },
                                { key: 'student', label: 'Student' },
                                { key: 'class', label: 'Class' },
                                { key: 'amount', label: 'Amount' },
                                { key: 'method', label: 'Method' },
                                { key: 'date', label: 'Date' },
                                { key: 'status', label: 'Status' },
                                { key: 'actions', label: 'Actions', align: 'center' },
                            ].map((col) => (
                                <TableCell
                                    key={col.key}
                                    align={col.align || 'left'}
                                    sx={{
                                        color: darkMode ? '#CBD5E1' : '#334155',
                                        fontWeight: 700,
                                        fontSize: '0.82rem',
                                        textTransform: 'uppercase',
                                        letterSpacing: '0.04em',
                                        backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                        borderBottom: `1px solid ${
                                            darkMode ? 'rgba(148, 163, 184, 0.2)' : '#E2E8F0'
                                        }`,
                                        py: 1.75,
                                        whiteSpace: 'nowrap',
                                    }}
                                >
                                    {col.label}
                                </TableCell>
                            ))}
                        </TableRow>
                    </TableHead>
                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={8} align="center" sx={{ py: 5 }}>
                                    <CircularProgress size={28} />
                                </TableCell>
                            </TableRow>
                        ) : paginatedPayments.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={8}
                                    align="center"
                                    sx={{ py: 5, color: darkMode ? '#94A3B8' : '#64748B' }}
                                >
                                    No payment records found. Click &ldquo;Record Payment&rdquo; to add the first payment.
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginatedPayments.map((payment) => {
                                const isRefunded =
                                    String(payment.status || '').toLowerCase() === 'refunded';
                                return (
                                    <TableRow
                                        key={payment.id || payment.transaction_id}
                                        sx={{
                                            '&:nth-of-type(even)': {
                                                backgroundColor: darkMode
                                                    ? 'rgba(15, 23, 42, 0.35)'
                                                    : '#F8FAFC',
                                            },
                                            '&:hover': {
                                                backgroundColor: darkMode
                                                    ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.1))'
                                                    : 'var(--org-primary-soft, #EEF2FF)',
                                            },
                                            transition: 'background-color 0.2s ease',
                                        }}
                                    >
                                        <TableCell sx={{ ...cellTextSx, whiteSpace: 'nowrap' }}>
                                            {payment.transaction_id || `#${payment.id}`}
                                        </TableCell>
                                        <TableCell sx={cellTextSx}>
                                            {payment.student?.name || payment.student_id || '-'}
                                            {payment.student?.id ? ` (${payment.student.id})` : ''}
                                        </TableCell>
                                        <TableCell sx={cellTextSx}>
                                            {payment.class?.class_name ||
                                                payment.class?.subject ||
                                                payment.class_id ||
                                                '-'}
                                            {hasActiveFreeCard(payment.student_id, payment.class_id) && (
                                                <Chip
                                                    size="small"
                                                    color="success"
                                                    icon={<FreeCardIcon />}
                                                    label="Free Card"
                                                    sx={{ ml: 1, fontWeight: 700 }}
                                                />
                                            )}
                                        </TableCell>
                                        <TableCell sx={{ ...cellTextSx, whiteSpace: 'nowrap' }}>
                                            <Typography variant="body2" sx={{ fontWeight: 700, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                                {formatCurrency(payment.amount)}
                                            </Typography>
                                            {!isRefunded && payment.institute_share_type && (
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        display: 'block',
                                                        color: '#10B981',
                                                        fontWeight: 600,
                                                        fontSize: '0.72rem',
                                                    }}
                                                >
                                                    {payment.institute_share_type === 'owner'
                                                        ? `Institute (100%): ${formatCurrency(payment.institute_share_amount)}`
                                                        : payment.institute_share_type === 'rental'
                                                            ? `Rental (${formatCurrency(payment.monthly_rental)}/mo)`
                                                            : `Institute (${payment.institute_share_percentage}%): ${formatCurrency(payment.institute_share_amount)}`}
                                                </Typography>
                                            )}
                                        </TableCell>
                                        <TableCell sx={{ py: 1.75, px: { xs: 1.25, sm: 2 } }}>
                                            <Chip
                                                label={getMethodLabel(payment.payment_method)}
                                                size="small"
                                                variant="outlined"
                                                sx={{
                                                    borderRadius: '8px',
                                                    fontWeight: 600,
                                                    fontSize: '0.75rem',
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell sx={{ ...cellTextSx, whiteSpace: 'nowrap' }}>
                                            {formatDateTime(payment.date || payment.created_at)}
                                        </TableCell>
                                        <TableCell sx={{ py: 1.75, px: { xs: 1.25, sm: 2 } }}>
                                            <Chip
                                                label={isRefunded ? 'Refunded' : 'Completed'}
                                                size="small"
                                                color={isRefunded ? 'error' : 'success'}
                                                sx={{
                                                    borderRadius: '8px',
                                                    fontWeight: 600,
                                                    fontSize: '0.75rem',
                                                }}
                                            />
                                        </TableCell>
                                        <TableCell align="center" sx={{ py: 1.75 }}>
                                            <Box
                                                sx={{
                                                    display: 'flex',
                                                    gap: 1,
                                                    justifyContent: 'center',
                                                }}
                                            >
                                                <Tooltip title="View / Print Receipt">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() =>
                                                            setReceiptDialog({
                                                                open: true,
                                                                payment,
                                                            })
                                                        }
                                                        sx={{
                                                            color: darkMode
                                                                ? 'var(--org-primary-light, #818CF8)'
                                                                : 'var(--org-primary, #4F46E5)',
                                                            backgroundColor: darkMode
                                                                ? 'var(--org-primary-soft, rgba(129, 140, 248, 0.14))'
                                                                : 'var(--org-primary-soft, #EEF2FF)',
                                                            borderRadius: '8px',
                                                        }}
                                                    >
                                                        <ReceiptIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                <Tooltip title="Download PDF Receipt">
                                                    <IconButton
                                                        size="small"
                                                        onClick={() =>
                                                            handleDownloadReceiptPDF(payment)
                                                        }
                                                        sx={{
                                                            color: '#059669',
                                                            backgroundColor: darkMode
                                                                ? 'rgba(16, 185, 129, 0.14)'
                                                                : '#ECFDF5',
                                                            borderRadius: '8px',
                                                        }}
                                                    >
                                                        <DownloadIcon fontSize="small" />
                                                    </IconButton>
                                                </Tooltip>
                                                {!isRefunded && (
                                                    <Tooltip title="Issue Refund">
                                                        <IconButton
                                                            size="small"
                                                            onClick={() =>
                                                                handleOpenRefundDialog(payment)
                                                            }
                                                            sx={{
                                                                color: '#D97706',
                                                                backgroundColor: darkMode
                                                                    ? 'rgba(217, 119, 6, 0.16)'
                                                                    : '#FEF3C7',
                                                                borderRadius: '8px',
                                                            }}
                                                        >
                                                            <RefundIcon fontSize="small" />
                                                        </IconButton>
                                                    </Tooltip>
                                                )}
                                            </Box>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
                <TablePagination
                    rowsPerPageOptions={[5, 10, 25, 50]}
                    component="div"
                    count={filteredPayments.length}
                    rowsPerPage={rowsPerPage}
                    page={page}
                    onPageChange={(e, newPage) => setPage(newPage)}
                    onRowsPerPageChange={(e) => {
                        setRowsPerPage(parseInt(e.target.value, 10));
                        setPage(0);
                    }}
                    sx={{
                        borderTop: `1px solid ${
                            darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'
                        }`,
                    }}
                />
            </TableContainer>
                </>
            )}

            {/* Record Student Payment Dialog */}
            <Dialog
                open={recordDialogOpen}
                onClose={handleCloseRecordDialog}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: 'var(--org-card-text, #0F172A)',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    },
                }}
            >
                <DialogTitle
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        borderBottom: `1px solid ${
                            darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'
                        }`,
                        pb: 2,
                    }}
                >
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <PaymentIcon
                            sx={{
                                color: 'var(--org-primary, #4F46E5)',
                                fontSize: 26,
                            }}
                        />
                        <Box>
                            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2 }}>
                                Record Student Payment
                            </Typography>
                            <Typography
                                variant="caption"
                                sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                            >
                                Record a student fee payment and generate an official receipt
                            </Typography>
                        </Box>
                    </Box>
                    <IconButton onClick={handleCloseRecordDialog} size="small">
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>

                <DialogContent sx={{ pt: 3, display: 'flex', flexDirection: 'column', gap: 2.25 }}>
                    {formData.student?.id &&
                        formData.classItem?.class_id &&
                        hasActiveFreeCard(formData.student.id, formData.classItem.class_id) && (
                            <Alert severity="info" icon={<FreeCardIcon fontSize="inherit" />}>
                                This student has a <strong>free card</strong> for this class, so no
                                payment is needed.
                            </Alert>
                        )}
                    <Autocomplete
                        options={students}
                        value={formData.student}
                        getOptionDisabled={(option) => isStudentBlocked(option)}
                        getOptionLabel={(option) =>
                            `${option.name} (${option.id}${option.email ? ` • ${option.email}` : ''})`
                        }
                        isOptionEqualToValue={(option, value) => option.id === value?.id}
                        onChange={(e, val) => {
                            setFormData((prev) => ({ ...prev, student: val }));
                            setFormErrors((prev) => ({ ...prev, student: '' }));
                        }}
                        renderOption={(props, option) => {
                            const blocked = isStudentBlocked(option);
                            return (
                                <li
                                    {...props}
                                    key={option.id}
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        opacity: blocked ? 0.55 : 1,
                                    }}
                                >
                                    <span>
                                        {option.name} ({option.id})
                                    </span>
                                    {blocked && (
                                        <Chip
                                            label="Blocked"
                                            size="small"
                                            color="error"
                                            sx={{ ml: 1, height: 20, fontSize: '0.7rem' }}
                                        />
                                    )}
                                </li>
                            );
                        }}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label="Student *"
                                placeholder="Search student by name or ID..."
                                error={Boolean(formErrors.student)}
                                helperText={formErrors.student}
                            />
                        )}
                    />

                    <Autocomplete
                        options={sortedClassOptions}
                        value={formData.classItem}
                        getOptionLabel={(option) =>
                            `${option.class_name || option.subject} (${option.subject} • A/L ${
                                option.al_year
                            }) — ${formatCurrency(option.class_fees)}`
                        }
                        isOptionEqualToValue={(option, value) =>
                            option.class_id === value?.class_id
                        }
                        onChange={(e, val) => {
                            setFormData((prev) => ({
                                ...prev,
                                classItem: val,
                                amount:
                                    val && val.class_fees
                                        ? String(val.class_fees)
                                        : prev.amount,
                            }));
                            setFormErrors((prev) => ({ ...prev, classItem: '' }));
                        }}
                        renderOption={(props, option) => {
                            const isEnrolled = studentEnrolledClassIds.includes(option.class_id);
                            return (
                                <li
                                    {...props}
                                    key={option.class_id}
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: 8,
                                    }}
                                >
                                    <span>
                                        {option.class_name || option.subject} ({option.subject}{' '}
                                        {option.al_year}) — {formatCurrency(option.class_fees)}
                                    </span>
                                    {isEnrolled && (
                                        <Chip
                                            label="Enrolled"
                                            size="small"
                                            color="success"
                                            sx={{ height: 20, fontSize: '0.7rem' }}
                                        />
                                    )}
                                </li>
                            );
                        }}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label="Class *"
                                placeholder="Select class..."
                                error={Boolean(formErrors.classItem)}
                                helperText={formErrors.classItem}
                            />
                        )}
                    />

                    {/* Payment Method Selector */}
                    <Box>
                        <Typography
                            variant="caption"
                            sx={{
                                fontWeight: 700,
                                color: darkMode ? '#CBD5E1' : '#475569',
                                mb: 1,
                                display: 'block',
                            }}
                        >
                            Payment Method *
                        </Typography>
                        <Grid container spacing={1.5}>
                            {PAYMENT_METHODS.map((m) => {
                                const IconComp = m.icon;
                                const selected = formData.payment_method === m.value;
                                return (
                                    <Grid item xs={4} key={m.value}>
                                        <Button
                                            fullWidth
                                            variant={selected ? 'contained' : 'outlined'}
                                            onClick={() =>
                                                setFormData((prev) => ({
                                                    ...prev,
                                                    payment_method: m.value,
                                                }))
                                            }
                                            startIcon={<IconComp fontSize="small" />}
                                            sx={{
                                                py: 1.2,
                                                borderRadius: '10px',
                                                fontWeight: 600,
                                                textTransform: 'none',
                                                ...(selected
                                                    ? {
                                                          background:
                                                              'var(--org-primary, #4F46E5)',
                                                          color: '#FFFFFF',
                                                      }
                                                    : {
                                                          borderColor: darkMode
                                                              ? 'rgba(148, 163, 184, 0.3)'
                                                              : '#CBD5E1',
                                                          color: darkMode ? '#E2E8F0' : '#334155',
                                                      }),
                                            }}
                                        >
                                            {m.label}
                                        </Button>
                                    </Grid>
                                );
                            })}
                        </Grid>
                    </Box>

                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                fullWidth
                                label="Amount *"
                                type="number"
                                inputProps={{ min: 0, step: '0.01' }}
                                value={formData.amount}
                                onChange={(e) => {
                                    setFormData((prev) => ({ ...prev, amount: e.target.value }));
                                    setFormErrors((prev) => ({ ...prev, amount: '' }));
                                }}
                                error={Boolean(formErrors.amount)}
                                helperText={formErrors.amount}
                                InputProps={{
                                    startAdornment: (
                                        <InputAdornment position="start">LKR</InputAdornment>
                                    ),
                                }}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                fullWidth
                                label="Payment Date"
                                type="date"
                                value={formData.payment_date}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        payment_date: e.target.value,
                                    }))
                                }
                                InputLabelProps={{ shrink: true }}
                            />
                        </Grid>
                    </Grid>

                    <Grid container spacing={2}>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                fullWidth
                                label="Billing Month"
                                type="month"
                                value={formData.billing_month}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        billing_month: e.target.value,
                                    }))
                                }
                                InputLabelProps={{ shrink: true }}
                            />
                        </Grid>
                        <Grid item xs={12} sm={6}>
                            <TextField
                                fullWidth
                                label="Reference / Slip No."
                                placeholder="Optional bank slip or card ref"
                                value={formData.reference_number}
                                onChange={(e) =>
                                    setFormData((prev) => ({
                                        ...prev,
                                        reference_number: e.target.value,
                                    }))
                                }
                            />
                        </Grid>
                    </Grid>

                    <TextField
                        fullWidth
                        label="Notes / Description"
                        placeholder="Optional payment notes (e.g., Monthly fee paid in full)"
                        multiline
                        rows={2}
                        value={formData.description}
                        onChange={(e) =>
                            setFormData((prev) => ({ ...prev, description: e.target.value }))
                        }
                    />

                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={openReceiptAfterSave}
                                onChange={(e) => setOpenReceiptAfterSave(e.target.checked)}
                            />
                        }
                        label="Open receipt preview immediately after recording"
                    />
                </DialogContent>

                <DialogActions
                    sx={{
                        px: 3,
                        py: 2,
                        borderTop: `1px solid ${
                            darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'
                        }`,
                        gap: 1,
                    }}
                >
                    <Button
                        color="inherit"
                        onClick={handleCloseRecordDialog}
                        disabled={submitting}
                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSubmitPayment}
                        disabled={submitting}
                        startIcon={
                            submitting ? (
                                <CircularProgress size={16} color="inherit" />
                            ) : (
                                <CheckCircleIcon fontSize="small" />
                            )
                        }
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'var(--org-primary, #4F46E5)',
                            '&:hover': { background: 'var(--org-primary-dark, #4338CA)' },
                        }}
                    >
                        {submitting ? 'Recording...' : 'Record Payment & Issue Receipt'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Official Receipt Preview Modal */}
            <Dialog
                open={receiptDialog.open}
                onClose={() => setReceiptDialog({ open: false, payment: null })}
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        overflow: 'hidden',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: 'var(--org-card-text, #0F172A)',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    },
                }}
            >
                {receiptDialog.payment && (() => {
                    const p = receiptDialog.payment;
                    const isRefunded = String(p.status || '').toLowerCase() === 'refunded';
                    return (
                        <>
                            <Box
                                sx={{
                                    height: 6,
                                    background:
                                        'linear-gradient(90deg, var(--org-primary, #4F46E5) 0%, var(--org-secondary, #0D9488) 100%)',
                                }}
                            />
                            <DialogTitle
                                sx={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'flex-start',
                                    pb: 1.5,
                                }}
                            >
                                <Box>
                                    <Typography variant="h6" sx={{ fontWeight: 800 }}>
                                        {orgName}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                                    >
                                        {orgTagline}
                                    </Typography>
                                </Box>
                                <Box sx={{ textAlign: 'right' }}>
                                    <Typography
                                        variant="subtitle1"
                                        sx={{
                                            fontWeight: 800,
                                            color: 'var(--org-primary, #4F46E5)',
                                        }}
                                    >
                                        PAYMENT RECEIPT
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{
                                            display: 'block',
                                            color: darkMode ? '#CBD5E1' : '#475569',
                                        }}
                                    >
                                        {p.transaction_id || `#${p.id}`}
                                    </Typography>
                                    <Typography
                                        variant="caption"
                                        sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                                    >
                                        {formatDateTime(p.date || p.created_at)}
                                    </Typography>
                                </Box>
                            </DialogTitle>

                            <DialogContent sx={{ pt: 1 }}>
                                <Divider sx={{ mb: 2 }} />
                                <Box sx={{ mb: 2 }}>
                                    <Chip
                                        label={isRefunded ? 'REFUNDED' : 'PAID IN FULL'}
                                        color={isRefunded ? 'error' : 'success'}
                                        size="small"
                                        sx={{ fontWeight: 700, borderRadius: '6px' }}
                                    />
                                </Box>

                                <Grid container spacing={2} sx={{ mb: 2.5 }}>
                                    <Grid item xs={12} sm={6}>
                                        <Box
                                            sx={{
                                                p: 2,
                                                borderRadius: '12px',
                                                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                border: `1px solid ${
                                                    darkMode
                                                        ? 'rgba(148, 163, 184, 0.16)'
                                                        : '#E2E8F0'
                                                }`,
                                            }}
                                        >
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    fontWeight: 700,
                                                    color: darkMode ? '#94A3B8' : '#64748B',
                                                }}
                                            >
                                                STUDENT
                                            </Typography>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 0.5 }}>
                                                {p.student?.name || p.student_name || '-'}
                                            </Typography>
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    display: 'block',
                                                    color: darkMode ? '#CBD5E1' : '#475569',
                                                }}
                                            >
                                                ID: {p.student?.id || p.student_id || '-'}
                                            </Typography>
                                            {p.student?.email && (
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        display: 'block',
                                                        color: darkMode ? '#94A3B8' : '#64748B',
                                                    }}
                                                >
                                                    {p.student.email}
                                                </Typography>
                                            )}
                                        </Box>
                                    </Grid>
                                    <Grid item xs={12} sm={6}>
                                        <Box
                                            sx={{
                                                p: 2,
                                                borderRadius: '12px',
                                                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
                                                border: `1px solid ${
                                                    darkMode
                                                        ? 'rgba(148, 163, 184, 0.16)'
                                                        : '#E2E8F0'
                                                }`,
                                            }}
                                        >
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    fontWeight: 700,
                                                    color: darkMode ? '#94A3B8' : '#64748B',
                                                }}
                                            >
                                                CLASS
                                            </Typography>
                                            <Typography variant="subtitle2" sx={{ fontWeight: 700, mt: 0.5 }}>
                                                {p.class?.class_name ||
                                                    p.class_name ||
                                                    p.class?.subject ||
                                                    '-'}
                                            </Typography>
                                            <Typography
                                                variant="caption"
                                                sx={{
                                                    display: 'block',
                                                    color: darkMode ? '#CBD5E1' : '#475569',
                                                }}
                                            >
                                                {p.class?.subject || '-'}
                                                {p.class?.al_year ? ` • A/L ${p.class.al_year}` : ''}
                                            </Typography>
                                            {p.class?.teacher_name && (
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        display: 'block',
                                                        color: darkMode ? '#94A3B8' : '#64748B',
                                                    }}
                                                >
                                                    Teacher: {p.class.teacher_name}
                                                </Typography>
                                            )}
                                        </Box>
                                    </Grid>
                                </Grid>

                                <Box
                                    sx={{
                                        p: 2,
                                        borderRadius: '12px',
                                        border: `1px solid ${
                                            darkMode ? 'rgba(148, 163, 184, 0.16)' : '#E2E8F0'
                                        }`,
                                        mb: 2,
                                    }}
                                >
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            mb: 1,
                                        }}
                                    >
                                        <Typography
                                            variant="body2"
                                            sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                                        >
                                            Payment Method
                                        </Typography>
                                        <Typography variant="body2" sx={{ fontWeight: 600 }}>
                                            {getMethodLabel(p.payment_method)}
                                        </Typography>
                                    </Box>
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            gap: 2,
                                            mb: 1.5,
                                        }}
                                    >
                                        <Typography
                                            variant="body2"
                                            sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}
                                        >
                                            Description
                                        </Typography>
                                        <Typography
                                            variant="body2"
                                            sx={{ textAlign: 'right', fontWeight: 500 }}
                                        >
                                            {p.description || 'Tuition Class Fee Payment'}
                                        </Typography>
                                    </Box>
                                    <Divider sx={{ my: 1.5 }} />
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'center',
                                        }}
                                    >
                                        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>
                                            Total Paid
                                        </Typography>
                                        <Typography
                                            variant="h6"
                                            sx={{
                                                fontWeight: 800,
                                                color: 'var(--org-primary, #4F46E5)',
                                            }}
                                        >
                                            {formatCurrency(p.amount)}
                                        </Typography>
                                    </Box>
                                </Box>
                            </DialogContent>

                            <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                                <Button
                                    color="inherit"
                                    onClick={() =>
                                        setReceiptDialog({ open: false, payment: null })
                                    }
                                    sx={{ borderRadius: '10px', textTransform: 'none' }}
                                >
                                    Close
                                </Button>
                                <Button
                                    variant="outlined"
                                    startIcon={<PrintIcon />}
                                    onClick={() => handlePrintReceipt(p)}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                                >
                                    Print
                                </Button>
                                <Button
                                    variant="outlined"
                                    startIcon={<EmailIcon />}
                                    onClick={() => handleOpenEmailDialog(p)}
                                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 600 }}
                                >
                                    Send Email
                                </Button>
                                <Button
                                    variant="contained"
                                    startIcon={<DownloadIcon />}
                                    onClick={() => handleDownloadReceiptPDF(p)}
                                    sx={{
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        background: 'var(--org-primary, #4F46E5)',
                                    }}
                                >
                                    Download PDF
                                </Button>
                            </DialogActions>
                        </>
                    );
                })()}
            </Dialog>

            {/* Give Free Card Dialog */}
            <Dialog
                open={freeCardDialog.open}
                onClose={() =>
                    !freeCardDialog.saving &&
                    setFreeCardDialog({ open: false, teacher: null, classItem: null, student: null, reason: '', saving: false })
                }
                maxWidth="sm"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: 'var(--org-card-text, #0F172A)',
                    },
                }}
            >
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <FreeCardIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                    Give Free Card
                </DialogTitle>
                <DialogContent sx={{ pt: 2, display: 'flex', flexDirection: 'column', gap: 2.25 }}>
                    <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#475569' }}>
                        Select the teacher, then the class, then the student. The free card stays
                        active until removed or the class becomes inactive.
                    </Typography>
                    <Autocomplete
                        options={freeCardTeacherOptions}
                        value={freeCardDialog.teacher}
                        onChange={(e, val) =>
                            setFreeCardDialog((prev) => ({
                                ...prev,
                                teacher: val,
                                classItem: null,
                                student: null,
                            }))
                        }
                        renderInput={(params) => (
                            <TextField {...params} label="1. Teacher" size="small" />
                        )}
                    />
                    <Autocomplete
                        options={freeCardClassOptions}
                        value={freeCardDialog.classItem}
                        disabled={!freeCardDialog.teacher}
                        getOptionLabel={(option) =>
                            `${option.class_name || option.subject}${
                                option.al_year ? ` (A/L ${option.al_year})` : ''
                            }`
                        }
                        isOptionEqualToValue={(option, value) => option.class_id === value?.class_id}
                        onChange={(e, val) =>
                            setFreeCardDialog((prev) => ({
                                ...prev,
                                classItem: val,
                                student: null,
                            }))
                        }
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label="2. Class (active classes only)"
                                placeholder={
                                    freeCardDialog.teacher
                                        ? 'Select a class'
                                        : 'Select a teacher first'
                                }
                                size="small"
                            />
                        )}
                    />
                    <Autocomplete
                        options={freeCardStudentOptions}
                        value={freeCardDialog.student}
                        disabled={!freeCardDialog.classItem}
                        loading={loadingFreeCardStudents}
                        getOptionLabel={(option) =>
                            `${option.name} (${option.id}${option.email ? ` \u2022 ${option.email}` : ''})`
                        }
                        isOptionEqualToValue={(option, value) => option.id === value?.id}
                        onChange={(e, val) =>
                            setFreeCardDialog((prev) => ({ ...prev, student: val }))
                        }
                        renderOption={(props, option) => {
                            const alreadyFree =
                                freeCardDialog.classItem?.class_id &&
                                hasActiveFreeCard(option.id, freeCardDialog.classItem.class_id);
                            return (
                                <li
                                    {...props}
                                    key={option.id}
                                    style={{
                                        display: 'flex',
                                        justifyContent: 'space-between',
                                        alignItems: 'center',
                                        gap: 8,
                                    }}
                                >
                                    <span>
                                        {option.name} ({option.id}
                                        {option.email ? ` \u2022 ${option.email}` : ''})
                                    </span>
                                    {alreadyFree && (
                                        <Chip
                                            size="small"
                                            color="success"
                                            label="Free Card"
                                            sx={{ fontWeight: 700, height: 22 }}
                                        />
                                    )}
                                </li>
                            );
                        }}
                        renderInput={(params) => (
                            <TextField
                                {...params}
                                label="3. Student"
                                placeholder={
                                    freeCardDialog.classItem
                                        ? 'Select a student'
                                        : 'Select a class first'
                                }
                                helperText={
                                    freeCardDialog.classItem &&
                                    !loadingFreeCardStudents &&
                                    freeCardClassStudents.length === 0
                                        ? 'No enrolled students found for this class — showing all active students.'
                                        : ''
                                }
                                size="small"
                            />
                        )}
                    />
                    {freeCardDialog.student?.id &&
                        freeCardDialog.classItem?.class_id &&
                        hasActiveFreeCard(freeCardDialog.student.id, freeCardDialog.classItem.class_id) && (
                            <Alert severity="warning">
                                This student already has a free card for this class.
                            </Alert>
                        )}
                    <TextField
                        label="Reason (optional)"
                        size="small"
                        multiline
                        minRows={2}
                        value={freeCardDialog.reason}
                        onChange={(e) => setFreeCardDialog((prev) => ({ ...prev, reason: e.target.value }))}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                    <Button
                        color="inherit"
                        disabled={freeCardDialog.saving}
                        onClick={() =>
                            setFreeCardDialog({ open: false, teacher: null, classItem: null, student: null, reason: '', saving: false })
                        }
                        sx={{ borderRadius: '10px', textTransform: 'none' }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleGrantFreeCard}
                        disabled={
                            freeCardDialog.saving ||
                            !freeCardDialog.teacher ||
                            !freeCardDialog.classItem ||
                            !freeCardDialog.student ||
                            hasActiveFreeCard(freeCardDialog.student?.id, freeCardDialog.classItem?.class_id)
                        }
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'var(--org-primary, #4F46E5)',
                        }}
                    >
                        {freeCardDialog.saving ? 'Saving...' : 'Give Free Card'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Email Receipt Dialog */}
            <Dialog
                open={emailDialog.open}
                onClose={() =>
                    !emailDialog.sending &&
                    setEmailDialog({ open: false, payment: null, email: '', sending: false })
                }
                maxWidth="xs"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: 'var(--org-card-text, #0F172A)',
                    },
                }}
            >
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <EmailIcon sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                    Email Receipt
                </DialogTitle>
                <DialogContent>
                    <Typography
                        variant="body2"
                        sx={{ mb: 2, color: darkMode ? '#CBD5E1' : '#475569' }}
                    >
                        Receipt <strong>{emailDialog.payment?.transaction_id}</strong> will be sent
                        with a PDF copy attached.
                    </Typography>
                    <TextField
                        autoFocus
                        fullWidth
                        type="email"
                        label="Recipient Email"
                        value={emailDialog.email}
                        onChange={(e) =>
                            setEmailDialog((prev) => ({ ...prev, email: e.target.value }))
                        }
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !emailDialog.sending) handleSendReceiptEmail();
                        }}
                        disabled={emailDialog.sending}
                        InputProps={{
                            startAdornment: (
                                <InputAdornment position="start">
                                    <EmailIcon fontSize="small" />
                                </InputAdornment>
                            ),
                        }}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                    <Button
                        color="inherit"
                        disabled={emailDialog.sending}
                        onClick={() =>
                            setEmailDialog({ open: false, payment: null, email: '', sending: false })
                        }
                        sx={{ borderRadius: '10px', textTransform: 'none' }}
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleSendReceiptEmail}
                        disabled={emailDialog.sending || !emailDialog.email.trim()}
                        startIcon={
                            emailDialog.sending ? (
                                <CircularProgress size={16} color="inherit" />
                            ) : (
                                <EmailIcon />
                            )
                        }
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'var(--org-primary, #4F46E5)',
                        }}
                    >
                        {emailDialog.sending ? 'Sending...' : 'Send'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Refund Dialog */}
            <Dialog
                open={refundDialog.open}
                onClose={() =>
                    !refundDialog.loading &&
                    setRefundDialog({
                        open: false,
                        payment: null,
                        refund_amount: '',
                        reason: '',
                        loading: false,
                    })
                }
                maxWidth="xs"
                fullWidth
                PaperProps={{
                    sx: {
                        borderRadius: '16px',
                        backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                        color: 'var(--org-card-text, #0F172A)',
                        border: '1px solid var(--org-card-border, #E2E8F0)',
                    },
                }}
            >
                <DialogTitle sx={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
                    <RefundIcon sx={{ color: '#D97706' }} />
                    Issue Payment Refund
                </DialogTitle>
                <DialogContent sx={{ display: 'flex', flexDirection: 'column', gap: 2, pt: 1.5 }}>
                    <Typography variant="body2" sx={{ color: darkMode ? '#CBD5E1' : '#475569' }}>
                        Receipt <strong>{refundDialog.payment?.transaction_id}</strong> — Original
                        amount: <strong>{formatCurrency(refundDialog.payment?.amount)}</strong>
                    </Typography>
                    <TextField
                        fullWidth
                        label="Refund Amount (LKR)"
                        type="number"
                        value={refundDialog.refund_amount}
                        onChange={(e) =>
                            setRefundDialog((prev) => ({
                                ...prev,
                                refund_amount: e.target.value,
                            }))
                        }
                    />
                    <TextField
                        fullWidth
                        label="Refund Reason"
                        multiline
                        rows={2}
                        placeholder="Reason for refund..."
                        value={refundDialog.reason}
                        onChange={(e) =>
                            setRefundDialog((prev) => ({ ...prev, reason: e.target.value }))
                        }
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2.5, gap: 1 }}>
                    <Button
                        color="inherit"
                        disabled={refundDialog.loading}
                        onClick={() =>
                            setRefundDialog({
                                open: false,
                                payment: null,
                                refund_amount: '',
                                reason: '',
                                loading: false,
                            })
                        }
                    >
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        color="warning"
                        disabled={refundDialog.loading}
                        onClick={handleConfirmRefund}
                    >
                        {refundDialog.loading ? 'Processing...' : 'Confirm Refund'}
                    </Button>
                </DialogActions>
            </Dialog>

            {/* Snackbar */}
            <Snackbar
                open={snackbar.open}
                autoHideDuration={5000}
                onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
                sx={{ top: { xs: '72px !important', md: '82px !important' } }}
            >
                <Alert
                    onClose={() => setSnackbar((prev) => ({ ...prev, open: false }))}
                    severity={snackbar.severity}
                    variant="filled"
                    sx={{ borderRadius: '12px', fontWeight: 500 }}
                >
                    {snackbar.message}
                </Alert>
            </Snackbar>
        </Box>
    );
};

export default Payments;
