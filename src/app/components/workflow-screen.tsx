'use client';
import { useEffect, useState } from 'react';
import { Archive, ArrowLeft, Bell, BookOpen, Check, Compass, Download, FolderOpen, LoaderCircle, LogOut, Menu, Palette, Pencil, Plus, Search, Settings, Trash2, Wrench } from 'lucide-react';
import { type Task, assigneesOf, canAssignCategory, canEditGuide, canSeePlatforms, reportCsv } from '@/lib/domain';
import { type Guide, type GuideCategory, type Notice, type WorkflowState, categoryLabels, guideCategories, guideCategory, workflowState, workflowStates } from '@/lib/workflow';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import { useDebouncedValue } from '@/lib/use-debounced-value';
import { GuideGallery, GuideImagePicker } from './guide-images';
import { DetailSkeleton, GuideArticleSkeleton, GuideGridSkeleton, ListingSkeleton, NoticeListSkeleton, RowsSkeleton, TeamSkeleton, TimelineSkeleton } from './skeletons';
import { Skeleton } from '@/components/ui/skeleton';
import { Board, StateRail, TaskList } from './board';
import { UserAvatar } from './user-avatar';
import { ConfirmAction, EmptyState, Panel, type Props, formatDate, paths } from './screen-kit';
import { PlatformsPage } from './platforms';
import { TaskDetail } from './task-detail';
import { ThemeSettingsPage, ThemeToggle, useThemeSync } from './theme-settings';
import { forgetTours, startTour, useFirstVisitTour } from './tour';

export type { Props } from './screen-kit';

const nav: [string, string][] = [['/', 'Ana sayfa'], ['/islerim', 'İşlerim'], ['/actiklarim', 'Açtıklarım'], ['/raporlar', 'Raporlar'], ['/ekip', 'Ekip'], ['/nasil-yapilir', 'Nasıl yapılır']];

// Ana sayfadaki bölüm ikonları satırın üzerine gelince (veya klavyeyle odaklanınca) kendine özgü hareket eder.
// motion-safe: hareketi azaltmayı seçen kullanıcılarda ikon yerinde kalır.
const iconMotion = 'transition-transform duration-300 ease-out';
const departments = [
  { slug: 'teknik', title: 'Teknik Destek', desc: 'Site, sunucu, alan adı ve hata bildirimleri.', Icon: Wrench, motion: 'motion-safe:group-hover:-rotate-45 motion-safe:group-focus-within:-rotate-45' },
  { slug: 'grafik', title: 'Grafik Tasarım', desc: 'Banner, sosyal medya, katalog ve revizeler.', Icon: Palette, motion: 'motion-safe:group-hover:rotate-12 motion-safe:group-hover:scale-115 motion-safe:group-focus-within:rotate-12 motion-safe:group-focus-within:scale-115' },
  { slug: 'diger', title: 'Diğer Talepler', desc: 'Ekip içi bilgi, onay ve koordinasyon işleri.', Icon: FolderOpen, motion: 'motion-safe:group-hover:-translate-y-1 motion-safe:group-focus-within:-translate-y-1' },
] as const;

const subtitles: Record<string, string> = {
  '/islerim': 'Sana atanan işler.',
  '/actiklarim': 'Senin açtığın talepler.',
  '/talepler': 'Ekibin bütün açık işleri.',
  '/arsiv': 'Tamamlanan ve iptal edilen işler burada saklanır. Geri almak için işi açıp “Arşivden çıkar”a bas.',
  '/raporlar': 'Tarih aralığı seç, özeti gör, CSV olarak indir. Arşivdeki işler de dahildir.',
  '/ekip': 'Ekipteki herkes ve bölüm sorumlulukları.',
  '/kayitlar': 'Talep, yorum, dosya ve kullanıcı işlemlerinin kaydı.',
  '/bildirimler': 'Sana yazılan yorumlar ve atamalar.',
  '/nasil-yapilir': 'Ekibin yazdığı adım adım rehberler.',
  '/platformlar': 'Markaların platform giriş bilgileri. Bu sayfayı yalnızca süper admin görür.',
  '/ayarlar': 'Görünümü kendine göre ayarla. Değişiklikler hemen uygulanır.',
};

