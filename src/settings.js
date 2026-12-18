export async function loadSettings(pool){
 await pool.query('CREATE TABLE IF NOT EXISTS luna_settings (guild_id TEXT PRIMARY KEY, config JSONB NOT NULL)');
 const {rows}=await pool.query('SELECT guild_id, config FROM luna_settings');
 return Object.fromEntries(rows.map(r=>[r.guild_id,r.config]));
}
export async function saveSetting(pool,id,cfg){
 if(!pool)return;
 await pool.query('INSERT INTO luna_settings (guild_id,config) VALUES ($1,$2::jsonb) ON CONFLICT (guild_id) DO UPDATE SET config=EXCLUDED.config',[id,JSON.stringify(cfg)]);
}
export async function database(url){
 if(!url)return null;
 const {Pool}=await import('pg');
 const pool=new Pool({connectionString:url,max:2,connectionTimeoutMillis:10000,query_timeout:12000,enableChannelBinding:true});
 pool.on('error',e=>console.warn('[DB] pool',e.code));
 return pool;
}
