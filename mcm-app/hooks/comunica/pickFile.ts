// Elegir un archivo para subir (plan 09, `fotos-documentos` = sí): hacer una
// foto, elegirla de la galería o elegir un archivo. Devuelve lo elegido sin
// recortar (el plugin dejaba las fotos de los títulos en cuadrado; en el móvil
// las fotos salen en JPEG y a un tamaño que se puede leer), o `null` si se
// cancela. Comprobarlo y subirlo es de `useDocumentUpload`.

import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { localFileSize } from '@/services/comunica/localFiles';
import type { FileSource } from '@/components/comunica/comun/form/SourceSheet';

export interface PickedFile {
  uri: string;
  name: string | null;
  mimeType: string | null;
  size: number | null;
  /** En web, el `File` del navegador. */
  blob?: Blob;
}

export class PickerPermissionError extends Error {
  constructor() {
    super('Sin permiso para la cámara');
    this.name = 'PickerPermissionError';
  }
}

const IMAGE_OPTIONS: ImagePicker.ImagePickerOptions = {
  mediaTypes: ['images'],
  allowsEditing: false,
  // JPEG y no HEIC: en iOS, la representación «compatible».
  quality: 0.85,
  preferredAssetRepresentationMode:
    ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
  exif: false,
};

/** Los tipos que ofrece «Elegir un archivo» por defecto (certificados, plan 09). Un documento (plan 16) los admite todos y se comprueba después. */
export const CERTIFICATE_TYPES = ['application/pdf', 'image/jpeg', 'image/png'];
export const ANY_FILE = ['*/*'];

/** El ancho máximo (px) de la foto de un documento: un A4 se lee bien y el JPEG cabe en los 4 MB. No los 800 de la foto de perfil. */
const DOCUMENT_PHOTO_MAX_WIDTH = 2000;

export async function pickFile(
  source: FileSource,
  types: string[] = CERTIFICATE_TYPES,
): Promise<PickedFile | null> {
  if (source === 'file') {
    const r = await DocumentPicker.getDocumentAsync({
      type: types,
      copyToCacheDirectory: true,
      multiple: false,
      base64: false,
    });
    const a = r.canceled ? null : r.assets[0];
    return a
      ? {
          uri: a.uri,
          name: a.name ?? null,
          mimeType: a.mimeType ?? null,
          size: a.size ?? a.file?.size ?? null,
          blob: Platform.OS === 'web' ? a.file : undefined,
        }
      : null;
  }
  if (source === 'camera' && Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new PickerPermissionError();
  }
  const r =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(IMAGE_OPTIONS)
      : await ImagePicker.launchImageLibraryAsync(IMAGE_OPTIONS);
  const a = r.canceled ? null : r.assets[0];
  if (!a) return null;
  // En el móvil se recodifica a JPEG (un HEIC no vale como certificado) y se reduce lo justo para no pasar de 4 MB. En web no se toca.
  if (Platform.OS !== 'web') {
    try {
      const out = await ImageManipulator.manipulateAsync(
        a.uri,
        a.width > DOCUMENT_PHOTO_MAX_WIDTH
          ? [{ resize: { width: DOCUMENT_PHOTO_MAX_WIDTH } }]
          : [],
        { compress: PHOTO_COMPRESS, format: ImageManipulator.SaveFormat.JPEG },
      );
      return {
        uri: out.uri,
        name: 'foto.jpg',
        mimeType: 'image/jpeg',
        size: localFileSize(out.uri),
      };
    } catch {
      // Si no se puede reducir, se sigue con lo elegido: el tope de 4 MB lo comprueba quien llama.
    }
  }
  return {
    uri: a.uri,
    name: a.fileName ?? null,
    mimeType: a.mimeType ?? null,
    size: a.fileSize ?? a.file?.size ?? null,
    blob: Platform.OS === 'web' ? a.file : undefined,
  };
}

/**
 * Elegir la FOTO DE PERFIL (plan 12): de la cámara o de la galería, con el recorte CUADRADO del propio selector (`allowsEditing` y
 * `aspect: [1, 1]`; en iOS el marco ya es siempre un cuadrado). El selector no deja fijar el tamaño en píxeles, solo la calidad de
 * compresión: la pone quien llama (`photoQuality`, que baja si la foto se pasa de 4 MB). En web el selector no recorta (el navegador no
 * tiene editor): sube lo elegido tal cual.
 */
/** El lado máximo (px) de la foto de perfil y la compresión del JPEG final. */
export const PHOTO_MAX_SIDE = 800;
const PHOTO_COMPRESS = 0.85;

export async function pickPhoto(
  source: Extract<FileSource, 'camera' | 'library'>,
  quality: number,
): Promise<PickedFile | null> {
  const options: ImagePicker.ImagePickerOptions = {
    ...IMAGE_OPTIONS,
    allowsEditing: true,
    aspect: [1, 1],
    quality,
  };
  if (source === 'camera' && Platform.OS !== 'web') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new PickerPermissionError();
  }
  const r =
    source === 'camera'
      ? await ImagePicker.launchCameraAsync(options)
      : await ImagePicker.launchImageLibraryAsync(options);
  const a = r.canceled ? null : r.assets[0];
  if (!a) return null;
  // En el móvil se reduce a 800×800 como mucho y se recodifica a JPEG (un PNG o un HEIC también acaban así): la foto de perfil pesa unos cientos
  // de KB y nunca se acerca a los 4 MB del servidor. En web no hay recorte ni se toca.
  if (Platform.OS !== 'web') {
    try {
      const out = await ImageManipulator.manipulateAsync(
        a.uri,
        a.width > PHOTO_MAX_SIDE ? [{ resize: { width: PHOTO_MAX_SIDE } }] : [],
        { compress: PHOTO_COMPRESS, format: ImageManipulator.SaveFormat.JPEG },
      );
      return {
        uri: out.uri,
        name: 'foto.jpg',
        mimeType: 'image/jpeg',
        size: localFileSize(out.uri),
      };
    } catch {
      // Si no se puede reducir, se sigue con lo elegido: el tope de 4 MB lo comprueba quien llama.
    }
  }
  return {
    uri: a.uri,
    name: a.fileName ?? null,
    mimeType: a.mimeType ?? null,
    size: a.fileSize ?? a.file?.size ?? null,
    blob: Platform.OS === 'web' ? a.file : undefined,
  };
}
