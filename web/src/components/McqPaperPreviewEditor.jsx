import React, { useState, useEffect, useCallback } from 'react';
import {
    Box,
    Typography,
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Button,
    IconButton,
    Chip,
    Tabs,
    Tab,
    TextField,
    FormControl,
    InputLabel,
    Select,
    MenuItem,
    Grid,
    Paper,
    Stack,
    Divider,
    Alert,
    CircularProgress,
    LinearProgress,
    Skeleton,
    Switch,
    FormControlLabel,
    Tooltip,
} from '@mui/material';
import {
    Close as CloseIcon,
    AutoAwesome as AiIcon,
    Visibility as PreviewIcon,
    Edit as EditIcon,
    Add as AddIcon,
    Delete as DeleteIcon,
    Save as SaveIcon,
    Refresh as RefreshIcon,
    PictureAsPdf as PdfIcon,
    CheckCircle as CheckIcon,
    Psychology as BrainIcon,
    Key as KeyIcon,
    Quiz as QuizIcon,
    Download as DownloadIcon,
    Brush as DrawIcon,
    AutoFixHigh as RedrawIcon,
} from '@mui/icons-material';
import RichExamContent from './RichExamContent';
import DiagramDrawingModal from './DiagramDrawingModal';
import AnswerKeySheetEditor, {
    parseAnswerKeyClient,
    serializeAnswerKeyMap,
} from './AnswerKeySheetEditor';

const API_BASE_URL = 'http://localhost:5000';

const UniformCropImg = ({ src, alt, scale = 0.56, maxHeight, darkMode = false, style = {} }) => {
    const [displayWidth, setDisplayWidth] = useState(null);
    return (
        <img
            src={src}
            alt={alt}
            draggable={false}
            onContextMenu={(e) => e.preventDefault()}
            onLoad={(e) => {
                const nw = e.currentTarget.naturalWidth;
                if (nw > 0) setDisplayWidth(Math.round(nw * scale));
            }}
            style={{
                width: displayWidth ? `${displayWidth}px` : 'auto',
                maxWidth: '100%',
                maxHeight: maxHeight || 'none',
                height: 'auto',
                display: 'block',
                mixBlendMode: darkMode ? 'normal' : 'multiply',
                ...style,
            }}
        />
    );
};

