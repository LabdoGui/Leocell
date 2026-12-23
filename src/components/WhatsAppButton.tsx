"use client";
import { useKiosk } from "@/lib/kiosk";
import { whatsappUrl } from "@/lib/site";

type Props = { message: string; children: React.ReactNode; className?: string };

export function WhatsAppButton({ message, children, className = "" }: Props) {
  if (useKiosk()) return null;
  return (
    <a className={`btn ${className}`} href={whatsappUrl(message)} target="_blank" rel="noopener noreferrer">
      <svg viewBox="0 0 24 24" aria-hidden className="size-[1.25em] shrink-0" fill="currentColor">
        <path d="M12 2.2A9.7 9.7 0 0 0 3.6 16.8L2.3 21.7l5-1.3A9.7 9.7 0 1 0 12 2.2Zm0 1.8a7.9 7.9 0 1 1-4.1 14.7l-.3-.2-2.8.8.8-2.8-.2-.3A7.9 7.9 0 0 1 12 4Zm-3.3 4c-.2 0-.5.1-.7.3-.3.3-1 .9-1 2.2s1 2.6 1.1 2.7c.1.2 1.9 3 4.7 4.1 2.3.9 2.8.7 3.3.7.5-.1 1.6-.7 1.8-1.3.2-.6.2-1.2.2-1.3-.1-.1-.3-.2-.6-.3l-1.8-.9c-.2-.1-.4-.1-.6.1l-.8 1c-.2.2-.3.2-.6.1a6.5 6.5 0 0 1-3.3-2.9c-.2-.3 0-.4.1-.5l.4-.5.3-.5v-.4l-.9-2c-.2-.5-.4-.5-.6-.5Z" />
      </svg>
      <span>{children}</span>
    </a>
  );
}
