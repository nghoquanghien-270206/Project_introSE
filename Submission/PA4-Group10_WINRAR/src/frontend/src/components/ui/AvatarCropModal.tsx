"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { Dialog } from "./Dialog";

export function AvatarCropModal({ imageSrc, onClose, onApply }: {
  imageSrc: string; onClose: () => void; onApply: (url: string) => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const size = 320;

  useEffect(() => {
    const image = new Image();
    image.onload = () => { imageRef.current = image; setReady(true); };
    image.onerror = () => setFailed(true);
    image.src = imageSrc;
    return () => { image.onload = null; image.onerror = null; imageRef.current = null; };
  }, [imageSrc]);

  const dimensions = useCallback(() => {
    const image = imageRef.current;
    if (!image) return { width:size, height:size, maxX:0, maxY:0 };
    const scale = size / Math.min(image.naturalWidth, image.naturalHeight) * zoom;
    const width = image.naturalWidth * scale, height = image.naturalHeight * scale;
    return { width, height, maxX:(width-size)/2, maxY:(height-size)/2 };
  }, [zoom]);
  const move = (x: number, y: number) => {
    const { maxX, maxY } = dimensions();
    setPan({ x:Math.max(-maxX,Math.min(maxX,x)), y:Math.max(-maxY,Math.min(maxY,y)) });
  };
  useEffect(() => {
    const { maxX, maxY } = dimensions();
    setPan(previous => ({ x:Math.max(-maxX,Math.min(maxX,previous.x)), y:Math.max(-maxY,Math.min(maxY,previous.y)) }));
  }, [dimensions, ready]);
  useEffect(() => {
    const image = imageRef.current;
    const ctx = canvasRef.current?.getContext("2d");
    if (!image || !ctx) return;
    const { width, height } = dimensions();
    ctx.clearRect(0,0,size,size);
    ctx.drawImage(image,(size-width)/2+pan.x,(size-height)/2+pan.y,width,height);
  }, [ready, dimensions, pan]);

  const { maxX, maxY } = dimensions();
  return <Dialog title="Chọn vùng ảnh đại diện" onClose={onClose}>
    <p className="text-sm text-muted mb-4">Kéo ảnh hoặc dùng phím mũi tên và các thanh trượt để chọn vùng. Ảnh chỉ được lưu khi bạn chọn Lưu ở trang tài khoản.</p>
    {failed && <p role="alert" className="text-error mb-4">Không đọc được ảnh. Hãy chọn một ảnh khác.</p>}
    {!ready && !failed && <p role="status">Đang đọc ảnh…</p>}
    <canvas ref={canvasRef} width={size} height={size} tabIndex={0} aria-label="Vùng cắt ảnh, dùng phím mũi tên để dịch chuyển"
      className="block mx-auto w-full max-w-[280px] aspect-square rounded-full border-2 border-gold-line touch-none cursor-move"
      onKeyDown={event => {
        const step = event.shiftKey ? 20 : 5;
        if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(event.key)) {
          event.preventDefault();
          move(pan.x+(event.key==="ArrowRight"?step:event.key==="ArrowLeft"?-step:0),pan.y+(event.key==="ArrowDown"?step:event.key==="ArrowUp"?-step:0));
        }
      }}
      onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); drag.current = {x:event.clientX,y:event.clientY,panX:pan.x,panY:pan.y}; }}
      onPointerMove={event => { if (drag.current) { const factor=size/event.currentTarget.clientWidth; move(drag.current.panX+(event.clientX-drag.current.x)*factor,drag.current.panY+(event.clientY-drag.current.y)*factor); } }}
      onPointerUp={() => { drag.current=null; }} onPointerCancel={() => { drag.current=null; }}/>
    <div className="space-y-3 mt-5 text-sm">
      <label className="block">Phóng to · {Math.round(zoom*100)}%<input aria-label="Phóng to ảnh" type="range" min="1" max="3" step="0.05" value={zoom} onChange={event=>setZoom(Number(event.target.value))} className="block w-full min-h-11 accent-accent"/></label>
      <label className="block">Dịch ngang<input aria-label="Dịch ảnh ngang" type="range" min={-maxX} max={maxX} value={pan.x} step="1" onChange={event=>move(Number(event.target.value),pan.y)} className="block w-full min-h-11 accent-accent"/></label>
      <label className="block">Dịch dọc<input aria-label="Dịch ảnh dọc" type="range" min={-maxY} max={maxY} value={pan.y} step="1" onChange={event=>move(pan.x,Number(event.target.value))} className="block w-full min-h-11 accent-accent"/></label>
    </div>
    <div className="flex flex-wrap justify-end gap-3 mt-4">
      <button type="button" className="shared-button secondary" onClick={onClose}>Hủy</button>
      <button type="button" disabled={!ready} className="shared-button" onClick={() => {
        if (canvasRef.current && ready) onApply(canvasRef.current.toDataURL("image/jpeg",0.92));
      }}>Áp dụng ảnh</button>
    </div>
  </Dialog>;
}
