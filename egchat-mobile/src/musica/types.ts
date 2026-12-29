// EG MÚSICA — tipos compartidos

export interface MusicaArtist {
  id: string;
  user_id?: string;
  artist_name: string;
  bio?: string | null;
  genres: string[];
  photo_url?: string | null;
  cover_url?: string | null;
  verified?: boolean;
  follower_count?: number;
  created_at?: string;
}

export interface MusicaTrack {
  id: string;
  artist_id: string;
  title: string;
  album?: string | null;
  genre?: string | null;
  duration_seconds?: number | null;
  cover_url?: string | null;
  audio_path?: string;
  audio_mime?: string | null;
  explicit?: boolean;
  status?: string;
  play_count?: number;
  download_count?: number;
  created_at?: string;
  artist?: Pick<MusicaArtist, 'id' | 'artist_name' | 'photo_url' | 'verified'>;
}

export interface MusicaPlan {
  id: string;
  name: string;
  price_xaf: number;
  period_days: number;
  download_quota: number; // -1 = ilimitadas
  tagline?: string | null;
  sort: number;
}

export interface MusicaSubscription {
  id: string;
  plan_id: string;
  price_xaf: number;
  starts_at: string;
  ends_at: string;
  download_quota: number;
  downloads_used: number;
  status: string;
}

export interface MusicaMe {
  subscription: MusicaSubscription | null;
  isArtist: boolean;
  artist: MusicaArtist | null;
  previewSeconds: number;
  downloads: { quota: number; used: number; remaining: number | null };
}

export interface MusicaPlaylist {
  id: string;
  name: string;
  created_at: string;
  track_count?: number;
}

export interface MusicaRoyalty {
  id: string;
  period: string;
  plays: number;
  downloads: number;
  share_pct: number;
  amount_xaf: number;
  status: string;
}

export interface LocalDownload {
  trackId: string;
  title: string;
  artistId: string;
  artistName: string;
  coverUrl?: string | null;
  localUri: string;
  durationSeconds?: number | null;
  downloadedAt: string;
}
