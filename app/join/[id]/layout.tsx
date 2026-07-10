import type { Metadata } from 'next';
import { db } from '@/lib/db';

// Server-side metadata for invite links: group-chat previews (LINE, Messenger,
// iMessage) show the actual event name instead of a generic title.
export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> },
): Promise<Metadata> {
  const { id } = await params;
  try {
    const session = await db.getSession(id);
    if (!session) return { title: 'Down' };
    const title = `${session.title} — Down`;
    const description = `${session.created_by} 想找時間約「${session.title}」，點進來填你的有空時段！`;
    return {
      title,
      description,
      openGraph: { title, description, type: 'website' },
    };
  } catch {
    return { title: 'Down' };
  }
}

export default function JoinLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
