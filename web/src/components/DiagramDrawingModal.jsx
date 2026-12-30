import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
    Dialog,
    DialogTitle,
    DialogContent,
    DialogActions,
    Box,
    Button,
    IconButton,
    Stack,
    Typography,
    Tooltip,
    Divider,
    Switch,
    FormControlLabel,
    TextField,
    ToggleButton,
    ToggleButtonGroup,
    CircularProgress,
} from '@mui/material';
import {
    Close as CloseIcon,
    Undo as UndoIcon,
    DeleteOutline as ClearIcon,
    Save as SaveIcon,
    Brush as PenIcon,
    ShowChart as LineIcon,
    ArrowRightAlt as ArrowIcon,
    RadioButtonUnchecked as CircleIcon,
    CropSquare as RectIcon,
    TextFields as TextIcon,
    Circle as DotIcon,
    AutoFixOff as EraserIcon,
} from '@mui/icons-material';

const CANVAS_W = 640;
const CANVAS_H = 380;

const drawShapeOnCtx = (ctx, shape) => {
    ctx.save();
    ctx.strokeStyle = shape.color || '#111827';
    ctx.fillStyle = shape.fillColor || shape.color || '#111827';
    ctx.lineWidth = shape.width || 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (shape.dashed) {
        ctx.setLineDash([8, 5]);
    } else {
        ctx.setLineDash([]);
    }

    if (shape.type === 'pen' || shape.type === 'eraser') {
        if (shape.type === 'eraser') {
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = (shape.width || 2.2) * 5;
        }
        const pts = shape.points || [];
        if (pts.length > 1) {
            ctx.beginPath();
            ctx.moveTo(pts[0].x, pts[0].y);
            for (let i = 1; i < pts.length; i += 1) {
                ctx.lineTo(pts[i].x, pts[i].y);
            }
            ctx.stroke();
        }
    } else if (shape.type === 'line' || shape.type === 'dashedLine') {
        if (shape.type === 'dashedLine') ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.moveTo(shape.x1, shape.y1);
        ctx.lineTo(shape.x2, shape.y2);
        ctx.stroke();
    } else if (shape.type === 'arrow') {
        ctx.beginPath();
        ctx.moveTo(shape.x1, shape.y1);
        ctx.lineTo(shape.x2, shape.y2);
        ctx.stroke();
        const angle = Math.atan2(shape.y2 - shape.y1, shape.x2 - shape.x1);
        const headLen = 12;
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(shape.x2, shape.y2);
        ctx.lineTo(shape.x2 - headLen * Math.cos(angle - Math.PI / 6), shape.y2 - headLen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(shape.x2 - headLen * Math.cos(angle + Math.PI / 6), shape.y2 - headLen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
    } else if (shape.type === 'ellipse' || shape.type === 'dashedEllipse') {
        if (shape.type === 'dashedEllipse') ctx.setLineDash([8, 5]);
        const cx = (shape.x1 + shape.x2) / 2;
        const cy = (shape.y1 + shape.y2) / 2;
        const rx = Math.abs(shape.x2 - shape.x1) / 2;
        const ry = Math.abs(shape.y2 - shape.y1) / 2;
        if (rx > 1 && ry > 1) {
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
            if (shape.shaded) {
                ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
                ctx.fill();
            }
            ctx.stroke();
        }
    } else if (shape.type === 'rect') {
        const rx = Math.min(shape.x1, shape.x2);
        const ry = Math.min(shape.y1, shape.y2);
        const rw = Math.abs(shape.x2 - shape.x1);
        const rh = Math.abs(shape.y2 - shape.y1);
        ctx.beginPath();
        ctx.rect(rx, ry, rw, rh);
        if (shape.shaded) {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.fill();
        }
        ctx.stroke();
    } else if (shape.type === 'dot') {
        ctx.setLineDash([]);
        ctx.beginPath();
        ctx.arc(shape.x1, shape.y1, 7, 0, Math.PI * 2);
        ctx.fill();
    } else if (shape.type === 'text') {
        ctx.setLineDash([]);
        ctx.font = 'italic 600 18px "Times New Roman", Georgia, serif';
        ctx.fillStyle = shape.color || '#111827';
        ctx.fillText(shape.text || '', shape.x1, shape.y1);
    }

    ctx.restore();
};

const DiagramDrawingModal = ({
    open,
    questionNumber,
    referenceImageUrl = '',
    saving = false,
    onClose,
    onSaveDataUrl,
}) => {
    const canvasRef = useRef(null);
    const [tool, setTool] = useState('line'); // pen | line | dashedLine | arrow | ellipse | dashedEllipse | rect | dot | text | eraser
    const [color, setColor] = useState('#111827');
    const [strokeWidth, setStrokeWidth] = useState(2.2);
    const [shaded, setShaded] = useState(false);
    const [showTraceBg, setShowTraceBg] = useState(Boolean(referenceImageUrl));
    const [labelText, setLabelText] = useState('1 kg');
    const [shapes, setShapes] = useState([]);
    const [draftShape, setDraftShape] = useState(null);
    const isDrawingRef = useRef(false);

    useEffect(() => {
        if (open) {
            setShapes([]);
            setDraftShape(null);
            setShowTraceBg(Boolean(referenceImageUrl));
        }
    }, [open, referenceImageUrl]);

    const redrawCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
        shapes.forEach((s) => drawShapeOnCtx(ctx, s));
        if (draftShape) drawShapeOnCtx(ctx, draftShape);
    }, [shapes, draftShape]);

    useEffect(() => {
        redrawCanvas();
    }, [redrawCanvas]);

    const getCanvasPos = (e) => {
        const rect = canvasRef.current.getBoundingClientRect();
        const scaleX = CANVAS_W / rect.width;
        const scaleY = CANVAS_H / rect.height;
        return {
            x: (e.clientX - rect.left) * scaleX,
            y: (e.clientY - rect.top) * scaleY,
        };
    };

    const handlePointerDown = (e) => {
        const pt = getCanvasPos(e);
        if (tool === 'dot') {
            setShapes((prev) => [...prev, { type: 'dot', x1: pt.x, y1: pt.y, color }]);
            return;
        }
        if (tool === 'text') {
            const clean = labelText.trim();
            if (clean) {
                setShapes((prev) => [...prev, { type: 'text', x1: pt.x, y1: pt.y, text: clean, color }]);
            }
            return;
        }
        isDrawingRef.current = true;
        if (tool === 'pen' || tool === 'eraser') {
            setDraftShape({ type: tool, points: [pt], color, width: strokeWidth });
        } else {
            setDraftShape({
                type: tool,
                x1: pt.x,
                y1: pt.y,
                x2: pt.x,
                y2: pt.y,
                color,
                width: strokeWidth,
                shaded,
            });
        }
    };

    const handlePointerMove = (e) => {
        if (!isDrawingRef.current || !draftShape) return;
        const pt = getCanvasPos(e);
        if (draftShape.type === 'pen' || draftShape.type === 'eraser') {
            setDraftShape((prev) => ({ ...prev, points: [...(prev.points || []), pt] }));
        } else {
            setDraftShape((prev) => ({ ...prev, x2: pt.x, y2: pt.y }));
        }
    };

    const handlePointerUp = () => {
        if (!isDrawingRef.current) return;
        isDrawingRef.current = false;
        if (draftShape) {
            setShapes((prev) => [...prev, draftShape]);
            setDraftShape(null);
        }
    };

    const handleExportAndSave = () => {
        // Composite cleanly onto pure white background (WITHOUT the faint trace photo) & auto-trim whitespace!
        const exportCanvas = document.createElement('canvas');
        exportCanvas.width = CANVAS_W;
        exportCanvas.height = CANVAS_H;
        const ctx = exportCanvas.getContext('2d');
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
        shapes.forEach((s) => drawShapeOnCtx(ctx, s));

        // Trim blank margins so the saved diagram fits tightly in the question card
        const imgData = ctx.getImageData(0, 0, CANVAS_W, CANVAS_H).data;
        let minX = CANVAS_W;
        let minY = CANVAS_H;
        let maxX = 0;
        let maxY = 0;
        for (let y = 0; y < CANVAS_H; y += 1) {
            for (let x = 0; x < CANVAS_W; x += 1) {
                const idx = (y * CANVAS_W + x) * 4;
                if (imgData[idx] < 245 || imgData[idx + 1] < 245 || imgData[idx + 2] < 245) {
                    if (x < minX) minX = x;
                    if (x > maxX) maxX = x;
                    if (y < minY) minY = y;
                    if (y > maxY) maxY = y;
                }
            }
        }

        let finalDataUrl = exportCanvas.toDataURL('image/png');
        if (maxX > minX + 10 && maxY > minY + 10) {
            const pad = 16;
            const cx = Math.max(0, minX - pad);
            const cy = Math.max(0, minY - pad);
            const cw = Math.min(CANVAS_W - cx, maxX - minX + pad * 2);
            const ch = Math.min(CANVAS_H - cy, maxY - minY + pad * 2);
            const trimmed = document.createElement('canvas');
            trimmed.width = cw;
            trimmed.height = ch;
            trimmed.getContext('2d').drawImage(exportCanvas, cx, cy, cw, ch, 0, 0, cw, ch);
            finalDataUrl = trimmed.toDataURL('image/png');
        }

        onSaveDataUrl?.(finalDataUrl);
    };

    return (
        <Dialog open={open} onClose={() => !saving && onClose?.()} maxWidth="md" fullWidth PaperProps={{ sx: { borderRadius: '16px' } }}>
            <DialogTitle sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 800, py: 1.5 }}>
                Draw Clean Exam Diagram — Question {questionNumber}
                <IconButton size="small" disabled={saving} onClick={onClose}>
                    <CloseIcon fontSize="small" />
                </IconButton>
            </DialogTitle>
            <Divider />
            <DialogContent sx={{ pt: 2 }}>
                {/* Drawing Toolbar */}
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                    <ToggleButtonGroup
                        size="small"
                        exclusive
                        value={tool}
                        onChange={(_, v) => v && setTool(v)}
                        sx={{ flexWrap: 'wrap' }}
                    >
                        <ToggleButton value="line"><Tooltip title="Straight Line"><LineIcon fontSize="small" /></Tooltip></ToggleButton>
                        <ToggleButton value="dashedLine"><Tooltip title="Dashed Line"><Typography variant="caption" sx={{ fontWeight: 800, px: 0.5 }}>- -</Typography></Tooltip></ToggleButton>
                        <ToggleButton value="arrow"><Tooltip title="Arrow / Vector"><ArrowIcon fontSize="small" /></Tooltip></ToggleButton>
                        <ToggleButton value="ellipse"><Tooltip title="Circle / Ellipse"><CircleIcon fontSize="small" /></Tooltip></ToggleButton>
                        <ToggleButton value="dashedEllipse"><Tooltip title="Dashed Orbit / Ellipse"><Typography variant="caption" sx={{ fontWeight: 800, px: 0.5 }}>◌</Typography></Tooltip></ToggleButton>
                        <ToggleButton value="rect"><Tooltip title="Rectangle / Block"><RectIcon fontSize="small" /></Tooltip></ToggleButton>
                        <ToggleButton value="dot"><Tooltip title="Mass / Charge Dot"><DotIcon fontSize="small" /></Tooltip></ToggleButton>
                        <ToggleButton value="pen"><Tooltip title="Freehand Pen"><PenIcon fontSize="small" /></Tooltip></ToggleButton>
                        <ToggleButton value="text"><Tooltip title="Place Text Label"><TextIcon fontSize="small" /></Tooltip></ToggleButton>
                        <ToggleButton value="eraser"><Tooltip title="Eraser"><EraserIcon fontSize="small" /></Tooltip></ToggleButton>
                    </ToggleButtonGroup>

                    <Stack direction="row" spacing={0.5} alignItems="center">
                        {['#111827', '#2563EB', '#DC2626', '#475569'].map((c) => (
                            <Box
                                key={c}
                                onClick={() => setColor(c)}
                                sx={{
                                    width: 22,
                                    height: 22,
                                    borderRadius: '50%',
                                    backgroundColor: c,
                                    cursor: 'pointer',
                                    border: color === c ? '3px solid #38BDF8' : '1px solid #CBD5E1',
                                }}
                            />
                        ))}
                    </Stack>

                    <FormControlLabel
                        control={<Switch size="small" checked={shaded} onChange={(e) => setShaded(e.target.checked)} />}
                        label={<Typography variant="caption" sx={{ fontWeight: 700 }}>Shaded Fill</Typography>}
                    />

                    {referenceImageUrl && (
                        <FormControlLabel
                            control={<Switch size="small" checked={showTraceBg} onChange={(e) => setShowTraceBg(e.target.checked)} />}
                            label={<Typography variant="caption" sx={{ fontWeight: 700 }}>Trace Original Scan</Typography>}
                        />
                    )}

                    <Box sx={{ flexGrow: 1 }} />

                    <Tooltip title="Undo">
                        <IconButton size="small" disabled={shapes.length === 0} onClick={() => setShapes((p) => p.slice(0, -1))}>
                            <UndoIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                    <Tooltip title="Clear All">
                        <IconButton size="small" color="error" disabled={shapes.length === 0} onClick={() => setShapes([])}>
                            <ClearIcon fontSize="small" />
                        </IconButton>
                    </Tooltip>
                </Stack>

                {tool === 'text' && (
                    <Box sx={{ mb: 1.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                        <TextField
                            size="small"
                            label="Label Text (click canvas to place)"
                            value={labelText}
                            onChange={(e) => setLabelText(e.target.value)}
                            sx={{ width: 260 }}
                        />
                        <Typography variant="caption" color="text.secondary">
                            Examples: 1 kg, a, 2a, 3a, 4a, +q, m, v, E, r
                        </Typography>
                    </Box>
                )}

                {/* Canvas Surface */}
                <Box
                    sx={{
                        position: 'relative',
                        width: '100%',
                        maxWidth: CANVAS_W,
                        mx: 'auto',
                        borderRadius: '12px',
                        overflow: 'hidden',
                        border: '2px solid #CBD5E1',
                        backgroundColor: '#FFFFFF',
                        aspectRatio: `${CANVAS_W} / ${CANVAS_H}`,
                        userSelect: 'none',
                    }}
                >
                    {showTraceBg && referenceImageUrl && (
                        <img
                            src={referenceImageUrl}
                            alt="Trace guide"
                            style={{
                                position: 'absolute',
                                inset: 0,
                                width: '100%',
                                height: '100%',
                                objectFit: 'contain',
                                opacity: 0.28,
                                pointerEvents: 'none',
                                padding: 16,
                                boxSizing: 'border-box',
                            }}
                        />
                    )}
                    <canvas
                        ref={canvasRef}
                        width={CANVAS_W}
                        height={CANVAS_H}
                        onPointerDown={handlePointerDown}
                        onPointerMove={handlePointerMove}
                        onPointerUp={handlePointerUp}
                        onPointerLeave={handlePointerUp}
                        style={{
                            position: 'relative',
                            zIndex: 2,
                            width: '100%',
                            height: '100%',
                            display: 'block',
                            cursor: tool === 'text' ? 'text' : 'crosshair',
                            touchAction: 'none',
                        }}
                    />
                </Box>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
                <Button disabled={saving} onClick={onClose} sx={{ textTransform: 'none', fontWeight: 600 }}>
                    Cancel
                </Button>
                <Button
                    variant="contained"
                    disabled={saving || shapes.length === 0}
                    startIcon={saving ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                    onClick={handleExportAndSave}
                    sx={{ borderRadius: '10px', textTransform: 'none', fontWeight: 700 }}
                >
                    {saving ? 'Saving Diagram...' : 'Use Drawn Diagram'}
                </Button>
            </DialogActions>
        </Dialog>
    );
};

export default DiagramDrawingModal;
