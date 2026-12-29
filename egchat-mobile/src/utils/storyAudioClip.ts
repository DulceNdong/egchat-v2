// Exporta solo el fragmento elegido de un audio local. FFmpeg es nativo, por
// lo que esta función requiere una build nueva (no funciona en Expo Go/OTA
// sobre una app que aún no incluya el módulo).
import * as FileSystem from 'expo-file-system/legacy';
// This maintained fork keeps the original FFmpegKit API but hosts the iOS
// frameworks itself. The upstream ffmpeg-kit-react-native binaries were
// retired, which makes CocoaPods fail with a 404 during cloud builds.

const MAX_CLIP_SECONDS = 30;
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;

const quote = (value: string) => `'${value.replace(/'/g, "'\\\"'\\\"'")}'`;

export async function createStoryAudioClip(
  sourceUri: string,
  startSeconds: number,
  durationSeconds = MAX_CLIP_SECONDS,
): Promise<string> {
  // Do not load the native module while the Estados route is being evaluated.
  // An OTA can reach an older TestFlight binary which does not yet contain
  // FFmpegKit; loading it at module scope would prevent the entire route from
  // opening. It is only needed after the user explicitly picks a local audio.
  let FFmpegKit: { execute: (command: string) => Promise<any> } | undefined;
  let ReturnCode: { isSuccess: (code: unknown) => boolean } | undefined;
  try {
    ({ FFmpegKit, ReturnCode } = require('@nikhil-cephei/ffmpeg-kit-react-native'));
  } catch {
    throw new Error('Para recortar audio local, actualiza EGCHAT desde TestFlight.');
  }
  if (!FFmpegKit || !ReturnCode) {
    throw new Error('Para recortar audio local, actualiza EGCHAT desde TestFlight.');
  }
  const outputUri = `${FileSystem.cacheDirectory}story-audio-${Date.now()}.m4a`;
  const start = Math.max(0, Math.floor(startSeconds));
  const duration = Math.min(MAX_CLIP_SECONDS, Math.max(1, Math.floor(durationSeconds)));
  // AAC a 96 kbps permite un fragmento de 30 s muy por debajo de 15 MB y
  // mantiene buena calidad de voz y música en datos móviles.
  const command = `-y -ss ${start} -t ${duration} -i ${quote(sourceUri)} -vn -c:a aac -b:a 96k -movflags +faststart ${quote(outputUri)}`;
  const session = await FFmpegKit.execute(command);
  const code = await session.getReturnCode();
  if (!ReturnCode.isSuccess(code)) throw new Error('No se pudo recortar el audio');

  const info = await FileSystem.getInfoAsync(outputUri);
  if (!info.exists || info.size === 0) throw new Error('No se pudo crear el fragmento de audio');
  if (info.size > MAX_UPLOAD_BYTES) throw new Error('El fragmento supera 15 MB');
  return outputUri;
}

export const STORY_AUDIO_MAX_SECONDS = MAX_CLIP_SECONDS;
