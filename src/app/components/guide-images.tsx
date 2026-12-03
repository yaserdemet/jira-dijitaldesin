'use client';
import { useEffect, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { maxGuideImages, validateImage } from '@/lib/domain';
import type { GuideImage } from '@/lib/workflow';

type LoadUrl = (image: GuideImage) => Promise<string>;

function GuideImageView({ image, loadUrl }: { image: GuideImage; loadUrl: LoadUrl }) {
  const [url, setUrl] = useState(''), [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true, created = '';
    loadUrl(image).then(
      next => { created = next; if (active) setUrl(next); },
      () => { if (active) setFailed(true); },
    );
    return () => { active = false; if (created.startsWith('blob:')) URL.revokeObjectURL(created); };
    // Liste yenilendiğinde aynı dosya için yeni bağlantı istenmez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [image.path]);
  if (failed) return <p className="rounded-lg border p-3 text-sm text-destructive">{image.name} yüklenemedi. Sayfayı yenileyip tekrar deneyin.</p>;
  if (!url) return <p className="rounded-lg border p-3 text-sm text-muted-foreground">{image.name} yükleniyor…</p>;
  return (
    <a href={url} target="_blank" rel="noopener" className="block overflow-hidden rounded-lg border focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
      <img src={url} alt={image.name} className="h-auto w-full" />
    </a>
  );
}

export function GuideGallery({ images, loadUrl }: { images?: GuideImage[]; loadUrl: LoadUrl }) {
  if (!images?.length) return null;
  return (
    <ul className="mt-6 grid gap-3 sm:grid-cols-2">
      {images.map(image => <li key={image.path}><GuideImageView image={image} loadUrl={loadUrl} /></li>)}
    </ul>
  );
}

export function GuideImagePicker({ kept, files, disabled, onKept, onFiles }: {
  kept: GuideImage[]; files: File[]; disabled: boolean;
  onKept: (images: GuideImage[]) => void; onFiles: (files: File[]) => void;
}) {
  const [error, setError] = useState('');
  const count = kept.length + files.length;
  const rows = [
    ...kept.map(image => ({ key: image.path, name: image.name, remove: () => onKept(kept.filter(i => i !== image)) })),
    ...files.map((file, index) => ({ key: index + file.name, name: file.name, remove: () => onFiles(files.filter((_, i) => i !== index)) })),
  ];
  function add(file: File) {
    try {
      validateImage(file);
      onFiles([...files, file]);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <fieldset className="grid min-w-0 gap-2">
      <legend className="mb-1 text-sm font-medium">Görseller</legend>
      <p className="text-xs text-muted-foreground">{count}/{maxGuideImages} görsel. PNG, JPG veya WebP; görsel başına en fazla 20 MB.</p>
      {rows.length > 0 && (
        <ul className="divide-y rounded-lg border">
          {rows.map(row => (
            <li key={row.key} className="flex items-center gap-2 px-3 py-2 text-sm">
              <span className="min-w-0 flex-1 truncate">{row.name}</span>
              <Button type="button" variant="ghost" size="icon-xs" disabled={disabled} aria-label={`${row.name} görselini kaldır`} onClick={row.remove}><X /></Button>
            </li>
          ))}
        </ul>
      )}
      {count < maxGuideImages && (
        <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed px-3 py-4 text-sm text-muted-foreground transition-colors hover:border-primary hover:text-primary has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-ring/50">
          <ImagePlus className="size-4" /> Görsel ekle
          <input
            type="file" className="sr-only" disabled={disabled} accept=".png,.jpg,.jpeg,.webp"
            onChange={e => {
              const file = e.target.files?.[0];
              if (file) add(file);
              e.target.value = '';
            }}
          />
        </label>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </fieldset>
  );
}
