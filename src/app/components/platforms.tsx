'use client';
// Platform bilgileri sayfası: yalnızca süper admin. Asıl güvence veritabanındaki RLS (016).
import { useEffect, useState } from 'react';
import { Copy, Eye, EyeOff, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { type PlatformAccount, brandKey, canSeePlatforms, groupByBrand } from '@/lib/domain';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { ConfirmAction, EmptyState, type Props } from './screen-kit';
import { RowsSkeleton } from './skeletons';

export function PlatformsPage({ p }: { p: Props }) {
  if (!canSeePlatforms(p.person)) return <EmptyState>Bu sayfayı yalnızca süper admin görebilir.</EmptyState>;
  return <PlatformList p={p} />;
}

function PlatformList({ p }: { p: Props }) {
  const [entries, setEntries] = useState<PlatformAccount[] | null>(null);
  const [loadError, setLoadError] = useState('');
  // Her kayıt veya silmeden sonra artırılır; liste yeniden okunur.
  const [version, setVersion] = useState(0);
  // null: pencere kapalı. entry yoksa yeni kayıt; brand doluysa o markaya eklenir.
  const [editing, setEditing] = useState<{ entry?: PlatformAccount; brand?: string } | null>(null);
  const [search, setSearch] = useState('');
  const load = p.onLoadPlatforms;

  useEffect(() => {
    let cancelled = false;
    load().then(
      list => { if (!cancelled) { setEntries(list); setLoadError(''); } },
      (e: unknown) => { if (!cancelled) setLoadError(e instanceof Error ? e.message : 'Platform bilgileri yüklenemedi. Sayfayı yenileyin.'); },
    );
    return () => { cancelled = true; };
    // load her render'da yeniden oluşur; yalnızca sürüm değişince okunmalı.
  }, [version]);

  const reload = () => setVersion(v => v + 1);
  function open(target: { entry?: PlatformAccount; brand?: string }) {
    p.onClearError();
    setEditing(target);
  }
  function close() {
    p.onClearError();
    setEditing(null);
  }

  const query = brandKey(search);
  const shown = (entries ?? []).filter(e => [e.brand, e.username, e.url].some(v => brandKey(v).includes(query)));
  const groups = groupByBrand(shown);

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input aria-label="Marka, adres veya kullanıcı adı ara" placeholder="Marka, adres veya kullanıcı adı ara" value={search} onChange={e => setSearch(e.target.value)} className="bg-card pl-8" />
        </div>
        <Button className="ml-auto" onClick={() => open({})}><Plus /> Platform ekle</Button>
      </div>

      {loadError ? (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive">{loadError}</p>
      ) : !entries ? (
        <RowsSkeleton rows={4} label="Platformlar yükleniyor" className="rounded-xl border bg-card px-5" />
      ) : !entries.length ? (
        <EmptyState>Henüz kayıt yok. “Platform ekle” ile ilk markanın platformunu kaydet.</EmptyState>
      ) : !groups.length ? (
        <EmptyState>Aramayla eşleşen kayıt yok. Aramayı temizlemeyi dene.</EmptyState>
      ) : (
        <div className="grid gap-6">
          {groups.map(group => (
            <section key={brandKey(group.brand)} aria-label={group.brand} className="min-w-0 rounded-xl border bg-card">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-5 py-3">
                <h2 className="min-w-0 text-lg font-semibold [overflow-wrap:anywhere]">{group.brand}</h2>
                <span className="text-sm text-muted-foreground tabular-nums">{group.entries.length} kayıt</span>
                <Button variant="outline" size="sm" className="ml-auto" aria-label={`${group.brand} markasına platform ekle`} onClick={() => open({ brand: group.brand })}>
                  <Plus /> Bu markaya ekle
                </Button>
              </div>
              <div className="px-3 py-1">
                {/* Dar ekranda satırlar alt alta dizilir; yatay kaydırma olmaz. */}
                <Table className="max-md:block md:table-fixed">
                  <TableHeader className="max-md:sr-only">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="w-[34%]">Platform adresi</TableHead>
                      <TableHead className="w-[26%]">Kullanıcı adı</TableHead>
                      <TableHead className="w-[26%]">Şifre</TableHead>
                      <TableHead className="w-[14%] text-right">İşlemler</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="max-md:block">
                    {group.entries.map(entry => <PlatformRow key={entry.id} p={p} entry={entry} onEdit={() => open({ entry })} onDeleted={reload} />)}
                  </TableBody>
                </Table>
              </div>
            </section>
          ))}
        </div>
      )}

      {editing && (
        <PlatformDialog
          p={p} entry={editing.entry} brand={editing.brand} entries={entries ?? []}
          onClose={close} onSaved={() => { close(); reload(); }}
        />
      )}
    </div>
  );
}

