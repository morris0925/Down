import type { Metadata } from 'next';
import { db } from '@/lib/db';

// Server-side metadata for invite links: group-chat previews (LINE, Messenger,
// iMessage) show the actual event name instead of a generic title.
export async function generateMetadata(
  { params }: { params: Promise<{ id: string }> },
): Promise<Metadata> {
  const { id } = await params;
  // Invite pages are private; keep them out of search indexes.
  const robots = { index: false, follow: false };
  try {
    const session = await db.getSession(id);
    // `absolute` bypasses the root "%s — Down" template to avoid "… — Down — Down".
    if (!session) return { title: { absolute: 'Down' }, robots };
    const title = `${session.title} — Down`;
    const description = `${session.created_by} 想找時間約「${session.title}」，點進來填你的有空時段！`;
    return {
      title: { absolute: title },
      description,
      robots,
      openGraph: { title, description, type: 'website' },
    };
  } catch {
    return { title: { absolute: 'Down' }, robots };
  }
}

export default function JoinLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
