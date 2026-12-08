import { Suspense } from 'react';
import '@/styles/chat.css';

// Ask AI has its own full-height layout (one sidebar with chat history), so it
// does not use the shared Shell. Routes, auth and data are the same.
export default function ChatLayout({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<div className="cx-loading" role="status">Loading…</div>}>{children}</Suspense>;
}
