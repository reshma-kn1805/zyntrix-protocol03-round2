import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Camera,
  Upload,
  Keyboard,
  Layers,
  ScanLine,
  AlertTriangle,
  Info,
  BookmarkPlus,
  RotateCcw,
  CheckCircle2,
  FlaskConical,
  ArrowRight,
  ImageOff,
  Loader2,
  VideoOff,
  Clock,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { DEMO_STRIPS } from '../config/app';
import { COPY } from '../config/copy';
import { FieldConfidence, MatchResult, ScanFields } from '../types';
import { runOfflineOcr } from '../lib/ocrService';
import { validateImageFile } from '../lib/imagePreprocess';
import { findAmbiguousPositions, matchBatchAgainstDataset, normaliseBatch } from '../lib/matchingEngine';
import { getExpiryInfo, validateMfgPrecedesExp } from '../lib/dateUtils';
import { MatchExplainer } from '../components/MatchExplainer';
import { SafetyNote } from '../components/SafetyNote';

type CaptureTab = 'camera' | 'upload' | 'manual' | 'demo';
type ScanStep = 'capture' | 'review' | 'result';

const EMPTY_FIELDS: ScanFields = {
  batchNo: '',
  product: '',
  manufacturer: '',
  mfgDate: '',
  expDate: '',
};

const EMPTY_CONF: FieldConfidence = {
  batchNo: 100,
  product: 100,
  manufacturer: 100,
  mfgDate: 100,
  expDate: 100,
};