const resolveFileUrl = (filePath) => {
    if (!filePath) return '';
    if (/^https?:\/\//i.test(filePath)) return filePath;
    return `${API_BASE_URL}${filePath.startsWith('/') ? '' : '/'}${filePath}`;
};

const parseBulkKeyClient = (raw) => parseAnswerKeyClient(raw);

const normalizeQuestionForEditor = (q, idx) => {
    const rawOptions = Array.isArray(q.options) ? q.options : [];
    const options = Array.from({ length: Math.max(5, rawOptions.length) }, (_, oi) => {
        const existing = rawOptions[oi];
        return {
            option_number: String(existing?.option_number || existing?.optionNumber || oi + 1),
            text: existing?.text || existing?.optionText || `Option (${oi + 1})`,
            option_svg: existing?.option_svg || null,
            option_image: existing?.option_image || null,
        };
    });
    return {
        question_number: Number(q.question_number || q.questionNumber) || idx + 1,
        question_text: q.question_text || q.questionText || '',
        option_headers: Array.isArray(q.option_headers) && q.option_headers.length >= 2 ? q.option_headers : null,
        question_image: q.question_image || null,
        stem_image: q.stem_image || null,
        diagram_image: q.diagram_image || null,
        diagram_svg: q.diagram_svg || null,
        digitized_mode: q.digitized_mode || (q.source === 'vision_typed_latex_svg' ? 'typed_latex_svg' : 'hybrid_ocr'),
        has_graph_options: Boolean(q.has_graph_options || options.some((o) => Boolean(o.option_image))),
        page: q.page || null,
        image_width: q.image_width || null,
        image_height: q.image_height || null,
        options_in_diagram: Boolean(q.options_in_diagram),
        options,
        unit: q.unit || q.unitName || 'General',
        correct_answer: String(q.correct_answer || q.correctAnswer || ''),
        ai_confidence: q.ai_confidence || null,
        has_diagram: Boolean(q.has_diagram || q.diagram_image || q.diagram_svg),
        language: q.language || 'sinhala',
    };
};

const McqPaperPreviewEditor = ({
    open,
    paper,
    darkMode = false,
    onClose,
    onSaved,
    onToast,
}) => {
    const [activeTab, setActiveTab] = useState(0); // 0 = Edit & Train AI, 1 = Student Preview, 2 = AI Model Stats
    const [studentPreviewMode, setStudentPreviewMode] = useState('split'); // 'split' | 'interactive'
    const [previewSelectedAnswers, setPreviewSelectedAnswers] = useState({});
    const [questions, setQuestions] = useState([]);
    const [language, setLanguage] = useState('sinhala');
    const [bulkAnswerKey, setBulkAnswerKey] = useState('');
    const [trainAiOnSave, setTrainAiOnSave] = useState(true);
    const [saving, setSaving] = useState(false);
    const [reExtracting, setReExtracting] = useState(false);
    const [loadingDetails, setLoadingDetails] = useState(false);
    const [hydratedPaperId, setHydratedPaperId] = useState(null);
    const [pdfLoaded, setPdfLoaded] = useState(false);
    const [aiMetrics, setAiMetrics] = useState(null);
    const [retraining, setRetraining] = useState(false);
    const [visionKeyInput, setVisionKeyInput] = useState('');
    const [savingKey, setSavingKey] = useState(false);
    const [exportingDataset, setExportingDataset] = useState(false);
    const [redrawingQIdx, setRedrawingQIdx] = useState(null);
    const [drawModalTarget, setDrawModalTarget] = useState(null); // { qIdx, questionNumber, referenceImageUrl }
    const [answerSheetDialogOpen, setAnswerSheetDialogOpen] = useState(false);
    const [sheetDraftKey, setSheetDraftKey] = useState('');
    const [savingDrawnDiagram, setSavingDrawnDiagram] = useState(false);
    const [customSample, setCustomSample] = useState({ subject: '', language: 'sinhala', unit: '', question_text: '', correct_answer: '1' });

    const getAuthHeaders = () => ({
        Authorization: `Bearer ${sessionStorage.getItem('token') || localStorage.getItem('token')}`,
    });

    const fetchAiStatus = useCallback(async () => {
        try {
            const res = await fetch(`${API_BASE_URL}/api/question-papers/ai-model/status`, {
                headers: getAuthHeaders(),
            });
            const data = await res.json().catch(() => ({}));
            if (res.ok && data.metrics) setAiMetrics(data.metrics);
        } catch {
            // non-blocking
        }
    }, []);

    useEffect(() => {
        if (!open || !paper) {
            setHydratedPaperId(null);
            setPdfLoaded(false);
            return;
        }
        let cancelled = false;

        const hydrate = async () => {
            setPdfLoaded(false);
            setBulkAnswerKey('');
            setPreviewSelectedAnswers({});
            setActiveTab(0);
            setCustomSample((prev) => ({ ...prev, subject: paper.class?.subject || paper.subject || 'Mathematics' }));
            fetchAiStatus();

            let rawList = Array.isArray(paper.extracted_questions) ? paper.extracted_questions : [];

            // If paper summary doesn't include extracted_questions yet (or looks empty when count > 0), fetch full details with loading UI
            if (rawList.length === 0 && paper.id) {
                try {
                    setLoadingDetails(true);
                    const res = await fetch(`${API_BASE_URL}/api/question-papers/teacher-admin/${paper.id}`, {
                        headers: getAuthHeaders(),
                    });
                    const detailData = await res.json().catch(() => ({}));
                    if (!cancelled && res.ok && Array.isArray(detailData.extracted_questions)) {
                        rawList = detailData.extracted_questions;
                    }
                } catch {
                    // keep empty list if fetch fails
                } finally {
                    if (!cancelled) setLoadingDetails(false);
                }
            }

            if (!cancelled) {
                setQuestions(rawList.map(normalizeQuestionForEditor));
                setLanguage(rawList[0]?.language || paper.language || 'sinhala');
                setHydratedPaperId(paper.id);
            }
        };

        hydrate();
        return () => {
            cancelled = true;
        };
    }, [open, paper?.id, fetchAiStatus]);

    if (!paper) return null;

    const isBusyLoading = Boolean((open && paper && hydratedPaperId !== paper.id) || loadingDetails || reExtracting);
    const fileUrl = resolveFileUrl(paper.file_path);
    const isPdf = /\.pdf$/i.test(paper.file_name || paper.file_path || '') || String(paper.file_type || '').includes('pdf');
    const answeredKeyCount = questions.filter((q) => ['1', '2', '3', '4', '5'].includes(String(q.correct_answer))).length;

    const handleQuestionField = (idx, field, value) => {
        setQuestions((prev) =>
            prev.map((q, i) => {
                if (i !== idx) return q;
                if (field === 'question_text' || field === 'diagram_svg') {
                    return { ...q, [field]: value, digitized_mode: 'typed_latex_svg', stem_image: null };
                }
                return { ...q, [field]: value };
            })
        );
    };

    const handleOptionText = (qIdx, optIdx, value) => {
        setQuestions((prev) =>
            prev.map((q, i) => {
                if (i !== qIdx) return q;
                const nextOpts = q.options.map((o, oi) => (oi === optIdx ? { ...o, text: value, option_image: null } : o));
                return { ...q, options: nextOpts, digitized_mode: 'typed_latex_svg' };
            })
        );
    };

    const handleConfigureVisionKey = async () => {
        if (!visionKeyInput.trim()) {
            onToast?.('Please paste your Google Studio Vision API key first', 'warning');
            return;
        }
        try {
            setSavingKey(true);
            const res = await fetch(`${API_BASE_URL}/api/question-papers/ai-model/configure-key`, {
                method: 'POST',
                headers: {
                    ...getAuthHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ api_key: visionKeyInput.trim() }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Key verification failed');
            if (data.metrics) setAiMetrics(data.metrics);
            setVisionKeyInput('');
            onToast?.(data.message || 'High-Accuracy Vision Engine activated!', 'success');
        } catch (err) {
            onToast?.(err.message || 'Could not verify API key', 'error');
        } finally {
            setSavingKey(false);
        }
    };

    const handleExportFineTuningDataset = async () => {
        try {
            setExportingDataset(true);
            const res = await fetch(`${API_BASE_URL}/api/question-papers/ai-model/export-dataset`, {
                headers: getAuthHeaders(),
            });
            if (!res.ok) throw new Error('Failed to export training dataset');
            const blob = await res.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `srilanka-al-mcq-training-dataset.jsonl`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.URL.revokeObjectURL(url);
            onToast?.('Exported Multimodal Fine-Tuning Dataset (.jsonl)!', 'success');
        } catch (err) {
            onToast?.(err.message || 'Export failed', 'error');
        } finally {
            setExportingDataset(false);
        }
    };

    const handleRedrawVectorDiagram = async (qIdx) => {
        const q = questions[qIdx];
        if (!q || !paper?.id) return;
        const refPath = q.diagram_image || q.question_image;
        if (!refPath) {
            onToast?.('No reference image available for this question — use Draw Diagram instead.', 'warning');
            return;
        }
        try {
            setRedrawingQIdx(qIdx);
            const res = await fetch(`${API_BASE_URL}/api/question-papers/teacher-admin/${paper.id}/redraw-diagram`, {
                method: 'POST',
                headers: {
                    ...getAuthHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    question_number: q.question_number,
                    image_path: refPath,
                    question_text: q.question_text,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.diagram_svg) throw new Error(data.message || 'Could not redraw vector diagram');

            setQuestions((prev) =>
                prev.map((item, idx) =>
                    idx === qIdx
                        ? {
                              ...item,
                              diagram_svg: data.diagram_svg,
                              diagram_image: null,
                              has_diagram: true,
                              digitized_mode: 'typed_latex_svg',
                          }
                        : item
                )
            );
            onToast?.(`Clean vector diagram drawn for Q${q.question_number}! Click Save Questions to keep it.`, 'success');
        } catch (err) {
            onToast?.(err.message || 'Vector redraw failed', 'error');
        } finally {
            setRedrawingQIdx(null);
        }
    };

    const handleSaveDrawnDiagram = async (dataUrl) => {
        if (!drawModalTarget || !paper?.id) return;
        const { qIdx, questionNumber } = drawModalTarget;
        try {
            setSavingDrawnDiagram(true);
            const res = await fetch(`${API_BASE_URL}/api/question-papers/teacher-admin/${paper.id}/upload-diagram`, {
                method: 'POST',
                headers: {
                    ...getAuthHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    question_number: questionNumber,
                    data_url: dataUrl,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.diagram_image) throw new Error(data.message || 'Could not save drawn diagram');

            setQuestions((prev) =>
                prev.map((item, idx) =>
                    idx === qIdx
                        ? {
                              ...item,
                              diagram_image: data.diagram_image,
                              diagram_svg: null,
                              has_diagram: true,
                              digitized_mode: 'typed_latex_svg',
                          }
                        : item
                )
            );
            setDrawModalTarget(null);
            onToast?.(`Custom drawn diagram applied to Q${questionNumber}! Click Save Questions to keep it.`, 'success');
        } catch (err) {
            onToast?.(err.message || 'Failed to save drawn diagram', 'error');
        } finally {
            setSavingDrawnDiagram(false);
        }
    };

    const handleAddQuestion = () => {
        const nextNum = questions.length + 1;
        setQuestions((prev) => [
            ...prev,
            {
                question_number: nextNum,
                question_text: '',
                options: Array.from({ length: 5 }, (_, i) => ({ option_number: String(i + 1), text: '' })),
                unit: paper.class?.subject || paper.subject || 'General',
                correct_answer: '',
                has_diagram: false,
                language,
            },
        ]);
    };

    const handleRemoveQuestion = (idx) => {
        setQuestions((prev) =>
            prev
                .filter((_, i) => i !== idx)
                .map((q, newIdx) => ({ ...q, question_number: newIdx + 1 }))
        );
    };

    const handleOpenAnswerSheetDialog = () => {
        const currentMap = {};
        questions.forEach((q) => {
            if (q.correct_answer) currentMap[q.question_number] = q.correct_answer;
        });
        const merged = bulkAnswerKey.trim() ? bulkAnswerKey : serializeAnswerKeyMap(currentMap);
        setSheetDraftKey(merged);
        setAnswerSheetDialogOpen(true);
    };

    const handleApplyAnswerSheetDraft = () => {
        const keyMap = parseBulkKeyClient(sheetDraftKey);
        const count = Object.keys(keyMap).length;
        setBulkAnswerKey(sheetDraftKey);
        if (count > 0) {
            setQuestions((prev) =>
                prev.map((q) => ({
                    ...q,
                    correct_answer: keyMap[q.question_number] !== undefined ? keyMap[q.question_number] : q.correct_answer,
                }))
            );
            onToast?.(`Applied ${count} answer(s) from Answer Sheet! Click "Save Questions" to persist.`, 'success');
        }
        setAnswerSheetDialogOpen(false);
    };

    const handleApplyBulkKey = () => {
        const keyMap = parseBulkKeyClient(bulkAnswerKey);
        const count = Object.keys(keyMap).length;
        if (count === 0) {
            onToast?.('Enter answer key like "1-3, 2-5, 3-1" or "3, 5, 1, 2, 4"', 'warning');
            return;
        }
        setQuestions((prev) =>
            prev.map((q) => ({
                ...q,
                correct_answer: keyMap[q.question_number] || q.correct_answer,
            }))
        );
        onToast?.(`Applied ${count} answer(s) to questions!`, 'success');
    };

    const handleReExtract = async () => {
        try {
            setReExtracting(true);
            const res = await fetch(`${API_BASE_URL}/api/question-papers/extract-questions/${paper.id}`, {
                method: 'POST',
                headers: {
                    ...getAuthHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    language,
                    answer_key: bulkAnswerKey,
                    question_count: Math.max(10, questions.length || 50),
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Question extraction failed');

            const nextList = Array.isArray(data.questions) ? data.questions : [];
            setQuestions(nextList.map(normalizeQuestionForEditor));
            if (data.aiModelMetrics) setAiMetrics(data.aiModelMetrics);
            onToast?.(data.message || `Extracted ${nextList.length} questions`, 'success');
            onSaved?.();
        } catch (err) {
            onToast?.(err.message || 'Could not extract questions', 'error');
        } finally {
            setReExtracting(false);
        }
    };

    const handleSaveAndTrain = async () => {
        try {
            setSaving(true);
            const res = await fetch(`${API_BASE_URL}/api/question-papers/teacher-admin/${paper.id}/questions`, {
                method: 'PUT',
                headers: {
                    ...getAuthHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    questions,
                    answer_key: bulkAnswerKey,
                    train_ai: trainAiOnSave,
                    language,
                }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Failed to save questions');

            if (data.aiModelMetrics) setAiMetrics(data.aiModelMetrics);
            onToast?.(data.message || 'Questions saved successfully!', 'success');
            onSaved?.();
            onClose?.();
        } catch (err) {
            onToast?.(err.message || 'Could not save questions', 'error');
        } finally {
            setSaving(false);
        }
    };

    const handleManualTrainSample = async () => {
        if (!customSample.question_text.trim() || !customSample.unit.trim()) {
            onToast?.('Please enter both Question Text and Unit/Topic to save the sample', 'warning');
            return;
        }
        try {
            setRetraining(true);
            const res = await fetch(`${API_BASE_URL}/api/question-papers/ai-model/train`, {
                method: 'POST',
                headers: {
                    ...getAuthHeaders(),
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ samples: [customSample] }),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || 'Training failed');
            if (data.metrics) setAiMetrics(data.metrics);
            setCustomSample((prev) => ({ ...prev, question_text: '' }));
            onToast?.(data.message || 'Recognition model updated!', 'success');
        } catch (err) {
            onToast?.(err.message || 'Training failed', 'error');
        } finally {
            setRetraining(false);
        }
    };

    const inputSx = {
        '& .MuiOutlinedInput-root': {
            borderRadius: '10px',
            backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
            color: darkMode ? '#F8FAFC' : '#0F172A',
        },
    };

    return (
        <Dialog
            open={open}
            onClose={onClose}
            maxWidth="xl"
            fullWidth
            PaperProps={{
                sx: {
                    borderRadius: '18px',
                    height: '92vh',
                    backgroundColor: 'var(--org-card-bg, #FFFFFF)',
                    border: '1px solid var(--org-card-border, #E2E8F0)',
                },
            }}
        >
            {/* Header */}
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, py: 1.75, px: 3 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minWidth: 0 }}>
                    <AiIcon sx={{ color: 'var(--org-primary, #4F46E5)', fontSize: 28 }} />
                    <Box sx={{ minWidth: 0 }}>
                        <Typography variant="h6" noWrap sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                            {paper.title}
                        </Typography>
                        <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                            {isBusyLoading ? (
                                <Chip
                                    size="small"
                                    icon={<CircularProgress size={11} sx={{ color: 'var(--org-primary, #4F46E5) !important' }} />}
                                    label={reExtracting ? 'Scanning & Extracting Questions...' : 'Loading Questions & PDF...'}
                                    sx={{
                                        height: 22,
                                        fontSize: '0.72rem',
                                        fontWeight: 700,
                                        backgroundColor: 'rgba(79,70,229,0.12)',
                                        color: 'var(--org-primary, #4F46E5)',
                                    }}
                                />
                            ) : (
                                <>
                                    <Chip size="small" label={`${questions.length} Questions`} sx={{ height: 20, fontSize: '0.7rem', fontWeight: 700 }} />
                                    <Chip
                                        size="small"
                                        icon={<CheckIcon sx={{ fontSize: '13px !important' }} />}
                                        label={`${answeredKeyCount}/${questions.length} Answers Set`}
                                        sx={{
                                            height: 20,
                                            fontSize: '0.7rem',
                                            fontWeight: 700,
                                            backgroundColor: answeredKeyCount === questions.length && questions.length > 0 ? 'rgba(16,185,129,0.14)' : 'rgba(245,158,11,0.16)',
                                            color: answeredKeyCount === questions.length && questions.length > 0 ? '#059669' : '#D97706',
                                        }}
                                    />
                                </>
                            )}
                            {aiMetrics && (
                                <Chip
                                    size="small"
                                    icon={<BrainIcon sx={{ fontSize: '13px !important' }} />}
                                    label={aiMetrics.engine}
                                    sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700, backgroundColor: 'rgba(79,70,229,0.12)', color: 'var(--org-primary, #4F46E5)' }}
                                />
                            )}
                        </Stack>
                    </Box>
                </Box>
                <IconButton onClick={onClose} size="small">
                    <CloseIcon />
                </IconButton>
            </DialogTitle>

            <Divider />

            {/* Studio Tabs */}
            <Box sx={{ px: 3, borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}` }}>
                <Tabs
                    value={activeTab}
                    onChange={(_, v) => setActiveTab(v)}
                    sx={{ '& .MuiTab-root': { textTransform: 'none', fontWeight: 700, minHeight: 48 } }}
                >
                    <Tab icon={<EditIcon fontSize="small" />} iconPosition="start" label="Review PDF & Edit" />
                    <Tab icon={<PreviewIcon fontSize="small" />} iconPosition="start" label="Student View Preview" />
                    <Tab icon={<BrainIcon fontSize="small" />} iconPosition="start" label={`Recognition Model (${aiMetrics?.teacherTrainingSamples || 0} Samples)`} />
                </Tabs>
            </Box>

            <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden', flex: 1 }}>
                {/* TAB 0: SPLIT-SCREEN PDF + EDIT EXTRACTED QUESTIONS & TRAIN AI */}
                {activeTab === 0 && (
                    <Grid container sx={{ flex: 1, height: '100%', overflow: 'hidden' }}>
                        {/* Left Pane: Original Uploaded PDF / Image */}
                        <Grid
                            item
                            xs={12}
                            md={5}
                            sx={{
                                height: { xs: 340, md: '100%' },
                                borderRight: { md: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}` },
                                display: 'flex',
                                flexDirection: 'column',
                                backgroundColor: darkMode ? '#0B1120' : '#F1F5F9',
                            }}
                        >
                            <Box sx={{ px: 2, py: 1.25, display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}` }}>
                                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                    <PdfIcon fontSize="small" color="error" />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                                        Original Question Paper ({paper.file_name || 'PDF'})
                                    </Typography>
                                </Box>
                            </Box>
                            <Box sx={{ flex: 1, position: 'relative', overflow: 'auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {!fileUrl ? (
                                    <Typography variant="body2" color="text.secondary">
                                        No PDF file attached
                                    </Typography>
                                ) : (
                                    <>
                                        {!pdfLoaded && (
                                            <Box
                                                sx={{
                                                    position: 'absolute',
                                                    inset: 0,
                                                    zIndex: 2,
                                                    display: 'flex',
                                                    flexDirection: 'column',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    gap: 1.5,
                                                    backgroundColor: darkMode ? '#0B1120' : '#F1F5F9',
                                                }}
                                            >
                                                <CircularProgress size={32} sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                                <Typography variant="body2" sx={{ fontWeight: 700, color: darkMode ? '#CBD5E1' : '#475569' }}>
                                                    Loading Original PDF...
                                                </Typography>
                                            </Box>
                                        )}
                                        {isPdf ? (
                                            <iframe
                                                src={fileUrl}
                                                title={paper.title}
                                                width="100%"
                                                height="100%"
                                                onLoad={() => setPdfLoaded(true)}
                                                style={{ border: 0, minHeight: 320 }}
                                            />
                                        ) : (
                                            <Box
                                                component="img"
                                                src={fileUrl}
                                                alt={paper.title}
                                                onLoad={() => setPdfLoaded(true)}
                                                sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                                            />
                                        )}
                                    </>
                                )}
                            </Box>
                        </Grid>

                        {/* Right Pane: AI-Extracted Questions Editor + Bulk Answer Key */}
                        <Grid item xs={12} md={7} sx={{ height: { xs: 'auto', md: '100%' }, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                            {/* Top AI Toolbar */}
                            <Box sx={{ p: 2, borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.14)' : '#E2E8F0'}`, backgroundColor: darkMode ? '#0F172A' : '#F8FAFC' }}>
                                <Grid container spacing={1.25} alignItems="center">
                                    <Grid item xs={12} sm={3}>
                                        <FormControl fullWidth size="small" sx={inputSx}>
                                            <InputLabel>Paper Language</InputLabel>
                                            <Select value={language} label="Paper Language" onChange={(e) => setLanguage(e.target.value)}>
                                                <MenuItem value="sinhala">Sinhala (සිංහල)</MenuItem>
                                                <MenuItem value="english">English</MenuItem>
                                                <MenuItem value="mixed">Bilingual (Sin+Eng)</MenuItem>
                                            </Select>
                                        </FormControl>
                                    </Grid>
                                    <Grid item xs={12} sm={5}>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            label="Quick Bulk Answer Key"
                                            placeholder="1-3, 2-5, 3-1 or 3,5,1,2,4..."
                                            value={bulkAnswerKey}
                                            onChange={(e) => setBulkAnswerKey(e.target.value)}
                                            sx={inputSx}
                                        />
                                    </Grid>
                                    <Grid item xs={12} sm={4}>
                                        <Stack direction="row" spacing={0.75}>
                                            <Button
                                                size="small"
                                                variant="contained"
                                                startIcon={<KeyIcon fontSize="small" />}
                                                onClick={handleOpenAnswerSheetDialog}
                                                sx={{
                                                    borderRadius: '8px',
                                                    textTransform: 'none',
                                                    fontWeight: 700,
                                                    whiteSpace: 'nowrap',
                                                    background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                                                }}
                                            >
                                                Answer Sheet
                                            </Button>
                                            <Button
                                                size="small"
                                                variant="outlined"
                                                onClick={handleApplyBulkKey}
                                                sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                                            >
                                                Apply
                                            </Button>
                                            <Tooltip title="Re-scan and extract questions from this PDF">
                                                <Button
                                                    size="small"
                                                    variant="outlined"
                                                    disabled={reExtracting}
                                                    startIcon={reExtracting ? <CircularProgress size={14} /> : <RefreshIcon fontSize="small" />}
                                                    onClick={handleReExtract}
                                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                                                >
                                                    Re-Scan Paper
                                                </Button>
                                            </Tooltip>
                                        </Stack>
                                    </Grid>
                                </Grid>
                            </Box>

                            {/* Editable Questions List */}
                            <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
                                {!isBusyLoading && aiMetrics && !aiMetrics.geminiEnabled && (
                                    <Alert
                                        severity="warning"
                                        sx={{ mb: 2, borderRadius: '12px', alignItems: 'center' }}
                                        action={
                                            <Button
                                                size="small"
                                                variant="contained"
                                                color="warning"
                                                onClick={() => setActiveTab(2)}
                                                sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap' }}
                                            >
                                                Activate Vision Engine
                                            </Button>
                                        }
                                    >
                                        <strong>Offline Mode Active:</strong> Scanned PDFs currently use offline OCR + image crops (so math symbols like <code>C V s⁻¹</code> may need manual editing). Add a free Vision API key in the <strong>Recognition Model</strong> tab, then click <strong>Re-Scan Paper</strong> for 99% pure typed Sinhala/English + LaTeX math + redrawn vector diagrams.
                                    </Alert>
                                )}
                                {isBusyLoading ? (
                                    <Stack spacing={2}>
                                        <Paper
                                            elevation={0}
                                            sx={{
                                                p: 2.5,
                                                borderRadius: '14px',
                                                backgroundColor: darkMode ? 'rgba(79,70,229,0.14)' : '#EEF2FF',
                                                border: '1px solid rgba(79,70,229,0.3)',
                                            }}
                                        >
                                            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}>
                                                <CircularProgress size={24} sx={{ color: 'var(--org-primary, #4F46E5)' }} />
                                                <Box>
                                                    <Typography variant="subtitle1" sx={{ fontWeight: 800, color: darkMode ? '#E0E7FF' : '#312E81' }}>
                                                        {reExtracting
                                                            ? 'Scanning & Extracting Questions...'
                                                            : 'Loading Extracted Questions & Diagrams...'}
                                                    </Typography>
                                                    <Typography variant="caption" sx={{ color: darkMode ? '#C7D2FE' : '#4338CA' }}>
                                                        {reExtracting
                                                            ? 'Extracting questions, cleaning watermarks, digitizing Sinhala/English text & classifying A/L units.'
                                                            : 'Preparing all Sinhala/English question cards, options & answer keys.'}
                                                    </Typography>
                                                </Box>
                                            </Stack>
                                            <LinearProgress sx={{ borderRadius: 4, height: 6 }} />
                                        </Paper>
                                        {[1, 2, 3].map((n) => (
                                            <Paper
                                                key={n}
                                                elevation={0}
                                                sx={{
                                                    p: 2,
                                                    borderRadius: '12px',
                                                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                                                    border: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`,
                                                }}
                                            >
                                                <Stack direction="row" justifyContent="space-between" sx={{ mb: 1.25 }}>
                                                    <Skeleton variant="rounded" width={90} height={24} />
                                                    <Skeleton variant="rounded" width={160} height={24} />
                                                </Stack>
                                                <Skeleton variant="rounded" height={86} sx={{ mb: 1.5, borderRadius: '10px' }} />
                                                <Grid container spacing={1}>
                                                    <Grid item xs={6}><Skeleton variant="rounded" height={36} /></Grid>
                                                    <Grid item xs={6}><Skeleton variant="rounded" height={36} /></Grid>
                                                </Grid>
                                            </Paper>
                                        ))}
                                    </Stack>
                                ) : questions.length === 0 ? (
                                    <Alert severity="info" sx={{ borderRadius: '12px' }}>
                                        No questions extracted yet. Click <strong>Re-Scan Paper</strong> or <strong>Add Question</strong> below.
                                    </Alert>
                                ) : (
                                    <Stack spacing={2}>
                                        {questions.map((q, qIdx) => (
                                            <Paper
                                                key={qIdx}
                                                elevation={0}
                                                sx={{
                                                    p: 2,
                                                    borderRadius: '12px',
                                                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                                                    border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                                                }}
                                            >
                                                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.25, gap: 1, flexWrap: 'wrap' }}>
                                                    <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                                                        <Chip
                                                            size="small"
                                                            label={`Q${q.question_number}`}
                                                            sx={{ fontWeight: 800, backgroundColor: 'var(--org-primary, #4F46E5)', color: '#FFFFFF', borderRadius: '6px' }}
                                                        />
                                                        {q.page && (
                                                            <Chip
                                                                size="small"
                                                                variant="outlined"
                                                                label={`Page ${q.page}`}
                                                                sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }}
                                                            />
                                                        )}
                                                        {q.has_diagram && (
                                                            <Chip
                                                                size="small"
                                                                label="Diagram / Graph"
                                                                sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700, backgroundColor: 'rgba(139,92,246,0.14)', color: '#7C3AED' }}
                                                            />
                                                        )}
                                                        {q.ai_confidence && (
                                                            <Chip
                                                                size="small"
                                                                label={`Match ${Math.round(q.ai_confidence * 100)}%`}
                                                                sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700, backgroundColor: 'rgba(16,185,129,0.12)', color: '#059669' }}
                                                            />
                                                        )}
                                                    </Stack>
                                                    <Stack direction="row" spacing={0.5} alignItems="center">
                                                        <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#94A3B8' : '#64748B', mr: 0.5 }}>
                                                            Correct:
                                                        </Typography>
                                                        {['1', '2', '3', '4', '5'].map((num) => {
                                                            const selected = String(q.correct_answer) === num;
                                                            return (
                                                                <Chip
                                                                    key={num}
                                                                    size="small"
                                                                    label={num}
                                                                    clickable
                                                                    onClick={() => handleQuestionField(qIdx, 'correct_answer', num)}
                                                                    sx={{
                                                                        width: 28,
                                                                        height: 24,
                                                                        fontWeight: 800,
                                                                        borderRadius: '6px',
                                                                        backgroundColor: selected ? '#059669' : darkMode ? '#1E293B' : '#F1F5F9',
                                                                        color: selected ? '#FFFFFF' : darkMode ? '#CBD5E1' : '#334155',
                                                                        '&:hover': { backgroundColor: selected ? '#047857' : '#CBD5E1' },
                                                                    }}
                                                                />
                                                            );
                                                        })}
                                                        <IconButton size="small" color="error" onClick={() => handleRemoveQuestion(qIdx)}>
                                                            <DeleteIcon fontSize="small" />
                                                        </IconButton>
                                                    </Stack>
                                                </Box>

                                                {q.question_image && (
                                                    <Box
                                                        sx={{
                                                            mb: 1.5,
                                                            p: 1,
                                                            borderRadius: '10px',
                                                            backgroundColor: '#FFFFFF',
                                                            border: '1px solid #CBD5E1',
                                                            textAlign: 'center',
                                                        }}
                                                    >
                                                        <Box
                                                            component="img"
                                                            src={resolveFileUrl(q.question_image)}
                                                            alt={`Question ${q.question_number}`}
                                                            sx={{
                                                                maxWidth: '100%',
                                                                maxHeight: 280,
                                                                objectFit: 'contain',
                                                                display: 'block',
                                                                mx: 'auto',
                                                            }}
                                                        />
                                                    </Box>
                                                )}

                                                <Grid container spacing={1.25} sx={{ mb: 1.25 }}>
                                                    <Grid item xs={12} sm={8}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            multiline
                                                            minRows={2}
                                                            label="Question Text (Sinhala / English — supports LaTeX $...$)"
                                                            value={q.question_text}
                                                            onChange={(e) => handleQuestionField(qIdx, 'question_text', e.target.value)}
                                                            sx={inputSx}
                                                        />
                                                    </Grid>
                                                    <Grid item xs={12} sm={4}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            label="A/L Unit / Topic"
                                                            value={q.unit}
                                                            onChange={(e) => handleQuestionField(qIdx, 'unit', e.target.value)}
                                                            sx={inputSx}
                                                        />
                                                    </Grid>
                                                </Grid>

                                                {(q.diagram_svg || q.has_diagram) && (
                                                    <Box sx={{ mb: 1.25 }}>
                                                        <TextField
                                                            fullWidth
                                                            size="small"
                                                            multiline
                                                            maxRows={4}
                                                            label="Reconstructed Vector Diagram (SVG — optional)"
                                                            placeholder="<svg viewBox='0 0 360 210' ...>...</svg>"
                                                            value={q.diagram_svg || ''}
                                                            onChange={(e) => handleQuestionField(qIdx, 'diagram_svg', e.target.value)}
                                                            sx={inputSx}
                                                        />
                                                    </Box>
                                                )}

                                                {(q.question_text?.includes('$') || q.diagram_image || q.diagram_svg || q.has_diagram) && (
                                                    <Box
                                                        sx={{
                                                            mb: 1.25,
                                                            p: 1.25,
                                                            borderRadius: '8px',
                                                            backgroundColor: darkMode ? '#1E293B' : '#F8FAFC',
                                                            border: `1px dashed ${darkMode ? '#475569' : '#CBD5E1'}`,
                                                        }}
                                                    >
                                                        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 0.75, mb: 0.75 }}>
                                                            <Typography variant="caption" sx={{ fontWeight: 700, color: 'text.secondary' }}>
                                                                Live Rendered Preview (LaTeX &amp; Diagram):
                                                            </Typography>
                                                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                                                                {(q.diagram_image || q.question_image) && (
                                                                    <Button
                                                                        size="small"
                                                                        variant="outlined"
                                                                        disabled={redrawingQIdx === qIdx}
                                                                        startIcon={redrawingQIdx === qIdx ? <CircularProgress size={12} /> : <RedrawIcon sx={{ fontSize: 15 }} />}
                                                                        onClick={() => handleRedrawVectorDiagram(qIdx)}
                                                                        sx={{ textTransform: 'none', fontSize: '0.72rem', fontWeight: 700, py: 0.25, px: 1, borderRadius: '7px' }}
                                                                    >
                                                                        {redrawingQIdx === qIdx ? 'Redrawing...' : 'Redraw Clean Vector'}
                                                                    </Button>
                                                                )}
                                                                <Button
                                                                    size="small"
                                                                    variant="outlined"
                                                                    color="secondary"
                                                                    startIcon={<DrawIcon sx={{ fontSize: 15 }} />}
                                                                    onClick={() =>
                                                                        setDrawModalTarget({
                                                                            qIdx,
                                                                            questionNumber: q.question_number,
                                                                            referenceImageUrl: resolveFileUrl(q.diagram_image || q.question_image || ''),
                                                                        })
                                                                    }
                                                                    sx={{ textTransform: 'none', fontSize: '0.72rem', fontWeight: 700, py: 0.25, px: 1, borderRadius: '7px' }}
                                                                >
                                                                    Draw Diagram
                                                                </Button>
                                                                {(q.diagram_image || q.diagram_svg) && (
                                                                    <Button
                                                                        size="small"
                                                                        color="error"
                                                                        onClick={() => {
                                                                            setQuestions((prev) =>
                                                                                prev.map((item, idx) =>
                                                                                    idx === qIdx ? { ...item, diagram_image: null, diagram_svg: null } : item
                                                                                )
                                                                            );
                                                                        }}
                                                                        sx={{ textTransform: 'none', fontSize: '0.7rem', py: 0, minHeight: 24 }}
                                                                    >
                                                                        Remove
                                                                    </Button>
                                                                )}
                                                            </Stack>
                                                        </Box>
                                                        <RichExamContent
                                                            text={q.question_text}
                                                            imageUrl={q.diagram_image ? resolveFileUrl(q.diagram_image) : ''}
                                                            svg={q.diagram_svg}
                                                            darkMode={darkMode}
                                                            variant="body2"
                                                        />
                                                    </Box>
                                                )}

                                                <Grid container spacing={1}>
                                                    {q.options.map((opt, oi) => (
                                                        <Grid item xs={12} sm={6} key={oi}>
                                                            <TextField
                                                                fullWidth
                                                                size="small"
                                                                label={`Option (${opt.option_number})`}
                                                                value={opt.text}
                                                                onChange={(e) => handleOptionText(qIdx, oi, e.target.value)}
                                                                sx={{
                                                                    ...inputSx,
                                                                    '& .MuiOutlinedInput-root': {
                                                                        ...inputSx['& .MuiOutlinedInput-root'],
                                                                        borderColor: String(q.correct_answer) === String(opt.option_number) ? '#10B981' : undefined,
                                                                    },
                                                                }}
                                                            />
                                                        </Grid>
                                                    ))}
                                                </Grid>
                                            </Paper>
                                        ))}
                                    </Stack>
                                )}

                                <Button
                                    fullWidth
                                    variant="outlined"
                                    startIcon={<AddIcon />}
                                    onClick={handleAddQuestion}
                                    sx={{ mt: 2, borderRadius: '10px', textTransform: 'none', fontWeight: 700, py: 1 }}
                                >
                                    Add New Question
                                </Button>
                            </Box>
                        </Grid>
                    </Grid>
                )}

                {/* TAB 1: STUDENT VIEW PREVIEW (EXACTLY HOW STUDENTS SEE PDF + ANSWER SHEET OR INTERACTIVE MCQS) */}
                {activeTab === 1 && (
                    <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
                        <Box sx={{ px: 3, py: 1.5, borderBottom: `1px solid ${darkMode ? 'rgba(148,163,184,0.16)' : '#E2E8F0'}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
                            <Typography variant="body2" sx={{ fontWeight: 700, color: darkMode ? '#CBD5E1' : '#334155' }}>
                                Live Student View Preview — Test both modes students can use to answer this paper:
                            </Typography>
                            <Stack direction="row" spacing={1}>
                                <Button
                                    size="small"
                                    variant={studentPreviewMode === 'split' ? 'contained' : 'outlined'}
                                    startIcon={<PdfIcon fontSize="small" />}
                                    onClick={() => setStudentPreviewMode('split')}
                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                >
                                    PDF + Digital Answer Sheet
                                </Button>
                                <Button
                                    size="small"
                                    variant={studentPreviewMode === 'interactive' ? 'contained' : 'outlined'}
                                    startIcon={<QuizIcon fontSize="small" />}
                                    onClick={() => setStudentPreviewMode('interactive')}
                                    sx={{ borderRadius: '8px', textTransform: 'none', fontWeight: 700 }}
                                >
                                    Digital Questions & Answers
                                </Button>
                            </Stack>
                        </Box>

                        {studentPreviewMode === 'split' ? (
                            <Grid container sx={{ flex: 1, overflowY: { xs: 'auto', md: 'hidden' }, overflowX: 'hidden' }}>
                                <Grid item xs={12} md={7} sx={{ height: { xs: '50vh', md: '100%' }, backgroundColor: '#0B1120' }}>
                                    {fileUrl && isPdf ? (
                                        <iframe src={`${fileUrl}#toolbar=0&navpanes=0`} title="Student PDF Preview" width="100%" height="100%" style={{ border: 0 }} />
                                    ) : fileUrl ? (
                                        <Box component="img" src={fileUrl} alt={paper.title} sx={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                    ) : (
                                        <Box sx={{ p: 4, color: '#94A3B8', textAlign: 'center' }}>No PDF available</Box>
                                    )}
                                </Grid>
                                <Grid item xs={12} md={5} sx={{ height: { xs: 'auto', md: '100%' }, overflowY: { xs: 'visible', md: 'auto' }, p: { xs: 2, md: 2.5 } }}>
                                    <Typography variant="subtitle1" sx={{ fontWeight: 800, mb: 1.5 }}>
                                        Digital Answer Sheet ({Object.keys(previewSelectedAnswers).length}/{questions.length} selected)
                                    </Typography>
                                    <Stack spacing={1}>
                                        {questions.map((q) => (
                                            <Box
                                                key={q.question_number}
                                                sx={{
                                                    p: 1.25,
                                                    borderRadius: '10px',
                                                    border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                                                    display: 'flex',
                                                    justifyContent: 'space-between',
                                                    alignItems: 'center',
                                                    gap: 1,
                                                }}
                                            >
                                                <Typography variant="body2" sx={{ fontWeight: 800, minWidth: 36 }}>
                                                    Q{q.question_number}
                                                </Typography>
                                                <Stack direction="row" spacing={0.75}>
                                                    {['1', '2', '3', '4', '5'].map((opt) => {
                                                        const chosen = previewSelectedAnswers[q.question_number] === opt;
                                                        return (
                                                            <Button
                                                                key={opt}
                                                                size="small"
                                                                variant={chosen ? 'contained' : 'outlined'}
                                                                onClick={() => setPreviewSelectedAnswers((p) => ({ ...p, [q.question_number]: opt }))}
                                                                sx={{ minWidth: 36, height: 32, borderRadius: '8px', fontWeight: 800 }}
                                                            >
                                                                {opt}
                                                            </Button>
                                                        );
                                                    })}
                                                </Stack>
                                            </Box>
                                        ))}
                                    </Stack>
                                </Grid>
                            </Grid>
                        ) : (
                            <Box sx={{ flex: 1, overflowY: 'auto', p: 3 }}>
                                <Stack spacing={2.5} sx={{ maxWidth: 820, mx: 'auto' }}>
                                    {questions.map((q) => {
                                        const isPureTypedMode =
                                            q.digitized_mode === 'typed_latex_svg' ||
                                            Boolean(q.diagram_image) ||
                                            Boolean(q.diagram_svg) ||
                                            q.options.some((o) => Boolean(o.option_svg));
                                        const hasTypedGraphOptions =
                                            isPureTypedMode && q.options.some((o) => Boolean(o.option_image));
                                        const hasOptionImages =
                                            !isPureTypedMode &&
                                            Array.isArray(q.options) &&
                                            q.options.filter((o) => Boolean(o.option_image)).length >= 4;
                                        const showFullQuestionCard =
                                            !isPureTypedMode &&
                                            Boolean(q.question_image) &&
                                            !hasOptionImages &&
                                            (q.has_diagram || q.options_in_diagram || q.options.every((o) => /^Option\s*\(\d\)$/i.test(String(o.text || '').trim())));

                                        return (
                                            <Paper
                                                key={q.question_number}
                                                elevation={0}
                                                sx={{
                                                    p: 2.5,
                                                    borderRadius: '14px',
                                                    border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}`,
                                                    backgroundColor: darkMode ? '#0F172A' : '#FFFFFF',
                                                }}
                                            >
                                                {!isPureTypedMode && q.stem_image && hasOptionImages ? (
                                                    <Box
                                                        sx={{
                                                            mb: 2,
                                                            p: 1.25,
                                                            borderRadius: '10px',
                                                            backgroundColor: '#FFFFFF',
                                                            border: '1px solid #E2E8F0',
                                                        }}
                                                    >
                                                        <UniformCropImg
                                                            src={resolveFileUrl(q.stem_image)}
                                                            alt={`Question ${q.question_number}`}
                                                            scale={0.54}
                                                            darkMode={false}
                                                        />
                                                    </Box>
                                                ) : showFullQuestionCard ? (
                                                    <Box
                                                        sx={{
                                                            mb: 2,
                                                            p: 1.25,
                                                            borderRadius: '10px',
                                                            backgroundColor: '#FFFFFF',
                                                            border: '1px solid #E2E8F0',
                                                        }}
                                                    >
                                                        <UniformCropImg
                                                            src={resolveFileUrl(q.question_image)}
                                                            alt={`Question ${q.question_number}`}
                                                            scale={0.54}
                                                            darkMode={false}
                                                        />
                                                    </Box>
                                                ) : (
                                                    <Box sx={{ mb: 2 }}>
                                                        <RichExamContent
                                                            text={`${q.question_number}. ${q.question_text}`}
                                                            imageUrl={q.diagram_image ? resolveFileUrl(q.diagram_image) : ''}
                                                            svg={q.diagram_svg}
                                                            darkMode={darkMode}
                                                            variant="subtitle1"
                                                            sx={{ fontWeight: 700 }}
                                                        />
                                                    </Box>
                                                )}

                                                {showFullQuestionCard ? (
                                                    <Box>
                                                        <Typography variant="caption" sx={{ display: 'block', mb: 1, fontWeight: 700, color: darkMode ? '#94A3B8' : '#64748B' }}>
                                                            Select your answer (1–5):
                                                        </Typography>
                                                        <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap>
                                                            {q.options.map((opt) => {
                                                                const chosen = previewSelectedAnswers[q.question_number] === opt.option_number;
                                                                return (
                                                                    <Button
                                                                        key={opt.option_number}
                                                                        variant={chosen ? 'contained' : 'outlined'}
                                                                        onClick={() => setPreviewSelectedAnswers((p) => ({ ...p, [q.question_number]: opt.option_number }))}
                                                                        sx={{
                                                                            minWidth: 64,
                                                                            height: 42,
                                                                            borderRadius: '10px',
                                                                            fontWeight: 800,
                                                                            fontSize: '0.95rem',
                                                                        }}
                                                                    >
                                                                        ({opt.option_number})
                                                                    </Button>
                                                                );
                                                            })}
                                                        </Stack>
                                                    </Box>
                                                ) : hasTypedGraphOptions ? (
                                                    <Grid container spacing={1.5}>
                                                        {q.options.map((opt) => {
                                                            const chosen = previewSelectedAnswers[q.question_number] === opt.option_number;
                                                            return (
                                                                <Grid item xs={12} sm={6} md={4} key={opt.option_number}>
                                                                    <Paper
                                                                        elevation={0}
                                                                        onClick={() => setPreviewSelectedAnswers((p) => ({ ...p, [q.question_number]: opt.option_number }))}
                                                                        sx={{
                                                                            p: 1.5,
                                                                            borderRadius: '12px',
                                                                            cursor: 'pointer',
                                                                            height: '100%',
                                                                            display: 'flex',
                                                                            flexDirection: 'column',
                                                                            alignItems: 'center',
                                                                            justifyContent: 'space-between',
                                                                            gap: 1,
                                                                            border: chosen ? '2px solid #0284C7' : `1px solid ${darkMode ? '#334155' : '#CBD5E1'}`,
                                                                            backgroundColor: chosen
                                                                                ? (darkMode ? 'rgba(2,132,199,0.2)' : '#E0F2FE')
                                                                                : (darkMode ? '#1E293B' : '#FFFFFF'),
                                                                        }}
                                                                    >
                                                                        <RichExamContent
                                                                            text={opt.option_image ? '' : opt.text}
                                                                            imageUrl={opt.option_image ? resolveFileUrl(opt.option_image) : ''}
                                                                            svg={opt.option_svg}
                                                                            darkMode={darkMode}
                                                                            compact
                                                                            sx={{ display: 'flex', justifyContent: 'center' }}
                                                                        />
                                                                        <Chip
                                                                            size="small"
                                                                            label={`(${opt.option_number})`}
                                                                            color={chosen ? 'primary' : 'default'}
                                                                            sx={{ fontWeight: 800 }}
                                                                        />
                                                                    </Paper>
                                                                </Grid>
                                                            );
                                                        })}
                                                    </Grid>
                                                ) : (
                                                    <Stack spacing={1}>
                                                        {q.options.map((opt) => {
                                                            const chosen = previewSelectedAnswers[q.question_number] === opt.option_number;
                                                            return (
                                                                <Button
                                                                    key={opt.option_number}
                                                                    fullWidth
                                                                    variant={chosen ? 'contained' : 'outlined'}
                                                                    onClick={() => setPreviewSelectedAnswers((p) => ({ ...p, [q.question_number]: opt.option_number }))}
                                                                    sx={{
                                                                        justifyContent: 'flex-start',
                                                                        textAlign: 'left',
                                                                        textTransform: 'none',
                                                                        borderRadius: '10px',
                                                                        py: 1,
                                                                        px: 1.75,
                                                                        gap: 1.5,
                                                                        alignItems: 'center',
                                                                        fontWeight: chosen ? 700 : 500,
                                                                    }}
                                                                >
                                                                    <Box component="span" sx={{ fontWeight: 800, minWidth: 28 }}>
                                                                        ({opt.option_number})
                                                                    </Box>
                                                                    {!isPureTypedMode && opt.option_image ? (
                                                                        <Box
                                                                            sx={{
                                                                                px: chosen && darkMode ? 1 : 0.25,
                                                                                py: 0.25,
                                                                                borderRadius: '6px',
                                                                                backgroundColor: darkMode || chosen ? '#FFFFFF' : 'transparent',
                                                                                display: 'inline-flex',
                                                                                alignItems: 'center',
                                                                            }}
                                                                        >
                                                                            <UniformCropImg
                                                                                src={resolveFileUrl(opt.option_image)}
                                                                                alt={`Option ${opt.option_number}`}
                                                                                scale={0.54}
                                                                                maxHeight={56}
                                                                                darkMode={false}
                                                                            />
                                                                        </Box>
                                                                    ) : (
                                                                        <RichExamContent
                                                                            text={opt.option_svg || opt.option_image ? '' : opt.text}
                                                                            imageUrl={opt.option_image ? resolveFileUrl(opt.option_image) : ''}
                                                                            svg={opt.option_svg}
                                                                            darkMode={darkMode}
                                                                            variant="body1"
                                                                            compact
                                                                        />
                                                                    )}
                                                                </Button>
                                                            );
                                                        })}
                                                    </Stack>
                                                )}
                                            </Paper>
                                        );
                                    })}
                                </Stack>
                            </Box>
                        )}
                    </Box>
                )}

                {/* TAB 2: TRAINABLE AI MODEL STATUS & CUSTOM TRAINING */}
                {activeTab === 2 && (
                    <Box sx={{ flex: 1, overflowY: 'auto', p: 3 }}>
                        <Grid container spacing={2.5}>
                            <Grid item xs={12} md={6}>
                                <Paper elevation={0} sx={{ p: 3, borderRadius: '16px', border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}` }}>
                                    <Typography variant="h6" sx={{ fontWeight: 800, mb: 1.5 }}>
                                        Sri Lankan A/L Paper Recognition Engine
                                    </Typography>
                                    <Alert severity={aiMetrics?.geminiEnabled ? 'success' : 'info'} sx={{ mb: 2, borderRadius: '10px' }}>
                                        Active Mode: <strong>{aiMetrics?.engine || 'Built-in Sri Lankan A/L Extractor'}</strong>.
                                        {aiMetrics?.geminiEnabled
                                            ? ' Pure typed Sinhala/English + LaTeX math + reconstructed vector SVG diagrams are ACTIVE!'
                                            : ' Paste a free Vision API key below to activate 99% pure typed Sinhala/English + LaTeX math + redrawn vector SVG diagrams.'}
                                    </Alert>
                                    <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
                                        {[
                                            { label: 'Verified Samples', value: aiMetrics?.teacherTrainingSamples ?? 0 },
                                            { label: 'Learned Syntax Rules', value: aiMetrics?.learnedSyntaxRules ?? 0 },
                                            { label: 'Sinhala Samples', value: aiMetrics?.sinhalaSamples ?? 0 },
                                            { label: 'English Samples', value: aiMetrics?.englishSamples ?? 0 },
                                            { label: 'Vector Diagram Samples', value: aiMetrics?.diagramSamplesCount ?? 0 },
                                            { label: 'A/L Units Learned', value: aiMetrics?.totalUnitsLearned ?? 0 },
                                        ].map((item) => (
                                            <Grid item xs={6} key={item.label}>
                                                <Box sx={{ p: 1.5, borderRadius: '10px', backgroundColor: darkMode ? '#0F172A' : '#F8FAFC' }}>
                                                    <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700 }}>
                                                        {item.label}
                                                    </Typography>
                                                    <Typography variant="h5" sx={{ fontWeight: 800 }}>
                                                        {item.value}
                                                    </Typography>
                                                </Box>
                                            </Grid>
                                        ))}
                                    </Grid>

                                    <Divider sx={{ my: 2 }} />
                                    <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.75 }}>
                                        High-Accuracy Vision Engine Key (Typed LaTeX + Redrawn SVG Diagrams)
                                    </Typography>
                                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1.25 }}>
                                        Get a free key from Google Studio (`aistudio.google.com/apikey`), paste below, and click Activate — then click <strong>Re-Scan Paper</strong> to convert scanned PDFs into 100% typed Sinhala/English, exact LaTeX math &amp; clean vector diagrams.
                                    </Typography>
                                    <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            type="password"
                                            label={aiMetrics?.geminiEnabled ? 'Update Vision API Key' : 'Paste Vision API Key'}
                                            placeholder="AIza..."
                                            value={visionKeyInput}
                                            onChange={(e) => setVisionKeyInput(e.target.value)}
                                            sx={inputSx}
                                        />
                                        <Button
                                            variant="contained"
                                            disabled={savingKey}
                                            onClick={handleConfigureVisionKey}
                                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700, whiteSpace: 'nowrap', px: 2 }}
                                        >
                                            {savingKey ? 'Verifying...' : 'Verify & Activate'}
                                        </Button>
                                    </Stack>

                                    <Button
                                        fullWidth
                                        variant="outlined"
                                        disabled={exportingDataset}
                                        startIcon={exportingDataset ? <CircularProgress size={16} /> : <DownloadIcon />}
                                        onClick={handleExportFineTuningDataset}
                                        sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                    >
                                        {exportingDataset ? 'Exporting Dataset...' : 'Export Multimodal Fine-Tuning Dataset (.jsonl)'}
                                    </Button>
                                </Paper>
                            </Grid>

                            <Grid item xs={12} md={6}>
                                <Paper elevation={0} sx={{ p: 3, borderRadius: '16px', border: `1px solid ${darkMode ? 'rgba(148,163,184,0.18)' : '#E2E8F0'}` }}>
                                    <Typography variant="h6" sx={{ fontWeight: 800, mb: 0.5 }}>
                                        Add New Sinhala / English Syllabus Sample
                                    </Typography>
                                    <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
                                        Every time you click &quot;Save Questions&quot; after reviewing a paper, the recognition model improves automatically. You can also add individual A/L examples here:
                                    </Typography>
                                    <Stack spacing={1.5}>
                                        <Grid container spacing={1.5}>
                                            <Grid item xs={6}>
                                                <TextField
                                                    fullWidth
                                                    size="small"
                                                    label="Subject"
                                                    value={customSample.subject}
                                                    onChange={(e) => setCustomSample((p) => ({ ...p, subject: e.target.value }))}
                                                    sx={inputSx}
                                                />
                                            </Grid>
                                            <Grid item xs={6}>
                                                <FormControl fullWidth size="small" sx={inputSx}>
                                                    <InputLabel>Language</InputLabel>
                                                    <Select
                                                        value={customSample.language}
                                                        label="Language"
                                                        onChange={(e) => setCustomSample((p) => ({ ...p, language: e.target.value }))}
                                                    >
                                                        <MenuItem value="sinhala">Sinhala (සිංහල)</MenuItem>
                                                        <MenuItem value="english">English</MenuItem>
                                                    </Select>
                                                </FormControl>
                                            </Grid>
                                        </Grid>
                                        <TextField
                                            fullWidth
                                            size="small"
                                            label="A/L Unit / Topic *"
                                            placeholder="e.g., Mechanics (යාන්ත්‍ර විද්‍යාව) or Organic Chemistry"
                                            value={customSample.unit}
                                            onChange={(e) => setCustomSample((p) => ({ ...p, unit: e.target.value }))}
                                            sx={inputSx}
                                        />
                                        <TextField
                                            fullWidth
                                            size="small"
                                            multiline
                                            rows={3}
                                            label="Sample Question Text (Sinhala or English) *"
                                            placeholder="Paste a Sinhala or English A/L MCQ..."
                                            value={customSample.question_text}
                                            onChange={(e) => setCustomSample((p) => ({ ...p, question_text: e.target.value }))}
                                            sx={inputSx}
                                        />
                                        <Button
                                            variant="contained"
                                            disabled={retraining}
                                            startIcon={retraining ? <CircularProgress size={16} color="inherit" /> : <BrainIcon />}
                                            onClick={handleManualTrainSample}
                                            sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                                        >
                                            {retraining ? 'Updating Model...' : 'Add Sample & Update Model'}
                                        </Button>
                                    </Stack>
                                </Paper>
                            </Grid>
                        </Grid>
                    </Box>
                )}
            </DialogContent>

            <Divider />
            <DialogActions sx={{ px: 3, py: 1.75, justifyContent: 'space-between', flexWrap: 'wrap', gap: 1 }}>
                <FormControlLabel
                    control={<Switch checked={trainAiOnSave} onChange={(e) => setTrainAiOnSave(e.target.checked)} />}
                    label={
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            Improve auto-classification with my verified edits on save
                        </Typography>
                    }
                />
                <Stack direction="row" spacing={1.25}>
                    <Button onClick={onClose} sx={{ textTransform: 'none', fontWeight: 600 }}>
                        Close
                    </Button>
                    <Button
                        variant="contained"
                        disabled={saving}
                        startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                        onClick={handleSaveAndTrain}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            px: 2.5,
                            whiteSpace: 'nowrap',
                            background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                        }}
                    >
                        {saving ? 'Saving...' : 'Save Questions'}
                    </Button>
                </Stack>
            </DialogActions>

            {/* Built-in Interactive Physics/Maths Diagram Drawing Pad */}
            <DiagramDrawingModal
                open={Boolean(drawModalTarget)}
                questionNumber={drawModalTarget?.questionNumber}
                referenceImageUrl={drawModalTarget?.referenceImageUrl || ''}
                saving={savingDrawnDiagram}
                onClose={() => setDrawModalTarget(null)}
                onSaveDataUrl={handleSaveDrawnDiagram}
            />

            {/* Digital Answer Key Sheet & Official PDF/Image Marking Scheme Analyzer */}
            <Dialog
                open={answerSheetDialogOpen}
                onClose={() => setAnswerSheetDialogOpen(false)}
                maxWidth="md"
                fullWidth
                PaperProps={{ sx: { borderRadius: '16px' } }}
            >
                <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800 }}>
                    Digital Answer Sheet &amp; Marking Scheme Upload
                    <IconButton size="small" onClick={() => setAnswerSheetDialogOpen(false)}>
                        <CloseIcon fontSize="small" />
                    </IconButton>
                </DialogTitle>
                <Divider />
                <DialogContent sx={{ pt: 2 }}>
                    <AnswerKeySheetEditor
                        value={sheetDraftKey}
                        onChange={setSheetDraftKey}
                        questionCount={Math.max(questions.length || 50, 5)}
                        darkMode={darkMode}
                    />
                </DialogContent>
                <DialogActions sx={{ px: 3, pb: 2 }}>
                    <Button onClick={() => setAnswerSheetDialogOpen(false)} sx={{ textTransform: 'none', fontWeight: 600 }}>
                        Cancel
                    </Button>
                    <Button
                        variant="contained"
                        onClick={handleApplyAnswerSheetDraft}
                        sx={{
                            borderRadius: '10px',
                            textTransform: 'none',
                            fontWeight: 700,
                            background: 'linear-gradient(135deg, #059669 0%, #10B981 100%)',
                        }}
                    >
                        Apply Answer Key to Paper
                    </Button>
                </DialogActions>
            </Dialog>
        </Dialog>
    );
};

export default McqPaperPreviewEditor;
