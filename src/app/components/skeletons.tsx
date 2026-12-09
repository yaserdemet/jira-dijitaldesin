import type { ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { Panel } from './screen-kit';

// Ekranlardaki yükleme iskeletleri. Her biri gerçek ekranın yerleşimini taklit eder, böylece veri gelince sayfa zıplamaz.

/** Ekran okuyucuya "yükleniyor" der; görsel iskeletleri sarar. */
function Loading({ label = 'Yükleniyor', className, children }: { label?: string; className?: string; children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite" className={className}>
      <span className="sr-only">{label}...</span>
      {children}
    </div>
  );
}

function CardSkeleton() {
  return (
    <div className="grid gap-2.5 rounded-lg border bg-card p-3.5">
      <Skeleton className="h-4 w-4/5" />
      <Skeleton className="h-3 w-1/3" />
      <div className="mt-1 flex items-center justify-between">
        <Skeleton className="h-5 w-14 rounded-full" />
        <Skeleton className="size-6 rounded-full" />
      </div>
    </div>
  );
}

/** Pano (4 sütun) ya da liste görünümü; durum çubuğu ve arama satırıyla birlikte. */
export function ListingSkeleton({ board }: { board: boolean }) {
  return (
    <Loading label="Talepler yükleniyor">
      <div className="mb-4 flex flex-wrap gap-2">
        {[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-9 w-28" />)}
      </div>
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Skeleton className="h-9 w-full sm:max-w-sm sm:flex-1" />
        <Skeleton className="h-9 w-40" />
      </div>
      {board ? (
        <div className="grid items-start gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[3, 2, 3, 1].map((count, column) => (
            <div key={column} className="grid gap-3 rounded-xl border bg-card/60 p-3">
              <Skeleton className="h-5 w-24" />
              {Array.from({ length: count }, (_, i) => <CardSkeleton key={i} />)}
            </div>
          ))}
        </div>
      ) : (
        <div className="divide-y rounded-xl border bg-card">
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="flex items-center gap-4 px-4 py-3.5">
              <Skeleton className="h-4 w-10" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="hidden h-4 w-24 sm:block" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      )}
    </Loading>
  );
}

/** Talep ayrıntısı: sol tarafta açıklama ve yorumlar, sağda durum paneli. */
export function DetailSkeleton() {
  return (
    <Loading label="Talep yükleniyor" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid content-start gap-4">
        <Panel>
          <div className="grid gap-3">
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-11/12" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </Panel>
        <Panel>
          <div className="grid gap-5">
            {[0, 1].map(i => (
              <div key={i} className="flex gap-3">
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div className="grid flex-1 gap-2">
                  <Skeleton className="h-3 w-40" />
                  <Skeleton className="h-4 w-full" />
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>
      <Panel>
        <div className="grid gap-4">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-full" />
          <Skeleton className="h-9 w-32" />
        </div>
      </Panel>
    </Loading>
  );
}

export function NoticeListSkeleton() {
  return (
    <Loading label="Bildirimler yükleniyor">
      <ul>
        {[0, 1, 2, 3].map(i => (
          <li key={i} className="flex items-start gap-3 px-3 py-3">
            <Skeleton className="mt-1.5 size-2 shrink-0 rounded-full" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </li>
        ))}
      </ul>
    </Loading>
  );
}

export function GuideGridSkeleton() {
  return (
    <Loading label="Rehberler yükleniyor" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map(i => (
        <div key={i} className="grid gap-3 rounded-xl border bg-card p-5">
          <Skeleton className="size-5" />
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
          <Skeleton className="h-3 w-1/2" />
        </div>
      ))}
    </Loading>
  );
}

export function GuideArticleSkeleton() {
  return (
    <Loading label="Rehber yükleniyor" className="max-w-3xl rounded-xl border bg-card p-6">
      <div className="grid gap-3">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-5/6" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    </Loading>
  );
}

export function TeamSkeleton() {
  return (
    <Loading label="Ekip yükleniyor">
      <div className="mb-4 flex flex-wrap gap-2">
        <Skeleton className="h-9 w-36" />
        <Skeleton className="h-9 w-36" />
      </div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map(i => (
          <div key={i} className="flex items-start gap-3 rounded-xl border bg-card p-5">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="grid flex-1 gap-2">
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-3 w-3/4" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          </div>
        ))}
      </div>
    </Loading>
  );
}

/** Denetim kayıtları ve platform listesi gibi satır satır listeler. */
export function RowsSkeleton({ rows = 6, label = 'Liste yükleniyor', className }: { rows?: number; label?: string; className?: string }) {
  return (
    <Loading label={label} className={cn('divide-y', className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="grid gap-2 py-3 sm:grid-cols-[200px_minmax(0,1fr)_auto] sm:items-center sm:gap-4">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </Loading>
  );
}

/** Ana sayfadaki "Ekibin son adımları" listesi. */
export function TimelineSkeleton() {
  return (
    <Loading label="Son adımlar yükleniyor" className="mt-4 ml-1 border-l border-foreground/15 pl-5">
      {[0, 1, 2, 3].map(i => (
        <div key={i} className="grid gap-1.5 pb-4">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-4/5" />
          <Skeleton className="h-3 w-32" />
        </div>
      ))}
    </Loading>
  );
}
