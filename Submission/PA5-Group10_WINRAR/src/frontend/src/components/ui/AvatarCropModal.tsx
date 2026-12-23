"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Dialog } from "./Dialog";

export type AvatarCropAspectRatio = "1:1" | "3:4";

export function AvatarCropModal({
  imageSrc,
  onClose,
  onApply,
  aspectRatio = "1:1",
  title,
  description,
}: {
  imageSrc: string;
  onClose: () => void;
  onApply: (url: string) => void;
  aspectRatio?: AvatarCropAspectRatio;
  title?: string;
  description?: string;
}) {
  const isPortraitCard = aspectRatio === "3:4";
  const canvasWidth = isPortraitCard ? 360 : 320;
  const canvasHeight = isPortraitCard ? 480 : 320;

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });

  useEffect(() => {
    setReady(false);
    setFailed(false);
    setZoom(1);
    setPan({ x: 0, y: 0 });
    const image = new Image();
    image.onload = () => {
      imageRef.current = image;
      setReady(true);
    };
    image.onerror = () => setFailed(true);
    image.src = imageSrc;
    return () => {
      image.onload = null;
      image.onerror = null;
      imageRef.current = null;
    };
  }, [imageSrc]);

  const dimensions = useCallback(() => {
    const image = imageRef.current;
    if (!image) {
      return { width: canvasWidth, height: canvasHeight, maxX: 0, maxY: 0 };
    }
    const baseScale = Math.max(
      canvasWidth / image.naturalWidth,
      canvasHeight / image.naturalHeight
    );
    const scale = baseScale * zoom;
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    return {
      width,
      height,
      maxX: Math.max(0, (width - canvasWidth) / 2),
      maxY: Math.max(0, (height - canvasHeight) / 2),
    };
  }, [zoom, canvasWidth, canvasHeight]);

  const move = useCallback(
    (x: number, y: number) => {
      const { maxX, maxY } = dimensions();
      setPan({
        x: Math.max(-maxX, Math.min(maxX, x)),
        y: Math.max(-maxY, Math.min(maxY, y)),
      });
    },
    [dimensions]
  );

  useEffect(() => {
    const { maxX, maxY } = dimensions();
    setPan((previous) => ({
      x: Math.max(-maxX, Math.min(maxX, previous.x)),
      y: Math.max(-maxY, Math.min(maxY, previous.y)),
    }));
  }, [dimensions, ready]);

  useEffect(() => {
    const image = imageRef.current;
    const ctx = canvasRef.current?.getContext("2d");
    if (!image || !ctx) return;
    const { width, height } = dimensions();
    ctx.clearRect(0, 0, canvasWidth, canvasHeight);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    ctx.drawImage(
      image,
      (canvasWidth - width) / 2 + pan.x,
      (canvasHeight - height) / 2 + pan.y,
      width,
      height
    );
  }, [ready, dimensions, pan, canvasWidth, canvasHeight]);

  const { maxX, maxY } = dimensions();
  const modalTitle =
    title || (isPortraitCard ? "Cắt ảnh thẻ gia sư (tỉ lệ 3×4)" : "Chọn vùng ảnh đại diện");
  const modalDescription =
    description ||
    (isPortraitCard
      ? "Kéo ảnh hoặc dùng phím mũi tên và thanh trượt để căn khung ảnh thẻ tỉ lệ 3×4. Mọi ảnh tải lên sẽ được chuẩn hóa về kích thước 3×4."
      : "Kéo ảnh hoặc dùng phím mũi tên và các thanh trượt để chọn vùng. Ảnh chỉ được lưu khi bạn chọn Lưu ở trang tài khoản.");

  return (
    <Dialog title={modalTitle} onClose={onClose}>
      <p className="text-sm text-muted mb-4">{modalDescription}</p>
      {failed && (
        <p role="alert" className="text-error mb-4">
          Không đọc được ảnh. Hãy chọn một ảnh khác.
        </p>
      )}
      {!ready && !failed && <p role="status">Đang đọc ảnh…</p>}
      <canvas
        ref={canvasRef}
        width={canvasWidth}
        height={canvasHeight}
        tabIndex={0}
        aria-label={
          isPortraitCard
            ? "Vùng cắt ảnh thẻ 3×4, dùng phím mũi tên để dịch chuyển"
            : "Vùng cắt ảnh, dùng phím mũi tên để dịch chuyển"
        }
        className={
          isPortraitCard
            ? "block mx-auto w-full max-w-[240px] aspect-[3/4] rounded-xl border-2 border-[var(--accent)] touch-none cursor-move bg-white shadow-sm"
            : "block mx-auto w-full max-w-[280px] aspect-square rounded-full border-2 border-gold-line touch-none cursor-move"
        }
        onKeyDown={(event) => {
          const step = event.shiftKey ? 20 : 5;
          if (["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
            event.preventDefault();
            move(
              pan.x + (event.key === "ArrowRight" ? step : event.key === "ArrowLeft" ? -step : 0),
              pan.y + (event.key === "ArrowDown" ? step : event.key === "ArrowUp" ? -step : 0)
            );
          }
        }}
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          drag.current = { x: event.clientX, y: event.clientY, panX: pan.x, panY: pan.y };
        }}
        onPointerMove={(event) => {
          if (drag.current) {
            const factor = canvasWidth / Math.max(event.currentTarget.clientWidth, 1);
            move(
              drag.current.panX + (event.clientX - drag.current.x) * factor,
              drag.current.panY + (event.clientY - drag.current.y) * factor
            );
          }
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      />
      <div className="space-y-3 mt-5 text-sm">
        <label className="block">
          Phóng to · {Math.round(zoom * 100)}%
          <input
            aria-label="Phóng to ảnh"
            type="range"
            min="1"
            max="3"
            step="0.05"
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="block w-full min-h-11 accent-accent"
          />
        </label>
        <label className="block">
          Dịch ngang
          <input
            aria-label="Dịch ảnh ngang"
            type="range"
            min={-maxX}
            max={maxX}
            value={pan.x}
            step="1"
            onChange={(event) => move(Number(event.target.value), pan.y)}
            className="block w-full min-h-11 accent-accent"
          />
        </label>
        <label className="block">
          Dịch dọc
          <input
            aria-label="Dịch ảnh dọc"
            type="range"
            min={-maxY}
            max={maxY}
            value={pan.y}
            step="1"
            onChange={(event) => move(pan.x, Number(event.target.value))}
            className="block w-full min-h-11 accent-accent"
          />
        </label>
      </div>
      <div className="flex flex-wrap justify-end gap-3 mt-4">
        <button type="button" className="shared-button secondary min-h-[44px]" onClick={onClose}>
          Hủy
        </button>
        <button
          type="button"
          disabled={!ready}
          className="shared-button min-h-[44px]"
          onClick={() => {
            if (canvasRef.current && ready) {
              onApply(canvasRef.current.toDataURL("image/jpeg", 0.92));
            }
          }}
        >
          Áp dụng ảnh
        </button>
      </div>
    </Dialog>
  );
}
