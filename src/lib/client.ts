import { createClient } from '@supabase/supabase-js';
const url=process.env.NEXT_PUBLIC_SUPABASE_URL;
const key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
// Arka plandaki sekmede tarayıcı zamanlayıcıları yavaşlatır ve canlı bağlantı kopar; nabız bu yüzden
// Web Worker'dan atılır. CSP hazır blob: worker'ı engellediği için dosya public/ altında.
export const supabase=url&&key?createClient(url,key,{realtime:{worker:true,workerUrl:'/realtime-worker.js'}}):null;
export const demoAllowed=process.env.NEXT_PUBLIC_DEMO_MODE==='true'&&process.env.NODE_ENV!=='production';
