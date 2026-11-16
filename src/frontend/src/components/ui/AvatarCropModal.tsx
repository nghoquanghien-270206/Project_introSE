"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { ZoomIn, ZoomOut, RotateCcw, Check, X, Move, Crop } from "lucide-react";

interface AvatarCropModalProps {
  imageSrc: string;
  onClose: () => void;
  onApply: (croppedDataUrl: string) => void;
}

export function AvatarCropModal({
  imageSrc,
  onClose,
  onApply,
}: AvatarCropModalProps) {
  const [mounted, setMounted] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [imageObj, setImageObj] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState<number>(1);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [dragStart, setDragStart] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const VIEW_SIZE = 320;
  const CROP_RADIUS = 130; // 260px diameter
  const CENTER = VIEW_SIZE / 2;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Load Image Object
  useEffect(() => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      setImageObj(img);
      setZoom(1);
      setPan({ x: 0, y: 0 });
    };
    img.src = imageSrc;
  }, [imageSrc]);

  // Render Viewport Canvas & Live Preview
  const renderCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imageObj) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Clear
    ctx.clearRect(0, 0, VIEW_SIZE, VIEW_SIZE);

    // Compute base scale to cover circle
    const minDim = Math.min(imageObj.naturalWidth, imageObj.naturalHeight);
    const baseScale = (CROP_RADIUS * 2) / minDim;
    const currentScale = baseScale * zoom;

    const drawW = imageObj.naturalWidth * currentScale;
    const drawH = imageObj.naturalHeight * currentScale;
    const drawX = CENTER - drawW / 2 + pan.x;
    const drawY = CENTER - drawH / 2 + pan.y;

    // 1. Draw image
    ctx.save();
    ctx.drawImage(imageObj, drawX, drawY, drawW, drawH);
    ctx.restore();

    // 2. Draw dark vignette mask with circular cut-out
    ctx.save();
    ctx.fillStyle = "rgba(29, 41, 67, 0.65)";
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_SIZE, VIEW_SIZE);
    ctx.arc(CENTER, CENTER, CROP_RADIUS, 0, Math.PI * 2, true);
    ctx.fill();

    // 3. Draw circle border guide
    ctx.strokeStyle = "#d5bf87";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(CENTER, CENTER, CROP_RADIUS, 0, Math.PI * 2);
    ctx.stroke();

    // 4. Draw faint alignment crosshair
    ctx.strokeStyle = "rgba(255, 255, 255, 0.3)";
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(CENTER, CENTER - CROP_RADIUS);
    ctx.lineTo(CENTER, CENTER + CROP_RADIUS);
    ctx.moveTo(CENTER - CROP_RADIUS, CENTER);
    ctx.lineTo(CENTER + CROP_RADIUS, CENTER);
    ctx.stroke();
    ctx.restore();

    // 5. Update small preview canvas (72x72)
    const pCanvas = previewCanvasRef.current;
    if (pCanvas) {
      const pCtx = pCanvas.getContext("2d");
      if (pCtx) {
        pCtx.clearRect(0, 0, 72, 72);
        pCtx.save();
        pCtx.beginPath();
        pCtx.arc(36, 36, 36, 0, Math.PI * 2);
        pCtx.clip();
        const cropDiameter = CROP_RADIUS * 2;
        pCtx.drawImage(
          canvas,
          CENTER - CROP_RADIUS,
          CENTER - CROP_RADIUS,
          cropDiameter,
          cropDiameter,
          0,
          0,
          72,
          72
        );
        pCtx.restore();
      }
    }
  }, [imageObj, zoom, pan, CENTER, CROP_RADIUS, VIEW_SIZE]);

  useEffect(() => {
    renderCanvas();
  }, [renderCanvas]);

  // Mouse Drag Events
  const handleMouseDown = (e: React.MouseEvent<HTMLCanvasElement>) => {
    setIsDragging(true);
    setDragStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (!isDragging) return;
    setPan({
      x: e.clientX - dragStart.x,
      y: e.clientY - dragStart.y,
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  // Touch Drag Events (mobile/tablet)
  const handleTouchStart = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (e.touches.length === 1) {
      setIsDragging(true);
      const touch = e.touches[0];
      setDragStart({ x: touch.clientX - pan.x, y: touch.clientY - pan.y });
    }
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDragging || e.touches.length !== 1) return;
    const touch = e.touches[0];
    setPan({
      x: touch.clientX - dragStart.x,
      y: touch.clientY - dragStart.y,
    });
  };

  const handleTouchEnd = () => {
    setIsDragging(false);
  };

  // Mouse Wheel Zoom
  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const zoomDelta = e.deltaY < 0 ? 0.1 : -0.1;
    setZoom((prev) => Math.min(3, Math.max(1, Number((prev + zoomDelta).toFixed(2)))));
  };

  // Reset to original center & scale
  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  // Perform Final Crop on Output Canvas
  const handleConfirmCrop = () => {
    if (!imageObj) return;

    // Create high-res 320x320 output canvas
    const outputCanvas = document.createElement("canvas");
    const outSize = 320;
    outputCanvas.width = outSize;
    outputCanvas.height = outSize;
    const outCtx = outputCanvas.getContext("2d");

    if (!outCtx) return;

    // Compute transforms matching the cropped circle region
    const minDim = Math.min(imageObj.naturalWidth, imageObj.naturalHeight);
    const baseScale = (CROP_RADIUS * 2) / minDim;
    const currentScale = baseScale * zoom;

    const drawW = imageObj.naturalWidth * currentScale;
    const drawH = imageObj.naturalHeight * currentScale;
    const drawX = CENTER - drawW / 2 + pan.x;
    const drawY = CENTER - drawH / 2 + pan.y;

    // Calculate crop offset relative to the circle (CENTER - CROP_RADIUS)
    const cropStartX = CENTER - CROP_RADIUS;
    const cropStartY = CENTER - CROP_RADIUS;
    const cropSize = CROP_RADIUS * 2;

    // Scale factor to output size
    const factor = outSize / cropSize;

    outCtx.save();
    outCtx.drawImage(
      imageObj,
      (drawX - cropStartX) * factor,
      (drawY - cropStartY) * factor,
      drawW * factor,
      drawH * factor
    );
    outCtx.restore();

    // Export as high-quality JPEG (approx 40-70 KB)
    const resultDataUrl = outputCanvas.toDataURL("image/jpeg", 0.92);
    onApply(resultDataUrl);
    onClose();
  };

  if (!mounted || typeof document === "undefined") return null;

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-[#1d2943]/70 backdrop-blur-sm grid place-items-center p-4 animate-in fade-in">
      <div className="bg-white rounded-2xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-[#ded6ca] space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#ded6ca] pb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-[#e5edf8] text-[#214aa5] grid place-items-center">
              <Crop className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-ink">
                Kéo & Chọn vùng làm ảnh đại diện
              </h2>
              <p className="text-xs text-muted">
                Kéo ảnh để chọn góc chụp đẹp nhất hoặc dùng thanh trượt để phóng to.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted hover:text-ink p-1 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Interactive Viewport Canvas */}
        <div className="flex flex-col sm:flex-row items-center gap-5 justify-center">
          <div className="relative rounded-2xl overflow-hidden border border-[#ded6ca] bg-[#1d2943] shadow-inner select-none">
            <canvas
              ref={canvasRef}
              width={VIEW_SIZE}
              height={VIEW_SIZE}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onWheel={handleWheel}
              className={`w-[280px] h-[280px] sm:w-[320px] sm:h-[320px] cursor-${
                isDragging ? "grabbing" : "grab"
              }`}
              title="Nhấn và kéo để dịch chuyển ảnh, cuộn chuột để phóng to/thu nhỏ"
            />
            <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between pointer-events-none px-2 py-1 bg-black/40 backdrop-blur-xs rounded-md text-[10px] text-white/90">
              <span className="flex items-center gap-1">
                <Move className="w-3 h-3" /> Giữ chuột & kéo để chỉnh vị trí
              </span>
              <span>{Math.round(zoom * 100)}%</span>
            </div>
          </div>

          {/* Live Preview & Info */}
          <div className="flex flex-col items-center sm:items-start space-y-3">
            <span className="text-xs font-bold text-ink">Xem trước kết quả:</span>
            <div className="w-[72px] h-[72px] rounded-full border-2 border-[#d5bf87] p-0.5 bg-white shadow-md overflow-hidden grid place-items-center">
              <canvas
                ref={previewCanvasRef}
                width={72}
                height={72}
                className="w-full h-full rounded-full"
              />
            </div>
            <p className="text-[11px] text-muted max-w-[130px] text-center sm:text-left leading-relaxed">
              Ảnh tròn chuẩn hiển thị trên hồ sơ học viên & gia sư.
            </p>
          </div>
        </div>

        {/* Zoom Slider & Reset Controls */}
        <div className="space-y-2 pt-1 border-t border-line">
          <div className="flex items-center justify-between text-xs font-semibold text-ink">
            <span className="flex items-center gap-1.5 text-muted">
              <ZoomIn className="w-3.5 h-3.5" /> Phóng to / Thu nhỏ:
            </span>
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-bold text-accent hover:underline flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" /> Đặt lại mặc định
            </button>
          </div>

          <div className="flex items-center gap-3">
            <ZoomOut className="w-4 h-4 text-muted shrink-0" />
            <input
              type="range"
              min="1"
              max="3"
              step="0.05"
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              className="w-full h-2 bg-slate-200 rounded-lg appearance-none cursor-pointer accent-[#214aa5]"
            />
            <ZoomIn className="w-4 h-4 text-muted shrink-0" />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-line">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl border border-[#ded6ca] text-muted font-bold text-xs hover:bg-slate-50 transition-colors"
          >
            Hủy
          </button>
          <button
            type="button"
            onClick={handleConfirmCrop}
            className="px-5 py-2.5 rounded-xl bg-[#214aa5] text-white font-bold text-xs hover:bg-[#16387d] transition-colors shadow-sm flex items-center gap-1.5"
          >
            <Check className="w-4 h-4" /> Cắt & Áp dụng ảnh
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