const cell = 'whitespace-normal max-md:flex max-md:items-center max-md:gap-2 max-md:px-0 max-md:py-1';

// Masaüstünde sütun başlığı görünür; mobilde her değerin yanında adı yazar.
function MobileLabel({ children }: { children: string }) {
  return <span className="w-24 shrink-0 text-xs text-muted-foreground md:hidden">{children}</span>;
}

function PlatformRow({ p, entry, onEdit, onDeleted }: { p: Props; entry: PlatformAccount; onEdit: () => void; onDeleted: () => void }) {
  const [visible, setVisible] = useState(false);
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(''), 2500);
    return () => clearTimeout(timer);
  }, [copied]);

  // Aynı kullanıcı adı birden fazla markada olabilir; düğmeler marka ve adresle adlandırılır.
  const name = `${entry.brand} ${entry.url}`;

  async function copy(value: string, label: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label + ' kopyalandı.');
    } catch {
      setCopied('Kopyalanamadı. Elle seçip kopyalayın.');
    }
  }

  return (
    <TableRow className="max-md:block max-md:py-3">
      <TableCell className={cell}>
        <MobileLabel>Adres</MobileLabel>
        <a href={entry.url} target="_blank" rel="noopener noreferrer" className="min-w-0 rounded font-medium text-primary underline-offset-4 [overflow-wrap:anywhere] hover:underline focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {entry.url}
        </a>
      </TableCell>
      <TableCell className={cell}>
        <MobileLabel>Kullanıcı adı</MobileLabel>
        <span className="flex min-w-0 items-center gap-1">
          <span className="min-w-0 [overflow-wrap:anywhere]">{entry.username}</span>
          <Button variant="ghost" size="icon-sm" aria-label={`${name} kullanıcı adını kopyala`} title="Kopyala" onClick={() => copy(entry.username, 'Kullanıcı adı')}><Copy /></Button>
        </span>
      </TableCell>
      <TableCell className={cell}>
        <MobileLabel>Şifre</MobileLabel>
        <span className="flex min-w-0 items-center gap-1">
          <span className={cn('min-w-0 whitespace-pre-wrap [overflow-wrap:anywhere]', visible && 'font-mono')}>
            {/* Gizliyken nokta sayısı sabit: şifrenin uzunluğu belli olmasın. */}
            {visible ? entry.password : <><span aria-hidden="true">••••••••</span><span className="sr-only">Gizli</span></>}
          </span>
          <Button variant="ghost" size="icon-sm" aria-label={`${name} şifresini ${visible ? 'gizle' : 'göster'}`} title={visible ? 'Gizle' : 'Göster'} onClick={() => setVisible(v => !v)}>
            {visible ? <EyeOff /> : <Eye />}
          </Button>
          <Button variant="ghost" size="icon-sm" aria-label={`${name} şifresini kopyala`} title="Kopyala" onClick={() => copy(entry.password, 'Şifre')}><Copy /></Button>
        </span>
        <span role="status" className="block text-xs text-muted-foreground">{copied}</span>
      </TableCell>
      <TableCell className={cn(cell, 'md:text-right')}>
        <Button variant="ghost" size="icon-sm" aria-label={`${name} kaydını düzenle`} title="Düzenle" onClick={onEdit}><Pencil /></Button>
        <ConfirmAction
          destructive
          title="Platform bilgisi silinsin mi?"
          description={`${name} (${entry.username}) kaydı kalıcı olarak silinecek. Bu işlem geri alınamaz.`}
          confirmLabel="Kalıcı olarak sil"
          onConfirm={async () => { if (await p.onDeletePlatform(entry)) onDeleted(); }}
          trigger={<Button variant="ghost" size="icon-sm" className="text-destructive hover:bg-destructive/8 hover:text-destructive" aria-label={`${name} kaydını sil`} title="Sil" disabled={p.busy}><Trash2 /></Button>}
        />
      </TableCell>
    </TableRow>
  );
}

