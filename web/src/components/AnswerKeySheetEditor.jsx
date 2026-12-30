import React, { useState, useMemo } from 'react';
import {
    Box,
    Typography,
    Button,
    Tabs,
    Tab,
    TextField,
    Chip,
    Stack,
    Alert,
    CircularProgress,
    Paper,
    Tooltip,
    Switch,
    FormControlLabel,
} from '@mui/material';
import {
    GridOn as GridIcon,
    UploadFile as UploadSheetIcon,
    EditNote as PasteIcon,
    CheckCircle as CheckIcon,
    DeleteOutline as ClearIcon,
    AutoAwesome as AiIcon,
} from '@mui/icons-material';

const API_BASE_URL = 'http://localhost:5000';

const OPTION_MAP = {
    '1': '1', '2': '2', '3': '3', '4': '4', '5': '5',
    '01': '1', '02': '2', '03': '3', '04': '4', '05': '5',
    a: '1', b: '2', c: '3', d: '4', e: '5',
    'අ': '1', 'ආ': '2', 'ඇ': '3', 'ඈ': '4', 'ඉ': '5',
};

const normalizeOpt = (raw) => {
    const s = String(raw || '').trim().replace(/^0+([1-5])$/, '$1');
    return OPTION_MAP[s] || OPTION_MAP[s.toLowerCase()] || '';
};

export const normalizeAnswerValueClient = (raw) => {
    const cleaned = String(raw || '').trim().replace(/[()[\].]/g, '').trim();
    if (!cleaned) return '';
    const upper = cleaned.toUpperCase();
    if (
        upper === 'ALL' ||
        upper === 'ANY' ||
        upper === 'FREE' ||
        cleaned.includes('සියල්ල')
    ) {
        return 'ALL';
    }
    if (/[\/,&+]|\bor\b/i.test(cleaned)) {
        const parts = cleaned
            .split(/[\/,&+]|\bor\b/i)
            .map((p) => normalizeOpt(p))
            .filter(Boolean);
        const uniq = Array.from(new Set(parts)).sort();
        if (uniq.length === 5) return 'ALL';
        if (uniq.length >= 2) return uniq.join('/');
        if (uniq.length === 1) return uniq[0];
    }
    return normalizeOpt(cleaned);
};

export const parseAnswerKeyClient = (rawKey) => {
    const map = {};
    if (!rawKey || !String(rawKey).trim()) return map;
    const text = String(rawKey).trim();

    const pairRegex =
        /(?:^|[\s,;|])(?:q\s*)?0?(\d{1,3})\s*(?:[-:=.)\]\s]+)\s*\(?(ALL|ANY|FREE|සියල්ල|0?[1-5](?:\s*\/\s*0?[1-5])+|0?[1-5]|[A-Ea-eඅආඇඈඉ])\)?(?=$|[\s,;|])/gi;
    let match;
    let explicit = 0;
    while ((match = pairRegex.exec(text)) !== null) {
        const qNum = parseInt(match[1], 10);
        const val = normalizeAnswerValueClient(match[2]);
        if (qNum >= 1 && qNum <= 200 && val) {
            map[qNum] = val;
            explicit += 1;
        }
    }
    if (explicit > 0) return map;

    const tokens = text
        .split(/[\s,;|]+/)
        .map((t) => t.replace(/[().]/g, '').trim())
        .filter(Boolean);
    if (tokens.length > 0 && tokens.every((t) => Boolean(normalizeAnswerValueClient(t)))) {
        tokens.forEach((tok, idx) => {
            map[idx + 1] = normalizeAnswerValueClient(tok);
        });
    }
    return map;
};

export const serializeAnswerKeyMap = (map) =>
    Object.keys(map)
        .map((k) => parseInt(k, 10))
        .filter((n) => Number.isFinite(n) && n >= 1 && map[n])
        .sort((a, b) => a - b)
        .map((n) => `${n}-${map[n]}`)
        .join(', ');