export default function WorkflowScreen(p: Props) {
  const [route, setRoute] = useState('/'), [search, setSearch] = useState(''), [filter, setFilter] = useState('Tümü'), [layout, setLayout] = useState('board'), [priority, setPriority] = useState('Tümü'), [from, setFrom] = useState(''), [to, setTo] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [addingGuide, setAddingGuide] = useState(false);
  const [editingGuide, setEditingGuide] = useState<string | null>(null);
  // Sekme burada tutulur; bir rehberden listeye dönünce aynı sekme açık kalır.
  const [guideTab, setGuideTab] = useState<GuideCategory | 'Tümü'>('Tümü');
  const [guideSearch, setGuideSearch] = useState('');
  const debouncedGuideSearch = useDebouncedValue(guideSearch, 300);
  // Üst menüden tema değişince Ayarlar sayfası (açıksa) kayıtlı seçimi yeniden okusun.
  const [themeVersion, setThemeVersion] = useState(0);
  useThemeSync();
  useEffect(() => { const read = () => setRoute(window.location.pathname); read(); window.addEventListener('popstate', read); return () => window.removeEventListener('popstate', read); }, []);
  // Deneme modunda kullanıcı değiştirmek turu yeniden açmasın diye tek anahtar kullanılır.
  const tourUser = p.demo ? 'demo' : p.person.id;
  const firstName = p.person.name.split(' ')[0];
  // Yeni kullanıcı ana sayfaya ve ayarlara ilk geldiğinde tanıtım turu kendiliğinden açılır.
  useFirstVisitTour('ana', tourUser, route === '/', firstName);
  useFirstVisitTour('ayarlar', tourUser, route === '/ayarlar');
  function replayTour() {
    // Ayarlar ve yeni talep turları, o ekranlar bir sonraki açılışında yeniden gösterilir.
    forgetTours(['ayarlar', 'talep'], tourUser);
    go('/');
    // Menü kapanıp ana sayfa çizildikten sonra başlat.
    setTimeout(() => startTour('ana', tourUser, firstName), 300);
  }
  function go(path: string) { window.history.pushState(null, '', path); setRoute(new URL(path, window.location.origin).pathname); setSearch(''); setFilter('Tümü'); setPriority('Tümü'); setMenuOpen(false); setEditingGuide(null); setAddingGuide(false); window.scrollTo({ top: 0 }); }
  useEffect(() => { const id = new URLSearchParams(location.search).get('yorum'); if (id) { const timer = setTimeout(() => { const el = document.getElementById('yorum-' + id); el?.classList.add('wf-highlight'); el?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 150); return () => clearTimeout(timer); } }, [route, p.data.messages.length]);
  const taskPath = (t: Task) => '/talep/' + t.id;
  const notices = p.notices.filter(n => n.recipient_id === p.person.id).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const unread = notices.filter(n => !n.read_at);
  // Profil rozetindeki sayı: bana atanmış, arşivde olmayan ve henüz başlanmamış (Bekliyor) işler.
  const waiting = p.data.tasks.filter(t => assigneesOf(t).includes(p.person.id) && !t.archived_at && workflowState(t) === 'Bekliyor').length;
  async function openNotice(n: Notice) { if (await p.onRead([n.id])) { go('/talep/' + n.task_id + (n.message_id ? '?yorum=' + n.message_id : '')); if (n.message_id) setTimeout(() => document.getElementById('yorum-' + n.message_id)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 200); } }
  const category = paths[route.split('/')[2]];
  const selected = p.data.tasks.find(t => route === '/talep/' + t.id);
  const guide = p.guides.find(g => route === '/rehber/' + g.id);
  // Yeni talep penceresi açıkken (/yeni) arkada ana sayfa görünür.
  const home = route === '/' || route === '/yeni', reports = route === '/raporlar', team = route === '/ekip', logs = route === '/kayitlar', notifications = route === '/bildirimler', guides = route === '/nasil-yapilir';
  const mine = route === '/islerim', created = route === '/actiklarim', archive = route === '/arsiv', settingsPage = route === '/ayarlar', platforms = route === '/platformlar';
  const listing = !!category || mine || created || archive || route === '/talepler' || reports;
  // Raporlar arşivi de kapsar; arşiv sayfası yalnızca arşivi, diğer ekranlar yalnızca açık panoyu gösterir.
  const inScope = (t: Task) => (!category || t.category === category) && (!mine || assigneesOf(t).includes(p.person.id)) && (!created || t.creator_id === p.person.id) && (reports || (archive ? !!t.archived_at : !t.archived_at));
  const tasks = p.data.tasks.filter(t => inScope(t) && (filter === 'Tümü' || workflowState(t) === filter) && (priority === 'Tümü' || t.priority === priority) && (`${t.title} ${t.brand} ${t.number}`.toLocaleLowerCase('tr').includes(search.toLocaleLowerCase('tr'))) && (!reports || ((!from || t.created_at.slice(0, 10) >= from) && (!to || t.created_at.slice(0, 10) <= to))));
  const titles: Record<string, string> = { '/islerim': 'İşlerim', '/actiklarim': 'Açtıklarım', '/arsiv': 'Arşiv', '/talepler': 'Tüm talepler', '/raporlar': 'Raporlar', '/ekip': 'Ekip', '/kayitlar': 'Denetim kayıtları', '/bildirimler': 'Bildirimler', '/nasil-yapilir': 'Nasıl yapılır', '/ayarlar': 'Ayarlar', '/platformlar': 'Platformlar' };
  const guideQuery = debouncedGuideSearch.trim().toLocaleLowerCase('tr');
  const shownGuides = p.guides.filter(g => (guideTab === 'Tümü' || guideCategory(g) === guideTab) && (!guideQuery || `${g.title} ${g.body}`.toLocaleLowerCase('tr').includes(guideQuery)));
  const events = [...p.data.events, ...p.data.tasks.filter(t => !p.data.events.some(e => e.task_id === t.id && e.action === 'Talep oluşturuldu')).map(t => ({ id: 'created-' + t.id, task_id: t.id, actor_id: t.creator_id, action: 'Talep oluşturuldu', details: t.title, created_at: t.created_at }))].sort((a, b) => b.created_at.localeCompare(a.created_at));
  function saveCsv() { const url = URL.createObjectURL(new Blob([reportCsv(tasks, p.data.profiles)], { type: 'text/csv;charset=utf-8' })); const a = document.createElement('a'); a.href = url; a.download = 'akis-rapor.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }

  const counts = Object.fromEntries(workflowStates.map(s => [s, p.data.tasks.filter(t => inScope(t) && workflowState(t) === s).length])) as Record<WorkflowState, number>;
  const archivedCount = p.data.tasks.filter(t => t.archived_at && (!category || t.category === category) && (!mine || assigneesOf(t).includes(p.person.id)) && (!created || t.creator_id === p.person.id)).length;
  // Talep/rehber verisi gelmeden bu adresler "bulunamadı" gibi görünmesin.
  const pending = p.loading && (route.startsWith('/talep/') || route.startsWith('/rehber/'));
  const title = selected ? selected.title : guide ? guide.title : category ? categoryLabels[category] : titles[route] ?? (pending ? '' : 'Sayfa bulunamadı');
  const subtitle = selected ? `#${selected.number}, ${selected.brand}` : category ? departments.find(d => paths[d.slug] === category)?.desc : subtitles[route];

  const noticeRow = (n: Notice) => (
    <li key={n.id}>
      <button
        type="button" onClick={() => openNotice(n)}
        className="flex w-full items-start gap-3 rounded-lg px-3 py-3 text-left transition-colors hover:bg-muted/70 focus-visible:bg-muted/70 focus-visible:outline-none"
      >
        <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read_at ? 'bg-transparent' : 'bg-primary')} />
        <span className="min-w-0 flex-1">
          <span className={cn('block text-sm', !n.read_at && 'font-semibold')}>{n.body}</span>
          <span className="mt-0.5 block truncate text-xs text-muted-foreground">
            {p.data.tasks.find(t => t.id === n.task_id)?.title ?? 'Talep'}, {formatDate(n.created_at)}
          </span>
        </span>
      </button>
    </li>
  );

  const links: [string, string][] = canSeePlatforms(p.person) ? [...nav, ['/platformlar', 'Platformlar']] : nav;
  // Fazladan bağlantısı olan menü 768px'e sığmaz; o durumda açılır menü 860px'e kadar kalır.
  const wideMenu = links.length > nav.length;

  const navLinks = (vertical: boolean) => links.map(([path, label]) => {
    // Tek bir rehber açıkken de “Nasıl yapılır” seçili görünsün.
    const active = route === path || (path === '/nasil-yapilir' && route.startsWith('/rehber/'));
    return (
      <a
        key={path} href={path} aria-current={active ? 'page' : undefined}
        onClick={e => { e.preventDefault(); go(path); }}
        className={cn(
          'text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
          vertical
            ? cn('rounded-md px-3 py-2', active ? 'bg-accent text-accent-foreground' : 'text-muted-foreground hover:bg-muted')
            : cn('flex h-full items-center border-b-2 px-1', active ? 'border-primary text-foreground' : 'border-transparent text-muted-foreground hover:text-foreground'),
        )}
      >
        {label}
      </a>
    );
  });

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-30 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-[1360px] items-center gap-6 px-4 sm:px-6 md:gap-4 lg:gap-6">
          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="ghost" size="icon" className={cn('-ml-2', wideMenu ? 'min-[860px]:hidden' : 'md:hidden')} aria-label="Menüyü aç" data-tour="menu-mobil"><Menu /></Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-4">
              <SheetTitle className="mb-4">Menü</SheetTitle>
              <nav className="flex flex-col gap-1">{navLinks(true)}</nav>
            </SheetContent>
          </Sheet>
          <a href="/" onClick={e => { e.preventDefault(); go('/'); }} className="shrink-0 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 rounded">
            <img src="/logo.svg" alt="dijitaldesin" className="h-11 w-auto dark:invert" />
          </a>
          <nav className={cn('hidden h-full items-stretch gap-3 lg:gap-5', wideMenu ? 'min-[860px]:flex' : 'md:flex')} aria-label="Ana menü" data-tour="menu">{navLinks(false)}</nav>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle onToggle={() => setThemeVersion(v => v + 1)} />
            <Button variant="ghost" size="icon" aria-label="Ayarlar" data-tour="ayarlar" aria-current={settingsPage ? 'page' : undefined} className={cn(settingsPage && 'bg-accent text-accent-foreground')} onClick={() => go('/ayarlar')}>
              <Settings />
            </Button>
            <Button variant="ghost" size="icon" className="relative" data-tour="bildirimler" aria-label={`Bildirimler, ${unread.length} okunmamış`} onClick={() => go('/bildirimler')}>
              <Bell />
              {unread.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 flex min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] leading-4 font-semibold text-white">{unread.length}</span>
              )}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button" data-tour="hesap"
                  className="relative rounded-full focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  aria-label={waiting ? `Hesap menüsü, seni bekleyen ${waiting} iş var` : 'Hesap menüsü'}
                  title={waiting ? `Seni bekleyen ${waiting} iş var` : undefined}
                >
                  <UserAvatar user={p.person} />
                  {waiting > 0 && (
                    <span className="absolute -top-1 -right-1 flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] leading-4 font-semibold text-primary-foreground ring-2 ring-background">
                      {waiting}
                    </span>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <span className="block font-semibold">{p.person.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">{p.person.email}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => go('/ayarlar')}><Settings /> Ayarlar</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => p.onPassword(p.person)}>Şifremi değiştir</DropdownMenuItem>
                <DropdownMenuItem onSelect={replayTour}><Compass /> Tanıtım turu</DropdownMenuItem>
                <DropdownMenuItem onSelect={p.onLogout}><LogOut /> Çıkış yap</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] px-4 pt-6 pb-16 sm:px-6">
        {p.demo && (
          <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-[var(--prio-high-line)] bg-[var(--prio-high-bg)] px-3 py-2 text-sm text-[var(--prio-high-ink)]">
            Örnek çalışma alanındasın. Veriler yalnızca bu tarayıcıda saklanır.
            <Select value={p.person.id} onValueChange={v => p.onUser(p.data.profiles.find(u => u.id === v)!)}>
              <SelectTrigger aria-label="Deneme kullanıcısı" size="sm" className="ml-auto w-44 bg-card"><SelectValue /></SelectTrigger>
              <SelectContent>{p.data.profiles.filter(u => u.active).map(u => <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent>
            </Select>
          </div>
        )}
        {p.error && <div className="mb-6 rounded-lg border border-destructive/30 bg-destructive/8 px-4 py-3 text-sm text-destructive" role="alert">{p.error}</div>}

        {home ? (
          <Home p={p} go={go} unread={unread} noticeRow={noticeRow} events={events} firstName={firstName} />
        ) : (
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              {selected ? (
                <Button
                  variant="ghost" size="sm" className="mb-2 -ml-2 text-muted-foreground"
                  onClick={() => go(selected.archived_at ? '/arsiv' : '/alan/' + (Object.keys(paths).find(k => paths[k] === selected.category) ?? 'diger'))}
                >
                  <ArrowLeft /> {selected.archived_at ? 'Arşive dön' : `${categoryLabels[selected.category]} panosu`}
                </Button>
              ) : (
                <Button variant="ghost" size="sm" className="mb-2 -ml-2 text-muted-foreground" onClick={() => go('/')}><ArrowLeft /> Ana sayfa</Button>
              )}
              {pending ? <Skeleton className="h-10 w-64 max-w-full" /> : <h1 className="text-3xl font-semibold tracking-tight [overflow-wrap:anywhere] sm:text-4xl">{title}</h1>}
              {subtitle && <p className="mt-2 max-w-[70ch] text-muted-foreground">{subtitle}</p>}
            </div>
            {!selected && !guide && listing && (
              <Button size="lg" onClick={() => p.onCreate(category ?? 'Teknik İşlemler')}><Plus /> Yeni talep</Button>
            )}
            {guides && <Button size="lg" onClick={() => setAddingGuide(true)}><Plus /> Yeni döküman ekle</Button>}
          </div>
        )}

        {listing && p.loading && <ListingSkeleton board={layout === 'board' && !archive} />}

        {listing && !p.loading && (
          <>
            {reports && (
              <div className="mb-6 flex flex-wrap items-end gap-4 rounded-xl border bg-card p-4">
                <div className="grid gap-1.5"><Label htmlFor="from">Başlangıç</Label><Input id="from" type="date" value={from} onChange={e => setFrom(e.target.value)} className="w-40" /></div>
                <div className="grid gap-1.5"><Label htmlFor="to">Bitiş</Label><Input id="to" type="date" value={to} onChange={e => setTo(e.target.value)} className="w-40" /></div>
                <Button variant="outline" onClick={saveCsv}><Download /> Raporu indir</Button>
                <dl className="ml-auto flex gap-6 text-sm">
                  <div><dt className="text-xs text-muted-foreground">Talep</dt><dd className="font-semibold tabular-nums">{tasks.length}</dd></div>
                  <div><dt className="text-xs text-muted-foreground">Revize</dt><dd className="font-semibold tabular-nums">{tasks.reduce((n, t) => n + t.revision_count, 0)}</dd></div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Ortalama tamamlanma</dt>
                    <dd className="font-semibold tabular-nums">{(() => { const done = tasks.filter(t => t.completed_at); return done.length ? (done.reduce((n, t) => n + (Date.parse(t.completed_at!) - Date.parse(t.created_at)) / 86400000, 0) / done.length).toFixed(1) + ' gün' : 'Henüz yok'; })()}</dd>
                  </div>
                </dl>
              </div>
            )}
            {!archive && <StateRail counts={counts} filter={filter} onFilter={setFilter} />}
            <div className="mb-4 flex flex-wrap items-center gap-2">
              <div className="relative min-w-0 flex-1 sm:max-w-sm">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input aria-label="Talep ara" placeholder="Başlık, müşteri veya numara ara" value={search} onChange={e => setSearch(e.target.value)} className="bg-card pl-8" />
              </div>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger aria-label="Önceliğe göre filtrele" className="w-40 bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="Tümü">Tüm öncelikler</SelectItem>
                  <SelectItem value="Normal">Normal</SelectItem>
                  <SelectItem value="Yüksek">Yüksek</SelectItem>
                  <SelectItem value="Acil">Acil</SelectItem>
                </SelectContent>
              </Select>
              {!archive && (
                <div className="ml-auto inline-flex rounded-lg bg-secondary p-0.5" role="group" aria-label="Görünüm">
                  {[['board', 'Pano'], ['list', 'Liste']].map(([key, label]) => (
                    <button
                      key={key} type="button" aria-pressed={layout === key} onClick={() => setLayout(key)}
                      className={cn('rounded-md px-3 py-1 text-sm font-medium focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50', layout === key ? 'bg-card shadow-[0_0_0_1px_var(--border)]' : 'text-muted-foreground hover:text-foreground')}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {!archive && layout === 'board' && tasks.length > 0 && (
              <p className="mb-3 text-xs text-muted-foreground">Kartı başka sütuna sürükleyerek durumunu değiştir. Ayrıntılar için karta tıkla.</p>
            )}
            {!tasks.length
              ? <EmptyState>{archive ? 'Arşiv boş.' : search || priority !== 'Tümü' || filter !== 'Tümü' ? 'Bu filtrelerle eşleşen talep yok. Filtreleri temizlemeyi dene.' : 'Burada henüz talep yok. “Yeni talep” ile ilkini aç.'}</EmptyState>
              : layout === 'board' && !archive ? <Board tasks={tasks} p={p} open={t => go(taskPath(t))} doneByDay={mine || reports || !!category} showCreator={mine} /> : <TaskList tasks={tasks} profiles={p.data.profiles} open={task => go(taskPath(task))} showCreator={mine} />}
            {!archive && !reports && (
              <Button variant="ghost" className="mt-6 -ml-2 text-muted-foreground" onClick={() => go('/arsiv')}><Archive /> Arşivi aç ({archivedCount})</Button>
            )}
          </>
        )}

        {selected && <TaskDetail task={selected} p={p} go={go} />}
        {p.loading && route.startsWith('/talep/') && <DetailSkeleton />}

        {notifications && (
          <Panel
            className="max-w-3xl p-2"
            action={
              <div className="mt-2 mr-2 flex gap-1">
                <Button variant="ghost" size="sm" disabled={p.busy || !unread.length} onClick={() => p.onRead(unread.map(n => n.id))}><Check /> Tümünü okundu işaretle</Button>
                <ConfirmAction
                  destructive
                  title="Bütün bildirimler silinsin mi?"
                  description="Bütün bildirimlerin kalıcı olarak silinecek. Bu işlem geri alınamaz."
                  confirmLabel="Hepsini sil"
                  onConfirm={() => p.onClearNotices()}
                  trigger={<Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive" disabled={p.busy || !notices.length}><Trash2 /> Tümünü sil</Button>}
                />
              </div>
            }
          >
            {p.loading ? <NoticeListSkeleton /> : notices.length ? <ul>{notices.map(noticeRow)}</ul> : <p className="px-3 py-8 text-center text-sm text-muted-foreground">Henüz bildirim yok. Biri sana yorum yazınca ya da iş atayınca burada görünür.</p>}
          </Panel>
        )}

        {guides && (
          <>
            <div className="relative min-w-0 sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input aria-label="Rehber ara" placeholder="Başlık veya açıklamada ara" value={guideSearch} onChange={e => setGuideSearch(e.target.value)} className="bg-card pl-8" />
            </div>
            <Tabs value={guideTab} onValueChange={v => setGuideTab(v as GuideCategory | 'Tümü')} className="min-w-0 content-start gap-4">
              <TabsList aria-label="Rehber bölümleri" className="max-w-full flex-wrap group-data-horizontal/tabs:h-auto">
                {(['Tümü', ...guideCategories] as const).map(name => (
                  <TabsTrigger
                    key={name} value={name}
                    // Seçili sekme ana renkle dolar; yalnızca renge bağlı kalmasın diye yazı da kalınlaşır.
                    className="h-8 px-3 data-active:bg-primary data-active:font-semibold data-active:text-primary-foreground dark:data-active:bg-primary dark:data-active:text-primary-foreground"
                  >
                    {name}
                    <span className="text-xs tabular-nums">{p.guides.filter(g => name === 'Tümü' || guideCategory(g) === name).length}</span>
                  </TabsTrigger>
                ))}
              </TabsList>
              <TabsContent value={guideTab} className="grid flex-none content-start gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {p.loading && <div className="col-span-full"><GuideGridSkeleton /></div>}
              {!p.loading && shownGuides.map(g => (
                <button
                  key={g.id} type="button" onClick={() => go('/rehber/' + g.id)}
                  className="rounded-xl border bg-card p-5 text-left transition-colors hover:border-foreground/25 focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <BookOpen className="size-5 text-primary" />
                  <h2 className="mt-3 text-lg font-semibold">{g.title}</h2>
                  <p className="mt-1 line-clamp-3 text-sm text-muted-foreground">{g.body}</p>
                  <p className="mt-3 text-xs text-muted-foreground">{p.data.profiles.find(u => u.id === g.author_id)?.name ?? 'Bilinmeyen kullanıcı'}, {formatDate(g.created_at)}</p>
                </button>
              ))}
              {!p.loading && !shownGuides.length && <div className="col-span-full"><EmptyState>{guideQuery ? 'Aramanla eşleşen rehber yok.' : <>{guideTab === 'Tümü' ? 'Henüz rehber yok.' : 'Bu bölümde henüz rehber yok.'} “Yeni döküman ekle” ile ilkini aç.</>}</EmptyState></div>}
              </TabsContent>
            </Tabs>
            <Dialog open={addingGuide} onOpenChange={setAddingGuide}>
              {/* Dışarı yanlışlıkla tıklamak yazılan metni silmesin. */}
              <DialogContent className="max-h-[92dvh] overflow-x-hidden overflow-y-auto p-5 sm:max-w-4xl" onInteractOutside={e => e.preventDefault()}>
                <DialogTitle className="text-lg font-semibold">Yeni döküman ekle</DialogTitle>
                <DialogDescription>Bölümü seç, başlığını ve açıklamasını yaz.</DialogDescription>
                <GuideForm p={p} inDialog onClose={() => setAddingGuide(false)} />
              </DialogContent>
            </Dialog>
          </>
        )}

        {guide && editingGuide === guide.id && (
          <div className="max-w-3xl">
            <GuideForm key={guide.id} p={p} guide={guide} onClose={() => setEditingGuide(null)} />
          </div>
        )}

        {p.loading && route.startsWith('/rehber/') && <GuideArticleSkeleton />}

        {guide && editingGuide !== guide.id && (
          <article className="max-w-3xl rounded-xl border bg-card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <Button variant="ghost" size="sm" className="-ml-2 text-muted-foreground" onClick={() => go('/nasil-yapilir')}><ArrowLeft /> Tüm rehberler</Button>
              {canEditGuide(guide.author_id, p.person) && (
                <Button variant="outline" size="sm" onClick={() => setEditingGuide(guide.id)}><Pencil /> Düzenle</Button>
              )}
            </div>
            <p className="max-w-[70ch] leading-relaxed whitespace-pre-wrap [overflow-wrap:anywhere]">{guide.body}</p>
            <GuideGallery images={guide.images} loadUrl={p.onGuideImageUrl} />
            <p className="mt-6 text-sm text-muted-foreground">{p.data.profiles.find(u => u.id === guide.author_id)?.name}, {formatDate(guide.created_at)}</p>
          </article>
        )}

        {team && (p.loading ? <TeamSkeleton /> : <Team p={p} go={go} />)}

        {settingsPage && <ThemeSettingsPage key={themeVersion} person={p.person} />}

        {/* key: kullanıcı değişince önceki kullanıcının listesi ekranda kalmasın. */}
        {platforms && <PlatformsPage key={p.person.id} p={p} />}

        {logs && (
          <Panel
            className="max-w-4xl"
            title={p.person.role === 'super_admin' && !p.loading ? `${p.data.logs.length} kayıt` : undefined}
            action={p.person.role === 'super_admin' && p.data.logs.length > 0 ? (
              <ConfirmAction
                destructive
                title="Denetim kayıtları kalıcı olarak silinsin mi?"
                description={`${p.data.logs.length} kayıt veritabanından kalıcı olarak silinecek. Bu işlem geri alınamaz. Yerine yalnızca kimin, ne zaman ve kaç kayıt sildiğini gösteren tek bir kayıt kalır.`}
                confirmLabel="Kalıcı olarak sil"
                onConfirm={() => p.onClearLogs()}
                trigger={
                  <Button variant="outline" size="sm" className="text-destructive" disabled={p.busy}>
                    <Trash2 /> Kayıtları sil
                  </Button>
                }
              />
            ) : undefined}
          >
            {p.loading ? <RowsSkeleton label="Kayıtlar yükleniyor" /> : p.person.role === 'super_admin' ? (
              <ul className="divide-y">
                {p.data.logs.map(l => (
                  <li key={l.id} className="grid gap-1 py-3 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-baseline sm:gap-4">
                    <span className="text-sm font-semibold">{l.action}</span>
                    <span className="min-w-0 text-sm text-muted-foreground [overflow-wrap:anywhere]">{l.details}</span>
                    <span className="text-xs text-muted-foreground">{p.data.profiles.find(u => u.id === l.actor_id)?.name ?? 'Sistem'}, {formatDate(l.created_at)}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-muted-foreground">Bu sayfayı yalnızca süper admin görebilir.</p>}
          </Panel>
        )}

        {!home && !listing && !selected && !guide && !guides && !team && !logs && !notifications && !settingsPage && !platforms && !pending && (
          <EmptyState>Bu sayfa bulunamadı. Üst menüden devam edebilirsin.</EmptyState>
        )}

        <footer className="mt-16 border-t pt-4 text-xs text-muted-foreground">
          {p.demo ? 'Örnek veriler bu tarayıcıya kaydedilir.' : 'İşler ve bildirimler değiştikçe kendiliğinden güncellenir.'}
        </footer>
      </main>

      {p.toast && (
        <div role="status" className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2 rounded-full bg-foreground px-4 py-2.5 text-sm text-background shadow-lg animate-in fade-in slide-in-from-bottom-2">
          <Check className="size-4" /> {p.toast}
        </div>
      )}
      {p.busy && (
        <div className="fixed top-16 right-4 z-50 flex items-center gap-2 rounded-full border bg-card px-3 py-1.5 text-xs text-muted-foreground shadow-sm">
          <LoaderCircle className="size-3.5 animate-spin" /> Kaydediliyor
        </div>
      )}
    </div>
  );
}

function Home({ p, go, unread, noticeRow, events, firstName }: {
  p: Props; go: (path: string) => void; unread: Notice[]; noticeRow: (n: Notice) => React.ReactNode;
  events: { id: string; task_id: string; actor_id: string | null; action: string; details: string; created_at: string }[]; firstName: string;
}) {
  const myOpen = p.data.tasks.filter(t => assigneesOf(t).includes(p.person.id) && !t.archived_at && workflowState(t) !== 'Tamamlandı');
  const stuck = myOpen.filter(t => workflowState(t) === 'Sorun Var').length;
  const sentence = myOpen.length === 0
    ? 'Üzerinde açık iş yok.'
    : `Üzerinde ${myOpen.length} açık iş var${stuck ? `, ${stuck} tanesinde sorun bildirildi` : ''}.`;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="min-w-0">
        <section className="pt-4 pb-10">
          <p className="text-muted-foreground">Hoş geldin, {firstName}.</p>
          {p.loading
            ? <div className="mt-3 grid gap-3" role="status" aria-busy="true"><span className="sr-only">Yükleniyor...</span><Skeleton className="h-11 w-72 max-w-full" /><Skeleton className="h-11 w-48 max-w-full" /></div>
            : <h1 className="mt-2 max-w-[18ch] text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl">{sentence}</h1>}
          <div className="mt-6 flex flex-wrap gap-2">
            <Button size="lg" data-tour="yeni-talep" onClick={() => p.onCreate('Teknik İşlemler')}><Plus /> Yeni talep</Button>
            <Button size="lg" variant="outline" className="bg-card" onClick={() => go('/islerim')}>İşlerimi göster</Button>
          </div>
        </section>

        {unread.length > 0 && (
          <section className="mb-10">
            <div className="mb-2 flex items-baseline justify-between gap-3">
              <h2 className="text-lg font-semibold">Sana gelenler</h2>
              <Button variant="link" size="sm" className="px-0" onClick={() => go('/bildirimler')}>Bütün bildirimler</Button>
            </div>
            <ul className="rounded-xl border bg-card p-1">{unread.slice(0, 3).map(noticeRow)}</ul>
          </section>
        )}

        <section data-tour="bolumler">
          <h2 className="mb-2 text-lg font-semibold">Bölümler</h2>
          <ul className="divide-y border-y">
            {departments.map(({ slug, title, desc, Icon, motion }) => {
              const open = p.data.tasks.filter(t => t.category === paths[slug] && !t.archived_at && workflowState(t) !== 'Tamamlandı').length;
              return (
                <li key={slug} className="group flex flex-wrap items-center gap-4 py-4">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Icon className={cn('size-5', iconMotion, motion)} /></span>
                  <a
                    href={'/alan/' + slug} onClick={e => { e.preventDefault(); go('/alan/' + slug); }}
                    className="min-w-0 flex-1 rounded focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="block font-display text-lg font-semibold hover:underline">{title}</span>
                    <span className="block text-sm text-muted-foreground">{desc}</span>
                  </a>
                  <span className="text-sm text-muted-foreground tabular-nums">{p.loading ? <Skeleton className="inline-block h-4 w-14 align-middle" /> : <><span className="font-semibold text-foreground">{open}</span> açık iş</>}</span>
                  <Button variant="outline" size="sm" className="bg-card" onClick={() => p.onCreate(paths[slug])}><Plus /> Talep aç</Button>
                </li>
              );
            })}
            <li className="group flex flex-wrap items-center gap-4 py-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-secondary text-muted-foreground"><BookOpen className={cn('size-5', iconMotion, 'motion-safe:group-hover:-rotate-12 motion-safe:group-hover:scale-110 motion-safe:group-focus-within:-rotate-12 motion-safe:group-focus-within:scale-110')} /></span>
              <a href="/nasil-yapilir" onClick={e => { e.preventDefault(); go('/nasil-yapilir'); }} className="min-w-0 flex-1 rounded focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <span className="block font-display text-lg font-semibold hover:underline">Nasıl yapılır</span>
                <span className="block text-sm text-muted-foreground">Ekibin yazdığı adım adım rehberler.</span>
              </a>
              <span className="text-sm text-muted-foreground tabular-nums">{p.loading ? <Skeleton className="inline-block h-4 w-14 align-middle" /> : <><span className="font-semibold text-foreground">{p.guides.length}</span> rehber</>}</span>
            </li>
          </ul>
          <Button variant="link" className="mt-3 px-0" onClick={() => go('/talepler')}>Bütün açık talepleri gör</Button>
        </section>
      </div>

      <aside className="lg:pt-4" data-tour="son-adimlar">
        <h2 className="text-lg font-semibold">Ekibin son adımları</h2>
        {p.loading ? <TimelineSkeleton /> : events.length ? (
          <ol className="mt-4 ml-1 border-l border-foreground/15 pl-5">
            {events.slice(0, 12).map(e => (
              <li key={e.id} className="relative pb-4">
                <span className="absolute top-2 -left-[25px] size-2 rounded-full border-2 border-background bg-primary" />
                <button type="button" onClick={() => go('/talep/' + e.task_id)} className="w-full rounded text-left focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                  <span className="block text-xs text-muted-foreground">{e.action}</span>
                  <span className="block text-sm font-medium hover:underline [overflow-wrap:anywhere]">{p.data.tasks.find(t => t.id === e.task_id)?.title ?? e.details}</span>
                  <span className="block text-xs text-muted-foreground">{p.data.profiles.find(u => u.id === e.actor_id)?.name ?? 'Sistem'}, {formatDate(e.created_at)}</span>
                </button>
              </li>
            ))}
          </ol>
        ) : <p className="mt-3 text-sm text-muted-foreground">İlk talep açılınca ekibin adımları burada görünür.</p>}
      </aside>
    </div>
  );
}

function Team({ p, go }: { p: Props; go: (path: string) => void }) {
  const admin = p.person.role === 'super_admin';
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        {admin && <Button onClick={p.onAddUser}><Plus /> Kullanıcı ekle</Button>}
        <Button variant="outline" className="bg-card" onClick={() => p.onPassword(p.person)}>Şifremi değiştir</Button>
        {admin && <Button variant="ghost" className="ml-auto text-muted-foreground" onClick={() => go('/kayitlar')}>Denetim kayıtları</Button>}
      </div>
      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {p.data.profiles.filter(u => !u.deleted_at).map(u => (
          <li key={u.id} className={cn('flex flex-col rounded-xl border bg-card p-5', !u.active && 'bg-card/60')}>
            <div className="flex items-start gap-3">
              <UserAvatar user={u} size="lg" />
              <div className="min-w-0 flex-1">
                <h3 className="truncate text-base font-semibold">{u.name}</h3>
                <p className="text-sm text-muted-foreground">{u.team}</p>
                <p className="truncate text-xs text-muted-foreground">{u.email}</p>
              </div>
              <span className={cn('rounded-md px-1.5 py-px text-[11px] font-semibold', u.active ? 'bg-state-done/12 text-state-done' : 'bg-secondary text-muted-foreground')}>
                {u.active ? 'Aktif' : 'Erişim kapalı'}
              </span>
            </div>
            {admin && u.active && (
              <fieldset className="mt-4 rounded-lg bg-background p-3">
                <legend className="sr-only">Bölüm sorumlulukları</legend>
                <p className="mb-2 text-xs text-muted-foreground">Bu bölümlerin işleri atanabilir:</p>
                <div className="flex flex-wrap gap-x-5 gap-y-2">
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox disabled={p.busy} checked={canAssignCategory(u, 'Teknik İşlemler')} onCheckedChange={c => p.onResponsibilities(u.id, c === true, canAssignCategory(u, 'Grafik İşlemleri'))} />
                    Yazılım destek
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <Checkbox disabled={p.busy} checked={canAssignCategory(u, 'Grafik İşlemleri')} onCheckedChange={c => p.onResponsibilities(u.id, canAssignCategory(u, 'Teknik İşlemler'), c === true)} />
                    Grafik tasarım
                  </label>
                </div>
              </fieldset>
            )}
            {admin && u.role !== 'super_admin' && (
              <div className="mt-4 flex flex-wrap gap-2 border-t pt-3">
                <Button variant="ghost" size="sm" onClick={() => p.onPassword(u)}>Şifre belirle</Button>
                {u.active ? (
                  <ConfirmAction
                    destructive
                    title={`${u.name} kullanıcısının erişimi kapatılsın mı?`}
                    description="Hesap silinmez; açtığı ve üstlendiği işler yerinde kalır. Erişimi istediğin zaman yeniden açabilirsin."
                    confirmLabel="Erişimi kapat"
                    onConfirm={() => p.onActive(u)}
                    trigger={<Button variant="ghost" size="sm" className="ml-auto text-destructive hover:bg-destructive/8 hover:text-destructive" disabled={p.busy}>Erişimi kapat</Button>}
                  />
                ) : (
                  <Button variant="ghost" size="sm" className="ml-auto" disabled={p.busy} onClick={() => p.onActive(u)}>Erişimi yeniden aç</Button>
                )}
                <ConfirmAction
                  destructive
                  title={`${u.name} kalıcı olarak silinsin mi?`}
                  description="Giriş hesabı, adı ve e-postası kalıcı olarak silinir; bir daha giriş yapamaz. Açtığı talepler ve yazdığı yorumlar kalır, adı yerine “Silinmiş kullanıcı” yazar. Üstlendiği açık işler sahipsiz kalır. Bu işlem geri alınamaz; aynı e-postayla yeni hesap açılabilir."
                  confirmLabel="Kalıcı olarak sil"
                  onConfirm={() => p.onDelete(u)}
                  trigger={<Button variant="ghost" size="sm" className="w-full text-destructive hover:bg-destructive/8 hover:text-destructive" disabled={p.busy}>Kalıcı olarak sil</Button>}
                />
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

// guide verilirse düzenleme, verilmezse yeni rehber formudur.
function GuideForm({ p, guide, inDialog, onClose }: { p: Props; guide?: Guide; inDialog?: boolean; onClose: () => void }) {
  // Form açıldığı andaki sürüm saklanır; başkasının sonradan yaptığı değişikliğin üzerine yazılmaz.
  const [original] = useState(guide);
  const [title, setTitle] = useState(guide?.title ?? ''), [body, setBody] = useState(guide?.body ?? '');
  const [category, setCategory] = useState<GuideCategory | ''>(guide ? guideCategory(guide) : '');
  const [kept, setKept] = useState(guide?.images ?? []), [files, setFiles] = useState<File[]>([]);
  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!category) return;
    if (await p.onGuide(title, body, category, { kept, files }, original)) onClose();
  }
  return (
    <form className={cn('grid min-w-0 content-start gap-4', !inDialog && 'rounded-xl border bg-card p-5')} onSubmit={publish}>
      {!inDialog && <h2 className="text-lg font-semibold">Rehberi düzenle</h2>}
      <div className="grid gap-2">
        <Label htmlFor="guide-category">Bölüm</Label>
        <Select required value={category} onValueChange={v => setCategory(v as GuideCategory)}>
          <SelectTrigger id="guide-category" className="w-full"><SelectValue placeholder="Bölüm seç" /></SelectTrigger>
          <SelectContent>{guideCategories.map(name => <SelectItem key={name} value={name}>{name}</SelectItem>)}</SelectContent>
        </Select>
      </div>
      <div className="grid gap-2"><Label htmlFor="guide-title">Başlık</Label><Input id="guide-title" required minLength={3} maxLength={180} value={title} onChange={e => setTitle(e.target.value)} placeholder="Örn. Meta pikseli nasıl kontrol edilir" /></div>
      <div className="grid gap-2"><Label htmlFor="guide-body">Açıklamalar</Label><Textarea id="guide-body" required minLength={10} maxLength={20000} rows={14} className="min-h-[32dvh]" placeholder="Konuyu anlat; gerekiyorsa kodu buraya yapıştır." value={body} onChange={e => setBody(e.target.value)} /></div>
      <GuideImagePicker kept={kept} files={files} disabled={p.busy} onKept={setKept} onFiles={setFiles} />
      {/* Pencere sayfadaki hata kutusunu örttüğü için hata burada da gösterilir. */}
      {inDialog && p.error && <p role="alert" className="text-sm text-destructive">{p.error}</p>}
      <Button type="submit" disabled={p.busy}>{guide ? 'Değişiklikleri kaydet' : 'Yayımla'}</Button>
      <Button type="button" variant="ghost" onClick={onClose}>Vazgeç</Button>
    </form>
  );
}