function PlatformDialog({ p, entry, brand: presetBrand, entries, onClose, onSaved }: {
  p: Props; entry?: PlatformAccount; brand?: string; entries: PlatformAccount[]; onClose: () => void; onSaved: () => void;
}) {
  // Pencere açıldığı andaki sürüm saklanır; başkasının sonradan yaptığı değişikliğin üzerine yazılmaz.
  const [original] = useState(entry);
  const [brand, setBrand] = useState(entry?.brand ?? presetBrand ?? '');
  const [url, setUrl] = useState(entry?.url ?? '');
  const [username, setUsername] = useState(entry?.username ?? '');
  const [password, setPassword] = useState(entry?.password ?? '');
  const [visible, setVisible] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    // Kayıtlı bir markanın adı farklı harflerle yazıldıysa mevcut yazım kullanılır.
    const known = entries.find(x => x.id !== original?.id && brandKey(x.brand) === brandKey(brand));
    if (await p.onSavePlatform({ brand: known?.brand ?? brand, url, username, password }, original)) onSaved();
  }

  return (
    <Dialog open onOpenChange={o => { if (!o && !p.busy) onClose(); }}>
      {/* Dışarı yanlışlıkla tıklamak yazılanları silmesin. */}
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md" onInteractOutside={e => e.preventDefault()}>
        <form className="grid gap-4" onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{original ? 'Platform bilgisini düzenle' : 'Platform ekle'}</DialogTitle>
            <DialogDescription>Bu bilgileri yalnızca süper admin görebilir.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-2">
            <Label htmlFor="platform-brand">Marka</Label>
            <Input id="platform-brand" required maxLength={100} autoComplete="off" placeholder="Marka adı" value={brand} onChange={e => setBrand(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="platform-url">Platform adresi</Label>
            <Input id="platform-url" required maxLength={500} inputMode="url" autoComplete="off" placeholder="https://panel.ornek.com" value={url} onChange={e => setUrl(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="platform-username">Kullanıcı adı</Label>
            <Input id="platform-username" required maxLength={200} autoComplete="off" value={username} onChange={e => setUsername(e.target.value)} />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="platform-password">Şifre</Label>
            <div className="flex gap-2">
              {/* new-password: tarayıcı buraya uygulamanın kendi giriş şifresini doldurmasın. */}
              <Input id="platform-password" required maxLength={500} type={visible ? 'text' : 'password'} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} />
              <Button type="button" variant="outline" size="icon" aria-label={visible ? 'Şifreyi gizle' : 'Şifreyi göster'} aria-pressed={visible} onClick={() => setVisible(v => !v)}>
                {visible ? <EyeOff /> : <Eye />}
              </Button>
            </div>
          </div>
          {p.error && <p role="alert" className="text-sm text-destructive">{p.error}</p>}
          <DialogFooter>
            <Button type="button" variant="ghost" disabled={p.busy} onClick={onClose}>Vazgeç</Button>
            <Button type="submit" disabled={p.busy}>{original ? 'Değişiklikleri kaydet' : 'Platformu kaydet'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