/**
 * Sri Lankan G.C.E. A/L Digital Answer Key Sheet + AI Answer Sheet PDF/Image Uploader
 * Supports:
 *  - Mode 0: Digital Answer Sheet Grid (01..50 in official 10-row A/L column blocks, 1-5 + ALL + multi-answer)
 *  - Mode 1: Upload Answer Sheet PDF or Image -> AI analyzes & auto-fills the grid
 *  - Mode 2: Paste Text ("1-1, 2-2, ..., 31-ALL, ..., 50-4")
 */
const AnswerKeySheetEditor = ({
    value = '',
    onChange,
    questionCount = 50,
    darkMode = false,
    compact = false,
    onExtracted,
}) => {
    const [tab, setTab] = useState(0); // 0 = Digital Grid, 1 = Upload Sheet, 2 = Paste Text
    const [multiMode, setMultiMode] = useState(false);
    const [analyzing, setAnalyzing] = useState(false);
    const [uploadStatus, setUploadStatus] = useState(null); // { severity, message }
    const [uploadedFileName, setUploadedFileName] = useState('');

    const totalQuestions = Math.max(5, Math.min(100, parseInt(questionCount, 10) || 50));
    const answerMap = useMemo(() => parseAnswerKeyClient(value), [value]);
    const filledCount = Object.keys(answerMap).length;

    const updateSingleAnswer = (qNum, choice) => {
        const next = { ...answerMap };
        const current = next[qNum] || '';

        if (choice === 'ALL') {
            if (current === 'ALL') delete next[qNum];
            else next[qNum] = 'ALL';
        } else if (multiMode) {
            const existingParts = current && current !== 'ALL' ? current.split('/') : [];
            const set = new Set(existingParts);
            if (set.has(choice)) set.delete(choice);
            else set.add(choice);
            const sorted = Array.from(set).sort();
            if (sorted.length === 0) delete next[qNum];
            else if (sorted.length === 5) next[qNum] = 'ALL';
            else next[qNum] = sorted.join('/');
        } else {
            if (current === choice) delete next[qNum];
            else next[qNum] = choice;
        }

        onChange?.(serializeAnswerKeyMap(next));
    };

    const handleClearAll = () => {
        onChange?.('');
        setUploadStatus(null);
        setUploadedFileName('');
    };

    const handleAnalyzeAnswerSheet = async (file) => {
        if (!file) return;
        setUploadedFileName(file.name);
        setAnalyzing(true);
        setUploadStatus(null);

        try {
            const token = sessionStorage.getItem('token') || localStorage.getItem('token');
            const fd = new FormData();
            fd.append('file', file);
            fd.append('question_count', String(totalQuestions));

            const res = await fetch(`${API_BASE_URL}/api/question-papers/parse-answer-sheet`, {
                method: 'POST',
                headers: token ? { Authorization: `Bearer ${token}` } : {},
                body: fd,
            });

            const json = await res.json().catch(() => ({}));
            if (!res.ok || !json.success) {
                setUploadStatus({
                    severity: 'error',
                    message: json.message || 'Could not extract answers from this file. Try a clearer image or PDF.',
                });
                return;
            }

            const serialized = json.answer_key_string || serializeAnswerKeyMap(json.answer_map || {});
            onChange?.(serialized);
            onExtracted?.(json.answer_map || {}, serialized);
            setUploadStatus({
                severity: 'success',
                message: `Analyzed "${file.name}" — extracted ${json.count} answers (${json.engine_used || 'AI Vision'}). Review or edit any cell below.`,
            });
            // Switch directly to Digital Answer Sheet Grid so teacher can verify all extracted answers visually
            setTab(0);
        } catch (err) {
            setUploadStatus({
                severity: 'error',
                message: err.message || 'Failed to analyze answer sheet file.',
            });
        } finally {
            setAnalyzing(false);
        }
    };

    // Split questions into 10-question columns (like official Sri Lankan A/L Marking Scheme: 01-10, 11-20, 21-30, 31-40, 41-50)
    const columnBlocks = useMemo(() => {
        const blocks = [];
        for (let start = 1; start <= totalQuestions; start += 10) {
            const end = Math.min(totalQuestions, start + 9);
            const nums = [];
            for (let q = start; q <= end; q += 1) nums.push(q);
            blocks.push({ start, end, nums });
        }
        return blocks;
    }, [totalQuestions]);

    return (
        <Paper
            variant="outlined"
            sx={{
                borderRadius: '12px',
                overflow: 'hidden',
                borderColor: darkMode ? '#334155' : '#CBD5E1',
                backgroundColor: darkMode ? '#0F172A' : '#F8FAFC',
            }}
        >
            {/* Header Bar */}
            <Box
                sx={{
                    px: 1.75,
                    py: 1,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: 1,
                    borderBottom: `1px solid ${darkMode ? '#1E293B' : '#E2E8F0'}`,
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                }}
            >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Typography variant="subtitle2" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                        Answer Key Sheet
                    </Typography>
                    <Chip
                        size="small"
                        icon={filledCount > 0 ? <CheckIcon sx={{ fontSize: '14px !important' }} /> : undefined}
                        label={`${filledCount} / ${totalQuestions} filled`}
                        color={filledCount >= totalQuestions ? 'success' : filledCount > 0 ? 'primary' : 'default'}
                        sx={{ height: 22, fontWeight: 700, fontSize: '0.72rem' }}
                    />
                </Box>

                {filledCount > 0 && (
                    <Button
                        size="small"
                        color="error"
                        startIcon={<ClearIcon fontSize="small" />}
                        onClick={handleClearAll}
                        sx={{ textTransform: 'none', fontWeight: 600, py: 0.25 }}
                    >
                        Clear All
                    </Button>
                )}
            </Box>

            {/* Mode Tabs */}
            <Tabs
                value={tab}
                onChange={(_, v) => setTab(v)}
                variant="fullWidth"
                sx={{
                    minHeight: 38,
                    borderBottom: `1px solid ${darkMode ? '#1E293B' : '#E2E8F0'}`,
                    backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                    '& .MuiTab-root': {
                        minHeight: 38,
                        textTransform: 'none',
                        fontWeight: 700,
                        fontSize: '0.78rem',
                        py: 0.5,
                    },
                }}
            >
                <Tab icon={<GridIcon sx={{ fontSize: 16 }} />} iconPosition="start" label="Digital Answer Sheet" />
                <Tab icon={<UploadSheetIcon sx={{ fontSize: 16 }} />} iconPosition="start" label="Upload PDF / Image" />
                <Tab icon={<PasteIcon sx={{ fontSize: 16 }} />} iconPosition="start" label="Paste Text" />
            </Tabs>

            <Box sx={{ p: compact ? 1.25 : 1.75 }}>
                {uploadStatus && (
                    <Alert
                        severity={uploadStatus.severity}
                        onClose={() => setUploadStatus(null)}
                        sx={{ mb: 1.5, borderRadius: '10px', py: 0.5 }}
                    >
                        {uploadStatus.message}
                    </Alert>
                )}

                {/* TAB 0: Official A/L Digital Answer Sheet Grid */}
                {tab === 0 && (
                    <Box>
                        <Box
                            sx={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                flexWrap: 'wrap',
                                gap: 1,
                                mb: 1.25,
                            }}
                        >
                            <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B' }}>
                                Click <strong>1–5</strong> or <strong>ALL</strong> for each question (like official A/L marking scheme).
                            </Typography>
                            <Tooltip title="Enable to select multiple valid answers for a question (e.g. 1/3)">
                                <FormControlLabel
                                    control={
                                        <Switch
                                            size="small"
                                            checked={multiMode}
                                            onChange={(e) => setMultiMode(e.target.checked)}
                                        />
                                    }
                                    label={
                                        <Typography variant="caption" sx={{ fontWeight: 700 }}>
                                            Multi-Answer (e.g. 1/3)
                                        </Typography>
                                    }
                                    sx={{ m: 0 }}
                                />
                            </Tooltip>
                        </Box>

                        <Box
                            sx={{
                                display: 'grid',
                                gridTemplateColumns: {
                                    xs: '1fr',
                                    sm: 'repeat(2, minmax(0, 1fr))',
                                    md: compact ? 'repeat(2, minmax(0, 1fr))' : 'repeat(3, minmax(0, 1fr))',
                                },
                                gap: 1.25,
                                maxHeight: compact ? 270 : 320,
                                overflowY: 'auto',
                                pr: 0.5,
                            }}
                        >
                            {columnBlocks.map((block) => (
                                <Box
                                    key={block.start}
                                    sx={{
                                        border: `1px solid ${darkMode ? '#334155' : '#CBD5E1'}`,
                                        borderRadius: '10px',
                                        overflow: 'hidden',
                                        backgroundColor: darkMode ? '#1E293B' : '#FFFFFF',
                                    }}
                                >
                                    {/* Official Marking Scheme Column Header */}
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            px: 1,
                                            py: 0.6,
                                            backgroundColor: darkMode ? '#0F172A' : '#EEF2FF',
                                            borderBottom: `1px solid ${darkMode ? '#334155' : '#CBD5E1'}`,
                                        }}
                                    >
                                        <Typography variant="caption" sx={{ fontWeight: 800, color: darkMode ? '#C7D2FE' : '#312E81' }}>
                                            Q.{String(block.start).padStart(2, '0')}–{String(block.end).padStart(2, '0')}
                                        </Typography>
                                        <Typography variant="caption" sx={{ fontWeight: 700, color: darkMode ? '#94A3B8' : '#475569', fontSize: '0.68rem' }}>
                                            Answer (1–5 / ALL)
                                        </Typography>
                                    </Box>

                                    {block.nums.map((qNum, rowIdx) => {
                                        const val = answerMap[qNum] || '';
                                        const selectedSet = new Set(val && val !== 'ALL' ? val.split('/') : []);
                                        const isAll = val === 'ALL';

                                        return (
                                            <Box
                                                key={qNum}
                                                sx={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    px: 0.9,
                                                    py: 0.45,
                                                    borderBottom:
                                                        rowIdx < block.nums.length - 1
                                                            ? `1px dashed ${darkMode ? '#334155' : '#E2E8F0'}`
                                                            : 'none',
                                                    backgroundColor: val
                                                        ? darkMode
                                                            ? 'rgba(16, 185, 129, 0.08)'
                                                            : 'rgba(16, 185, 129, 0.05)'
                                                        : 'transparent',
                                                }}
                                            >
                                                <Typography
                                                    variant="caption"
                                                    sx={{
                                                        fontFamily: 'monospace',
                                                        fontWeight: 800,
                                                        minWidth: 26,
                                                        color: darkMode ? '#E2E8F0' : '#1E293B',
                                                    }}
                                                >
                                                    {String(qNum).padStart(2, '0')}.
                                                </Typography>

                                                <Stack direction="row" spacing={0.35} alignItems="center">
                                                    {['1', '2', '3', '4', '5'].map((opt) => {
                                                        const active = selectedSet.has(opt);
                                                        return (
                                                            <Box
                                                                key={opt}
                                                                component="button"
                                                                type="button"
                                                                onClick={() => updateSingleAnswer(qNum, opt)}
                                                                sx={{
                                                                    width: 23,
                                                                    height: 22,
                                                                    borderRadius: '6px',
                                                                    border: '1px solid',
                                                                    borderColor: active
                                                                        ? '#059669'
                                                                        : darkMode
                                                                            ? '#475569'
                                                                            : '#CBD5E1',
                                                                    backgroundColor: active
                                                                        ? '#10B981'
                                                                        : darkMode
                                                                            ? '#0F172A'
                                                                            : '#FFFFFF',
                                                                    color: active
                                                                        ? '#FFFFFF'
                                                                        : darkMode
                                                                            ? '#CBD5E1'
                                                                            : '#334155',
                                                                    fontSize: '0.72rem',
                                                                    fontWeight: 800,
                                                                    cursor: 'pointer',
                                                                    p: 0,
                                                                    lineHeight: 1,
                                                                    transition: 'all 0.1s ease',
                                                                    '&:hover': {
                                                                        borderColor: '#10B981',
                                                                    },
                                                                }}
                                                            >
                                                                {opt}
                                                            </Box>
                                                        );
                                                    })}
                                                    <Box
                                                        component="button"
                                                        type="button"
                                                        onClick={() => updateSingleAnswer(qNum, 'ALL')}
                                                        title="All answers accepted (free mark)"
                                                        sx={{
                                                            px: 0.55,
                                                            height: 22,
                                                            borderRadius: '6px',
                                                            border: '1px solid',
                                                            borderColor: isAll
                                                                ? '#D97706'
                                                                : darkMode
                                                                    ? '#475569'
                                                                    : '#CBD5E1',
                                                            backgroundColor: isAll
                                                                ? '#F59E0B'
                                                                : darkMode
                                                                    ? '#0F172A'
                                                                    : '#FFFFFF',
                                                            color: isAll
                                                                ? '#FFFFFF'
                                                                : darkMode
                                                                    ? '#CBD5E1'
                                                                    : '#475569',
                                                            fontSize: '0.64rem',
                                                            fontWeight: 800,
                                                            cursor: 'pointer',
                                                            lineHeight: 1,
                                                            '&:hover': {
                                                                borderColor: '#F59E0B',
                                                            },
                                                        }}
                                                    >
                                                        ALL
                                                    </Box>
                                                </Stack>
                                            </Box>
                                        );
                                    })}
                                </Box>
                            ))}
                        </Box>
                    </Box>
                )}

                {/* TAB 1: Upload Official Answer Sheet PDF or Image */}
                {tab === 1 && (
                    <Box
                        sx={{
                            py: 2.5,
                            px: 2,
                            textAlign: 'center',
                            borderRadius: '12px',
                            border: `2px dashed ${darkMode ? '#475569' : '#94A3B8'}`,
                            backgroundColor: darkMode ? 'rgba(30, 41, 59, 0.5)' : '#FFFFFF',
                        }}
                    >
                        {analyzing ? (
                            <Stack spacing={1.25} alignItems="center" sx={{ py: 1 }}>
                                <CircularProgress size={30} />
                                <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                                    Analyzing Answer Sheet PDF / Image...
                                </Typography>
                                <Typography variant="caption" color="text.secondary">
                                    Reading all question numbers &amp; answers (01–{String(totalQuestions).padStart(2, '0')}, including ALL / multi-answers)
                                </Typography>
                            </Stack>
                        ) : (
                            <Stack spacing={1.25} alignItems="center">
                                <AiIcon sx={{ fontSize: 34, color: 'var(--org-primary, #4F46E5)' }} />
                                <Typography variant="subtitle2" sx={{ fontWeight: 800, color: darkMode ? '#F8FAFC' : '#0F172A' }}>
                                    Upload Official Marking Scheme / Answer Sheet (PDF or Image)
                                </Typography>
                                <Typography variant="caption" sx={{ color: darkMode ? '#94A3B8' : '#64748B', maxWidth: 440 }}>
                                    Supports Sinhala, Tamil &amp; English A/L marking scheme tables (e.g. 01–50 multi-column grid, 01–05, ALL, 1/3). AI will extract and populate the Digital Answer Sheet automatically.
                                </Typography>
                                <Button
                                    variant="contained"
                                    component="label"
                                    startIcon={<UploadSheetIcon />}
                                    sx={{
                                        borderRadius: '10px',
                                        textTransform: 'none',
                                        fontWeight: 700,
                                        background: 'linear-gradient(135deg, var(--org-primary, #4F46E5) 0%, var(--org-primary-light, #6366F1) 100%)',
                                    }}
                                >
                                    {uploadedFileName ? `Re-upload (${uploadedFileName})` : 'Choose Answer Sheet PDF / Image'}
                                    <input
                                        type="file"
                                        accept=".pdf,image/*"
                                        hidden
                                        onChange={(e) => {
                                            const f = e.target.files?.[0];
                                            e.target.value = '';
                                            if (f) handleAnalyzeAnswerSheet(f);
                                        }}
                                    />
                                </Button>
                            </Stack>
                        )}
                    </Box>
                )}

                {/* TAB 2: Quick Paste Text */}
                {tab === 2 && (
                    <TextField
                        fullWidth
                        size="small"
                        multiline
                        rows={3}
                        label="Paste Answer Key (synced with Digital Sheet)"
                        placeholder="e.g., 1-1, 2-2, 3-4, ..., 31-ALL, ..., 50-4  or  01. 01  02. 02  31. ALL"
                        value={value}
                        onChange={(e) => onChange?.(e.target.value)}
                    />
                )}
            </Box>
        </Paper>
    );
};

export default AnswerKeySheetEditor;
