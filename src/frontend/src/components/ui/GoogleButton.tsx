import React from "react";

interface GoogleButtonProps {
  onClick?: () => void;
  disabled?: boolean;
}

export function GoogleButton({ onClick, disabled }: GoogleButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex items-center justify-center gap-2.5 min-h-[46px] px-4 py-2 border border-[#8e9bb0] rounded-[10px] bg-white text-[#1d2943] text-sm font-semibold hover:bg-[#edf0f8] transition-colors disabled:opacity-70 disabled:cursor-wait"
    >
      <svg className="w-[19px] h-[19px] shrink-0" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285f4"
          d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.7v3h3.9c2.3-2.1 3.5-5.2 3.5-8.9Z"
        />
        <path
          fill="#34a853"
          d="M12 24c3.2 0 6-1.1 8-3l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.2v3.1C3.2 21.3 7.3 24 12 24Z"
        />
        <path
          fill="#fbbc05"
          d="M5.3 14.2c-.2-.7-.4-1.5-.4-2.2s.2-1.5.4-2.2V6.7H1.2C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.3l4.1-3.1Z"
        />
        <path
          fill="#ea4335"
          d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C18 1.2 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.7l4.1 3.1c.9-2.9 3.6-5 6.7-5Z"
        />
      </svg>
      Tiếp tục với Google
    </button>
  );
}
