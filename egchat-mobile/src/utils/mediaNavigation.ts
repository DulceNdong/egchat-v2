import type { MediaItem } from '../components/ImageViewer';

export const clampMediaIndex = (index: number, total: number) =>
  Math.max(0, Math.min(Number.isFinite(index) ? Math.floor(index) : 0, total - 1));

export function mediaSwipe(dx: number, dy: number, vx: number, vy: number, width: number) {
  if (Math.abs(dy) > Math.abs(dx) * 1.2) {
    return Math.abs(dy) > 100 || (Math.abs(dy) > 24 && Math.abs(vy) > 800) ? 'close' : 'stay';
  }
  if (Math.abs(dx) > Math.abs(dy) * 1.2 &&
      (Math.abs(dx) > Math.min(width * 0.22, 100) || (Math.abs(dx) > 24 && Math.abs(vx) > 650))) {
    return dx < 0 ? 'next' : 'previous';
  }
  return 'stay';
}

interface MediaMessage {
  id: string;
  type?: string;
  text?: string | null;
  file_url?: string | null;
  imageUrl?: string | null;
  album_urls?: string[];
  created_at?: string;
  sender?: { full_name?: string } | null;
}

export function chatMediaItems(message: MediaMessage): MediaItem[] {
  const common = { messageId: message.id, senderName: message.sender?.full_name, timestamp: message.created_at };
  if (message.type === 'album') {
    return (message.album_urls || []).filter(uri => typeof uri === 'string' && !!uri).map((uri, i) => ({
      ...common, id: `${message.id}:${i}`, uri, type: 'image',
    }));
  }
  const uri = message.imageUrl || message.file_url;
  if (!uri || !['image', 'video', 'file'].includes(message.type || '')) return [];
  return [{ ...common, id: message.id, uri,
    type: message.type === 'file' ? 'document' : message.type as 'image' | 'video',
    name: message.type === 'file' ? message.text || uri.split('/').pop() : undefined,
  }];
}

export function chatMediaSelection(messages: MediaMessage[], message: MediaMessage) {
  const items = message.type === 'album'
    ? chatMediaItems(message)
    : messages.filter(m => m.type !== 'album').flatMap(chatMediaItems);
  return { items, index: clampMediaIndex(items.findIndex(item => item.messageId === message.id), items.length) };
}
