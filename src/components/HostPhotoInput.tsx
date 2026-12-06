import { useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
export function HostPhotoInput({ label, files, onChange, multiple = false }: { label: string; files: File[]; onChange: (files: File[]) => void; multiple?: boolean }) {
  const gallery = useRef<HTMLInputElement>(null);
  const camera = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<string[]>([]);
  useEffect(() => { const urls = files.map(file => URL.createObjectURL(file)); setPreviews(urls); return () => urls.forEach(url => URL.revokeObjectURL(url)); }, [files]);
  const pick = (list: FileList | null) => { if (list) onChange(multiple ? [...files, ...Array.from(list)].slice(0, 6) : Array.from(list).slice(0, 1)); };
  return <fieldset className="space-y-3"><legend className="mb-2 text-sm font-medium">{label}</legend>
    <input ref={gallery} className="hidden" type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} aria-label={label} onChange={e => { pick(e.target.files); e.target.value = ''; }} />
    <input ref={camera} className="hidden" type="file" accept="image/jpeg,image/png,image/webp" capture="environment" aria-label={`Camera: ${label}`} onChange={e => { pick(e.target.files); e.target.value = ''; }} />
    <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={() => gallery.current?.click()}><ImagePlus />Choose photos</Button><Button type="button" variant="outline" onClick={() => camera.current?.click()}><Camera />Take photo</Button></div>
    {previews.length > 0 && <div className="grid grid-cols-3 gap-2">{previews.map((url, index) => <div key={url} className="relative aspect-square overflow-hidden rounded-lg border border-border"><img src={url} alt={`${label} ${index + 1}`} className="h-full w-full object-cover" /><Button type="button" size="icon" variant="secondary" className="absolute right-1 top-1 size-7" aria-label={`Remove ${label} ${index + 1}`} onClick={() => onChange(files.filter((_, i) => i !== index))}><X className="size-4" /></Button></div>)}</div>}
  </fieldset>;
}