export const ScanPage: React.FC = () => {
  const { dataset, addToCabinet, pushToast, pendingScanBatch, setPendingScanBatch } = useApp();

  const [step, setStep] = useState<ScanStep>('capture');
  const [tab, setTab] = useState<CaptureTab>('demo');
  const [fields, setFields] = useState<ScanFields>(EMPTY_FIELDS);
  const [confidence, setConfidence] = useState<FieldConfidence>(EMPTY_CONF);
  const [sourceMethod, setSourceMethod] = useState<'camera' | 'upload' | 'manual' | 'demo-strip'>('demo-strip');
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [thumbnailUrl, setThumbnailUrl] = useState<string>('');
  const [rawOcrText, setRawOcrText] = useState<string>('');
  const [needsReviewPrompt, setNeedsReviewPrompt] = useState(false);

  // OCR status
  const [ocrRunning, setOcrRunning] = useState(false);
  const [ocrStage, setOcrStage] = useState('');
  const [ocrProgress, setOcrProgress] = useState(0);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);

  // Camera state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Result state
  const [matchResult, setMatchResult] = useState<MatchResult | null>(null);
  const [savedToCabinet, setSavedToCabinet] = useState(false);
  const [saving, setSaving] = useState(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  useEffect(() => {
    return () => stopCamera();
  }, [stopCamera]);

  // Handle Judge Tour handoff
  useEffect(() => {
    if (!pendingScanBatch) return;
    stopCamera();
    setFields(pendingScanBatch.fields);
    setConfidence(EMPTY_CONF);
    setSourceMethod(pendingScanBatch.sourceMethod);
    setPreviewUrl(pendingScanBatch.thumbnailDataUrl || '');
    setThumbnailUrl(pendingScanBatch.thumbnailDataUrl || '');
    setNeedsReviewPrompt(false);
    setSavedToCabinet(false);
    setOcrError(null);
    if (pendingScanBatch.autoRunMatch) {
      const res = matchBatchAgainstDataset(pendingScanBatch.fields, dataset);
      setMatchResult(res);
      setStep('result');
    } else {
      setStep('review');
    }
    setPendingScanBatch(null);
  }, [pendingScanBatch, dataset, setPendingScanBatch, stopCamera]);

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera API is not available in this browser. Please use Upload, Manual entry, or Demo strips.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      }, 60);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraError(
          'Camera permission was denied. Enable camera access in browser settings over HTTPS, or switch to Upload, Manual entry, or Demo strips below.'
        );
      } else if (name === 'NotFoundError') {
        setCameraError('No camera device found. Please use Upload, Manual entry, or Demo strips.');
      } else {
        setCameraError(
          `Could not start camera (${err instanceof Error ? err.message : 'requires HTTPS'}). Use Upload, Manual entry, or Demo strips.`
        );
      }
    }
  };

  const processSourceWithOcr = async (
    source: File | Blob | string,
    method: 'camera' | 'upload' | 'demo-strip',
    fallbackFields?: ScanFields,
    fallbackPreview?: string
  ) => {
    stopCamera();
    setOcrError(null);
    setOcrRunning(true);
    setOcrProgress(5);
    setOcrStage('Initializing offline OCR…');
    setSourceMethod(method);
    setSavedToCabinet(false);

    if (typeof source === 'string') {
      setPreviewUrl(source);
    } else {
      setPreviewUrl(URL.createObjectURL(source));
    }

    try {
      const res = await runOfflineOcr(source, (upd) => {
        setOcrStage(upd.stage);
        setOcrProgress(upd.progress);
      });
      setRawOcrText(res.rawText);
      setThumbnailUrl(res.thumbnailDataUrl);

      // Progressive reveal: fill OCR results, never show blank failure
      const nextFields: ScanFields = {
        batchNo: res.fields.batchNo || fallbackFields?.batchNo || '',
        product: res.fields.product || fallbackFields?.product || '',
        manufacturer: res.fields.manufacturer || fallbackFields?.manufacturer || '',
        mfgDate: res.fields.mfgDate || fallbackFields?.mfgDate || '',
        expDate: res.fields.expDate || fallbackFields?.expDate || '',
      };

      setFields(nextFields);
      setConfidence(res.confidence);
      setNeedsReviewPrompt(res.needsReview || res.overallConfidence < 65);
      setStep('review');
      if (res.needsReview) {
        pushToast({
          kind: 'warning',
          title: COPY.lowConfidencePrompt,
          detail: 'Some fields could not be read confidently. Please verify before matching.',
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'OCR could not process this image.';
      setOcrError(msg);
      if (fallbackFields) {
        // Still allow reviewer to inspect fields with warning if OCR engine assets are unavailable
        setFields(fallbackFields);
        setConfidence({ batchNo: 55, product: 55, manufacturer: 55, mfgDate: 55, expDate: 55 });
        setThumbnailUrl(fallbackPreview || '');
        setNeedsReviewPrompt(true);
        setStep('review');
      } else {
        setConfidence({ batchNo: 0, product: 0, manufacturer: 0, mfgDate: 0, expDate: 0 });
        setNeedsReviewPrompt(true);
        pushToast({
          kind: 'warning',
          title: 'OCR failed — switch to review',
          detail: msg,
        });
      }
    } finally {
      setOcrRunning(false);
    }
  };

  const captureFromCamera = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) {
      setCameraError('Camera stream is not ready yet.');
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          setOcrError('Failed to capture frame from camera.');
          return;
        }
        void processSourceWithOcr(blob, 'camera');
      },
      'image/jpeg',
      0.92
    );
  };

  const handleFileSelected = (file: File | undefined) => {
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setOcrError(err);
      pushToast({ kind: 'alert', title: 'Invalid image', detail: err });
      return;
    }
    void processSourceWithOcr(file, 'upload');
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    handleFileSelected(e.dataTransfer.files?.[0]);
  };

  const handleRunMatch = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleaned: ScanFields = {
      ...fields,
      batchNo: normaliseBatch(fields.batchNo),
    };
    if (!cleaned.batchNo) {
      pushToast({ kind: 'warning', title: 'Enter a batch number', detail: 'Batch number is required to check against alerts.' });
      return;
    }
    setFields(cleaned);
    const res = matchBatchAgainstDataset(cleaned, dataset);
    setMatchResult(res);
    setSavedToCabinet(false);
    setStep('result');
  };

  const handleSaveCabinet = async () => {
    if (!matchResult || saving || savedToCabinet) return;
    setSaving(true);
    try {
      await addToCabinet({
        fields,
        matchResult,
        thumbnailDataUrl: thumbnailUrl || previewUrl || undefined,
        sourceMethod,
      });
      setSavedToCabinet(true);
    } catch {
      pushToast({ kind: 'alert', title: 'Could not save to cabinet', detail: 'Storage error occurred.' });
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    stopCamera();
    setFields(EMPTY_FIELDS);
    setConfidence(EMPTY_CONF);
    setPreviewUrl('');
    setThumbnailUrl('');
    setRawOcrText('');
    setOcrError(null);
    setNeedsReviewPrompt(false);
    setMatchResult(null);
    setSavedToCabinet(false);
    setStep('capture');
  };

  const swapBatchChar = (index: number, newChar: string) => {
    const arr = fields.batchNo.split('');
    arr[index] = newChar;
    setFields((prev) => ({ ...prev, batchNo: arr.join('') }));
  };

  const ambiguousPositions = findAmbiguousPositions(fields.batchNo);
  const dateOrderError = validateMfgPrecedesExp(fields.mfgDate, fields.expDate);
  const expiryInfo = getExpiryInfo(fields.expDate);

  const renderConfidenceChip = (val: number) => {
    if (sourceMethod === 'manual') return null;
    if (val >= 75) return <span className="badge badge-info">OCR {val}%</span>;
    if (val >= 45) return <span className="badge badge-caution">Check ({val}%)</span>;
    return <span className="badge badge-caution">Verify field</span>;
  };

  return (
    <div className="stack-lg animate-fade-up">
      <div className="page-header">
        <div>
          <h1 className="page-title">Scan Medicine Strip</h1>
          <p className="page-subtitle">
            Offline Tesseract.js OCR extracts batch number, Mfg/Exp dates, and label details for verification against {dataset.label}.
          </p>
        </div>
        <span className="badge badge-demo-light">
          <FlaskConical size={14} aria-hidden="true" />
          {COPY.demoBadge}
        </span>
      </div>

      {/* Step Indicator: Capture -> Review -> Result */}
      <nav aria-label="Scan progress" className="card" style={{ padding: '0.85rem 1.15rem' }}>
        <ol
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: '0.5rem',
            listStyle: 'none',
            margin: 0,
            padding: 0,
          }}
        >
          {(
            [
              { id: 'capture', num: 1, label: 'Capture' },
              { id: 'review', num: 2, label: 'Review' },
              { id: 'result', num: 3, label: 'Result' },
            ] as const
          ).map((s) => {
            const active = step === s.id;
            const done =
              (s.id === 'capture' && (step === 'review' || step === 'result')) ||
              (s.id === 'review' && step === 'result');
            return (
              <li
                key={s.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.5rem',
                  fontWeight: active ? 700 : 600,
                  color: active ? 'var(--primary)' : done ? 'var(--navy-900)' : 'var(--muted)',
                  fontSize: 'var(--text-sm)',
                }}
              >
                <span
                  style={{
                    width: 28,
                    height: 28,
                    flexShrink: 0,
                    borderRadius: '50%',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: active ? 'var(--primary)' : done ? 'var(--navy-900)' : 'var(--border)',
                    color: active || done ? '#FFFFFF' : 'var(--muted)',
                    fontSize: '0.85rem',
                    fontWeight: 700,
                  }}
                >
                  {done ? <CheckCircle2 size={16} /> : s.num}
                </span>
                <span>{s.label}</span>
              </li>
            );
          })}
        </ol>
      </nav>

      {/* STEP 1: CAPTURE */}
      {step === 'capture' && (
        <div className="stack-md">
          {/* Tabs */}
          <div className="row-wrap" role="tablist" aria-label="Input methods">
            {(
              [
                { id: 'camera', label: 'Camera', icon: Camera },
                { id: 'upload', label: 'Upload', icon: Upload },
                { id: 'manual', label: 'Manual', icon: Keyboard },
                { id: 'demo', label: 'Demo strips', icon: Layers },
              ] as const
            ).map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={tab === id}
                className={`btn ${tab === id ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  if (id !== 'camera') stopCamera();
                  setTab(id);
                  setOcrError(null);
                }}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </button>
            ))}
          </div>

          {/* OCR Running Overlay */}
          {ocrRunning && (
            <div className="card stack-md" role="status" aria-live="polite" style={{ background: 'var(--navy-900)', color: '#FFFFFF' }}>
              <div className="row-between">
                <span className="row-wrap" style={{ fontWeight: 700 }}>
                  <Loader2 size={20} style={{ color: '#22D3EE', animation: 'spin 1s linear infinite' }} />
                  {ocrStage}
                </span>
                <span className="font-mono" style={{ color: '#22D3EE', fontWeight: 700 }}>
                  {ocrProgress}%
                </span>
              </div>
              <div style={{ position: 'relative', height: 140, borderRadius: 12, overflow: 'hidden', background: '#0E2545', border: '1.5px solid rgba(34,211,238,0.4)' }}>
                {previewUrl && (
                  <img
                    src={previewUrl}
                    alt="Scanning strip preview"
                    style={{ width: '100%', height: '100%', objectFit: 'contain', opacity: 0.65 }}
                  />
                )}
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    height: 3,
                    background: '#22D3EE',
                    boxShadow: '0 0 18px 4px rgba(34,211,238,0.75)',
                    animation: 'scan-beam 1.8s ease-in-out infinite',
                  }}
                />
              </div>
              <div style={{ height: 8, background: 'rgba(255,255,255,0.14)', borderRadius: 99, overflow: 'hidden' }}>
                <div style={{ width: `${ocrProgress}%`, height: '100%', background: '#22D3EE', transition: 'width 200ms ease' }} />
              </div>
            </div>
          )}

          {ocrError && !ocrRunning && (
            <div className="status-banner status-banner-alert" role="alert">
              <div className="row-wrap" style={{ fontWeight: 700 }}>
                <ImageOff size={18} />
                <span>Could not process image</span>
              </div>
              <p style={{ fontSize: 'var(--text-sm)' }}>{ocrError}</p>
              <div className="row-wrap">
                <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTab('manual')}>
                  Enter details manually
                </button>
              </div>
            </div>
          )}

          {/* TAB: CAMERA */}
          {tab === 'camera' && !ocrRunning && (
            <section className="card stack-md">
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  aspectRatio: '16 / 10',
                  maxHeight: 420,
                  borderRadius: 'var(--radius-lg)',
                  background: 'linear-gradient(135deg, var(--navy-900), var(--navy-700))',
                  overflow: 'hidden',
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                {cameraActive ? (
                  <>
                    <video
                      ref={videoRef}
                      playsInline
                      muted
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                    {/* Cyan Scanning Guide Frame */}
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        inset: '14% 10%',
                        border: '2.5px solid #22D3EE',
                        borderRadius: 14,
                        boxShadow: '0 0 0 9999px rgba(10, 27, 51, 0.35), 0 0 24px rgba(34, 211, 238, 0.45)',
                        pointerEvents: 'none',
                      }}
                    >
                      <div
                        style={{
                          position: 'absolute',
                          left: 0,
                          right: 0,
                          height: 2,
                          background: '#22D3EE',
                          boxShadow: '0 0 12px rgba(34,211,238,0.9)',
                          animation: 'scan-beam 2.2s ease-in-out infinite',
                        }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="stack-md" style={{ alignItems: 'center', textAlign: 'center', color: '#E2EEF9', padding: '1.5rem' }}>
                    {cameraError ? (
                      <VideoOff size={40} style={{ color: '#FFD699' }} />
                    ) : (
                      <Camera size={40} style={{ color: '#22D3EE' }} />
                    )}
                    <div style={{ maxWidth: 420, fontSize: 'var(--text-sm)' }}>
                      {cameraError ||
                        'Align the strip batch number, Mfg, and Exp line inside the cyan frame. Camera requires HTTPS on live links.'}
                    </div>
                    <button type="button" className="btn btn-primary btn-lg" onClick={() => void startCamera()}>
                      <Camera size={20} />
                      Start Camera
                    </button>
                  </div>
                )}
              </div>

              {cameraActive && (
                <div className="row-wrap" style={{ justifyContent: 'center' }}>
                  <button type="button" className="btn btn-primary btn-lg" onClick={() => void captureFromCamera()}>
                    <ScanLine size={20} />
                    Capture &amp; Read Strip
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={stopCamera}>
                    Stop Camera
                  </button>
                </div>
              )}

              <p style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>
                Tip: If camera permission is blocked or lighting is dim, use <strong>Upload</strong>, <strong>Manual</strong>, or <strong>Demo strips</strong>.
              </p>
            </section>
          )}

          {/* TAB: UPLOAD */}
          {tab === 'upload' && !ocrRunning && (
            <section
              className="card stack-md"
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              style={{
                borderStyle: 'dashed',
                borderWidth: 2,
                borderColor: isDragOver ? 'var(--primary)' : 'var(--border-strong)',
                background: isDragOver ? 'var(--primary-soft)' : 'var(--surface)',
                textAlign: 'center',
                padding: '2.5rem 1.25rem',
              }}
            >
              <div
                style={{
                  width: 60,
                  height: 60,
                  borderRadius: '50%',
                  background: 'var(--primary-soft)',
                  color: 'var(--primary)',
                  display: 'grid',
                  placeItems: 'center',
                  margin: '0 auto',
                }}
              >
                <Upload size={26} aria-hidden="true" />
              </div>
              <div>
                <h2 style={{ fontSize: 'var(--text-h3)' }}>Drop a medicine strip photo here</h2>
                <p style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)', marginTop: 4 }}>
                  PNG, JPG, WEBP, or BMP (max 12 MB). Processed 100% locally in your browser.
                </p>
              </div>
              <div>
                <label className="btn btn-primary btn-lg" style={{ cursor: 'pointer' }}>
                  <Upload size={18} />
                  Choose image file
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/bmp"
                    className="sr-only"
                    onChange={(e) => handleFileSelected(e.target.files?.[0])}
                  />
                </label>
              </div>
            </section>
          )}

          {/* TAB: MANUAL */}
          {tab === 'manual' && !ocrRunning && (
            <section className="card stack-md">
              <div>
                <h2 style={{ fontSize: 'var(--text-h3)' }}>Enter batch details manually</h2>
                <p style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)', marginTop: 2 }}>
                  Include product or manufacturer name so the matcher can confirm exact batch matches safely.
                </p>
              </div>

              <div className="row-wrap">
                <span style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>Quick demo fill:</span>
                {DEMO_STRIPS.map((strip) => (
                  <button
                    key={strip.id}
                    type="button"
                    className="btn btn-secondary btn-sm font-mono"
                    onClick={() => {
                      setSourceMethod('manual');
                      setFields({
                        batchNo: strip.batchNo,
                        product: strip.product,
                        manufacturer: strip.manufacturer,
                        mfgDate: strip.mfgDate,
                        expDate: strip.expDate,
                      });
                    }}
                  >
                    {strip.batchNo}
                  </button>
                ))}
              </div>

              <form
                className="stack-md"
                onSubmit={(e) => {
                  setSourceMethod('manual');
                  setConfidence(EMPTY_CONF);
                  handleRunMatch(e);
                }}
              >
                <div className="grid-2">
                  <label className="field">
                    <span className="field-label">Batch number *</span>
                    <input
                      className="input input-mono"
                      required
                      placeholder="e.g. PCM24117"
                      value={fields.batchNo}
                      onChange={(e) => setFields((p) => ({ ...p, batchNo: e.target.value }))}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Product name</span>
                    <input
                      className="input"
                      placeholder="e.g. Paracetamol Tablets IP 500 mg"
                      value={fields.product}
                      onChange={(e) => setFields((p) => ({ ...p, product: e.target.value }))}
                    />
                  </label>
                </div>

                <div className="grid-3">
                  <label className="field">
                    <span className="field-label">Manufacturer</span>
                    <input
                      className="input"
                      placeholder="e.g. Apexa Healthcare Pvt. Ltd."
                      value={fields.manufacturer}
                      onChange={(e) => setFields((p) => ({ ...p, manufacturer: e.target.value }))}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Mfg date</span>
                    <input
                      className="input"
                      placeholder="MM/YYYY or MMM YYYY"
                      value={fields.mfgDate}
                      onChange={(e) => setFields((p) => ({ ...p, mfgDate: e.target.value }))}
                    />
                  </label>
                  <label className="field">
                    <span className="field-label">Exp date</span>
                    <input
                      className="input"
                      placeholder="MM/YYYY or MMM YYYY"
                      value={fields.expDate}
                      onChange={(e) => setFields((p) => ({ ...p, expDate: e.target.value }))}
                    />
                  </label>
                </div>

                {dateOrderError && (
                  <div className="status-banner status-banner-caution" style={{ padding: '0.75rem 1rem' }}>
                    <span className="row-wrap" style={{ fontSize: 'var(--text-sm)' }}>
                      <AlertTriangle size={16} />
                      {dateOrderError}
                    </span>
                  </div>
                )}

                <div className="row-wrap">
                  <button type="submit" className="btn btn-primary btn-lg">
                    <ScanLine size={18} />
                    Check Batch Against Alerts
                  </button>
                </div>
              </form>
            </section>
          )}

          {/* TAB: DEMO STRIPS */}
          {tab === 'demo' && !ocrRunning && (
            <section className="stack-md">
              <p style={{ color: 'var(--muted)', fontSize: 'var(--text-sm)' }}>
                Click any bundled sample strip below to run real self-hosted Tesseract.js OCR and review the extracted fields.
              </p>
              <div className="grid-3">
                {DEMO_STRIPS.map((strip) => (
                  <div key={strip.id} className="card card-hover stack-sm">
                    <div
                      style={{
                        borderRadius: 'var(--radius-md)',
                        overflow: 'hidden',
                        border: '1px solid var(--border)',
                        background: '#F3F7FB',
                      }}
                    >
                      <img src={strip.imagePath} alt={strip.label} style={{ width: '100%', height: 'auto' }} />
                    </div>
                    <div className="row-between">
                      <span className="font-mono" style={{ fontWeight: 700, fontSize: '1.05rem' }}>
                        {strip.batchNo}
                      </span>
                      <span className="badge badge-demo-light">{COPY.demoBadge}</span>
                    </div>
                    <div style={{ fontSize: 'var(--text-sm)', fontWeight: 600 }}>{strip.product}</div>
                    <div style={{ fontSize: 'var(--text-sm)', color: 'var(--muted)' }}>{strip.scenarioHint}</div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ marginTop: 'auto' }}
                      onClick={() =>
                        void processSourceWithOcr(strip.imagePath, 'demo-strip', undefined, strip.imagePath)
                      }
                    >
                      <ScanLine size={18} />
                      Run OCR on Strip
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* STEP 2: REVIEW OCR */}
      {step === 'review' && (
        <div className="grid-2">
          <section className="card stack-md">
            <h2 style={{ fontSize: 'var(--text-h3)' }}>Captured strip preview</h2>
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Medicine strip captured for OCR"
                style={{ width: '100%', borderRadius: 'var(--radius-md)', border: '1px solid var(--border)' }}
              />
            ) : (
              <div className="empty-state">
                <p>No image preview (manual entry)</p>
              </div>
            )}
            {rawOcrText && (
              <details>
                <summary style={{ cursor: 'pointer', fontSize: 'var(--text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>
                  View raw OCR text
                </summary>
                <pre
                  className="font-mono"
                  style={{
                    marginTop: '0.5rem',
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-sm)',
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                    fontSize: '0.82rem',
                    whiteSpace: 'pre-wrap',
                    overflowWrap: 'anywhere',
                    overflowX: 'auto',
                  }}
                >
                  {rawOcrText}
                </pre>
              </details>
            )}
          </section>

          <form className="card stack-md" onSubmit={handleRunMatch}>
            <div className="row-between">
              <h2 style={{ fontSize: 'var(--text-h3)' }}>Review &amp; edit fields</h2>
              <span className="badge badge-demo-light">{COPY.demoBadge}</span>
            </div>

            {needsReviewPrompt && (
              <div className="status-banner status-banner-caution" style={{ padding: '0.85rem 1rem' }}>
                <div className="row-wrap" style={{ fontWeight: 700, fontSize: 'var(--text-sm)' }}>
                  <AlertTriangle size={16} />
                  <span>{COPY.lowConfidencePrompt}</span>
                </div>
                <p style={{ fontSize: 'var(--text-sm)' }}>
                  OCR confidence was lower on one or more fields. Compare closely with the image before checking.
                </p>
              </div>
            )}

            <label className="field">
              <span className="field-label">
                <span>Batch number *</span>
                {renderConfidenceChip(confidence.batchNo)}
              </span>
              <input
                className={`input input-mono${confidence.batchNo < 65 ? ' input-warn' : ''}`}
                required
                value={fields.batchNo}
                onChange={(e) => setFields((p) => ({ ...p, batchNo: e.target.value }))}
              />
            </label>

            {/* One-tap swap suggestions for ambiguous OCR characters */}
            {ambiguousPositions.length > 0 && (
              <div
                style={{
                  padding: '0.75rem 0.9rem',
                  borderRadius: 'var(--radius-md)',
                  background: 'var(--surface-subtle)',
                  border: '1px solid var(--border)',
                }}
              >
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '0.45rem' }}>
                  Ambiguous characters detected — tap to swap if OCR misread:
                </div>
                <div className="row-wrap">
                  {ambiguousPositions.slice(0, 6).map((pos) => (
                    <span
                      key={`${pos.index}-${pos.char}`}
                      className="row-wrap"
                      style={{
                        padding: '0.25rem 0.45rem',
                        borderRadius: 8,
                        background: '#FFFFFF',
                        border: '1px solid var(--border-strong)',
                        fontSize: '0.82rem',
                        gap: '0.3rem',
                      }}
                    >
                      <span className="font-mono" style={{ color: 'var(--muted)' }}>
                        #{pos.index + 1}:{pos.char}→
                      </span>
                      {pos.suggestions.map((sug) => (
                        <button
                          key={sug}
                          type="button"
                          className="font-mono"
                          onClick={() => swapBatchChar(pos.index, sug)}
                          style={{
                            minWidth: 28,
                            minHeight: 28,
                            borderRadius: 6,
                            border: '1px solid var(--caution-amber-border)',
                            background: 'var(--caution-amber-soft)',
                            color: 'var(--caution-amber-dark)',
                            fontWeight: 700,
                            cursor: 'pointer',
                          }}
                        >
                          {sug}
                        </button>
                      ))}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <label className="field">
              <span className="field-label">
                <span>Product name</span>
                {renderConfidenceChip(confidence.product)}
              </span>
              <input
                className={`input${confidence.product < 65 ? ' input-warn' : ''}`}
                value={fields.product}
                onChange={(e) => setFields((p) => ({ ...p, product: e.target.value }))}
              />
            </label>

            <label className="field">
              <span className="field-label">
                <span>Manufacturer</span>
                {renderConfidenceChip(confidence.manufacturer)}
              </span>
              <input
                className="input"
                value={fields.manufacturer}
                onChange={(e) => setFields((p) => ({ ...p, manufacturer: e.target.value }))}
              />
            </label>

            <div className="grid-2">
              <label className="field">
                <span className="field-label">
                  <span>Mfg date</span>
                  {renderConfidenceChip(confidence.mfgDate)}
                </span>
                <input
                  className="input"
                  placeholder="MM/YYYY"
                  value={fields.mfgDate}
                  onChange={(e) => setFields((p) => ({ ...p, mfgDate: e.target.value }))}
                />
              </label>

              <label className="field">
                <span className="field-label">
                  <span>Exp date</span>
                  {renderConfidenceChip(confidence.expDate)}
                </span>
                <input
                  className="input"
                  placeholder="MM/YYYY"
                  value={fields.expDate}
                  onChange={(e) => setFields((p) => ({ ...p, expDate: e.target.value }))}
                />
              </label>
            </div>

            {dateOrderError && (
              <div className="status-banner status-banner-caution" style={{ padding: '0.7rem 0.9rem', fontSize: 'var(--text-sm)' }}>
                {dateOrderError}
              </div>
            )}

            <div className="row-wrap sticky-mobile-actions" style={{ paddingTop: '0.25rem' }}>
              <button type="submit" className="btn btn-primary btn-lg">
                <ScanLine size={18} />
                Check Against Alerts
              </button>
              <button type="button" className="btn btn-secondary" onClick={handleReset}>
                <RotateCcw size={16} />
                Rescan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* STEP 3: RESULT */}
      {step === 'result' && matchResult && (
        <div className="stack-lg">
          {/* Primary Result Banner */}
          {matchResult.status === 'ALERT_FOUND' && (
            <section className="status-banner status-banner-alert" role="alert" style={{ padding: '1.5rem' }}>
              <div className="row-between">
                <div className="row-wrap">
                  <AlertTriangle size={34} style={{ color: 'var(--alert-red)', flexShrink: 0 }} aria-hidden="true" />
                  <div>
                    <div className="row-wrap" style={{ marginBottom: 4 }}>
                      <span className="badge badge-alert">{matchResult.alert?.type ?? 'NSQ'} ALERT</span>
                      <span className="badge badge-demo-light">{COPY.demoBadge}</span>
                    </div>
                    <h2 style={{ fontSize: 'var(--text-h1)', color: 'var(--alert-red-dark)' }}>
                      {matchResult.headline}
                    </h2>
                  </div>
                </div>
              </div>

              <div className="grid-2" style={{ background: 'rgba(255,255,255,0.72)', padding: '1rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--alert-red-border)' }}>
                <div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Batch Number</div>
                  <div className="font-mono" style={{ fontWeight: 800, fontSize: '1.25rem', color: 'var(--navy-900)' }}>
                    {matchResult.alert?.batchNo ?? fields.batchNo}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Alert Published Date</div>
                  <div style={{ fontWeight: 700, color: 'var(--navy-900)' }}>
                    {matchResult.alert?.publishedDate} ({matchResult.alert?.alertMonth})
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Product</div>
                  <div style={{ fontWeight: 700, color: 'var(--navy-900)' }}>
                    {matchResult.alert?.product ?? fields.product}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.82rem', color: 'var(--muted)' }}>Manufacturer</div>
                  <div style={{ fontWeight: 700, color: 'var(--navy-900)' }}>
                    {matchResult.alert?.manufacturer ?? fields.manufacturer}
                  </div>
                </div>
              </div>

              <div style={{ fontSize: 'var(--text-sm)' }}>
                <strong>Source:</strong> {matchResult.alert?.source ?? COPY.sourceField} · <strong>{COPY.notOfficialNote}.</strong>
              </div>
              {matchResult.alert?.note && (
                <div style={{ fontSize: 'var(--text-sm)' }}>{matchResult.alert.note}</div>
              )}
            </section>
          )}

          {matchResult.status === 'POSSIBLE_MATCH' && (
            <section className="status-banner status-banner-caution" role="alert" style={{ padding: '1.5rem' }}>
              <div className="row-wrap">
                <AlertTriangle size={34} style={{ color: 'var(--caution-amber)', flexShrink: 0 }} aria-hidden="true" />
                <div>
                  <div className="row-wrap" style={{ marginBottom: 4 }}>
                    <span className="badge badge-caution">Possible match — not confirmed</span>
                    <span className="badge badge-demo-light">{COPY.demoBadge}</span>
                  </div>
                  <h2 style={{ fontSize: 'var(--text-h1)', color: 'var(--caution-amber-dark)' }}>
                    {COPY.possibleMatchBanner}
                  </h2>
                </div>
              </div>
              <p style={{ fontSize: 'var(--text-body)' }}>
                Your entered batch (<span className="font-mono" style={{ fontWeight: 700 }}>{fields.batchNo}</span>) is closely related to alert record{' '}
                <span className="font-mono" style={{ fontWeight: 700 }}>{matchResult.alert?.batchNo}</span> ({matchResult.alert?.product}). A near-match is never displayed as a confirmed alert. {COPY.notOfficialNote}.
              </p>
            </section>
          )}

          {matchResult.status === 'NO_MATCH' && (
            <section className="status-banner status-banner-info" role="status" style={{ padding: '1.5rem' }}>
              <div className="row-wrap">
                <Info size={34} style={{ color: 'var(--info-blue)', flexShrink: 0 }} aria-hidden="true" />
                <div>
                  <div className="row-wrap" style={{ marginBottom: 4 }}>
                    <span className="badge badge-info">No match in snapshot</span>
                    <span className="badge badge-demo-light">{COPY.demoBadge}</span>
                  </div>
                  <h2 style={{ fontSize: 'var(--text-h1)', color: 'var(--info-blue-dark)' }}>
                    {matchResult.headline}
                  </h2>
                </div>
              </div>
              <p style={{ fontSize: 'var(--text-sm)' }}>
                Checked batch <span className="font-mono" style={{ fontWeight: 700 }}>{fields.batchNo}</span> against{' '}
                {dataset.alerts.length} sample entries ({COPY.sourceField}). {COPY.notOfficialNote}.
              </p>
            </section>
          )}

          {/* Expiry chip if date present */}
          {(expiryInfo.state === 'expired' || expiryInfo.state === 'expiring-soon') && (
            <div className="status-banner status-banner-caution" style={{ padding: '0.85rem 1.15rem' }}>
              <span className="row-wrap" style={{ fontWeight: 600 }}>
                <Clock size={18} />
                Expiry check: {expiryInfo.label}
              </span>
            </div>
          )}

          {/* Action buttons */}
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-primary btn-lg"
              disabled={saving || savedToCabinet}
              onClick={() => void handleSaveCabinet()}
            >
              {savedToCabinet ? <CheckCircle2 size={20} /> : <BookmarkPlus size={20} />}
              {savedToCabinet ? 'Saved to Cabinet' : saving ? 'Saving…' : 'Save to Cabinet'}
            </button>
            {savedToCabinet && (
              <Link to="/cabinet" className="btn btn-secondary btn-lg">
                View in Cabinet
                <ArrowRight size={18} />
              </Link>
            )}
            <button type="button" className="btn btn-secondary btn-lg" onClick={() => setStep('review')}>
              Edit fields
            </button>
            <button type="button" className="btn btn-secondary btn-lg" onClick={handleReset}>
              <RotateCcw size={18} />
              Scan Another
            </button>
          </div>

          {/* Match Explainer */}
          <MatchExplainer result={matchResult} />

          {/* What to do next guidance */}
          {(matchResult.status === 'ALERT_FOUND' || matchResult.status === 'POSSIBLE_MATCH') && (
            <section className="card stack-md">
              <h3 style={{ fontSize: 'var(--text-h3)' }}>What to do next</h3>
              <div className="grid-2">
                <div>
                  <strong style={{ color: 'var(--navy-900)' }}>For households</strong>
                  <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.2rem', color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {COPY.whatToDoNextHousehold.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <strong style={{ color: 'var(--navy-900)' }}>For neighbourhood chemists</strong>
                  <ul style={{ margin: '0.5rem 0 0', paddingLeft: '1.2rem', color: 'var(--text-secondary)', fontSize: 'var(--text-sm)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                    {COPY.whatToDoNextChemist.map((line) => (
                      <li key={line}>{line}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </section>
          )}

          <SafetyNote />
        </div>
      )}

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};

