import {SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY} from './config.js';
let client;
export async function getSupabase(){
 if(SUPABASE_PUBLISHABLE_KEY==="YOUR_SUPABASE_PUBLISHABLE_KEY") throw new Error("Add your Supabase Publishable Key in assets/js/config.js first.");
 if(!client){const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');client=createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});}
 return client;
}
