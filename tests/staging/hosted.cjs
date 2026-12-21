'use strict';
// Staging-only credentials belong to ordinary synthetic users. Neither the
// workflow nor Playwright ever needs access to a Supabase administrative key.
const {createClient} = require('@supabase/supabase-js');
const {householdDefaults,privateDefaults} = require('../../state.js');
const url = 'https://iqomscjssuzxslttlywo.supabase.co';

async function checked(query) {
  const {data,error} = await query;
  if (error) throw Error('Fixture request failed');
  return data;
}

async function connect(account) {
  if (!/^itb-[a-f0-9-]{36}@example\.invalid$/.test(account.email)) throw Error('Unexpected fixture');
  const client = createClient(url,process.env.ITB_STAGING_PUBLISHABLE_KEY,{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
  const {user} = await checked(client.auth.signInWithPassword({email:account.email,password:account.password}));
  if (user.id !== account.id || user.app_metadata.itb_staging_fixture !== true) throw Error('Wrong staging user');
  return client;
}

const bootstrap = client => checked(client.rpc('itb_bootstrap',{initial_household:householdDefaults()}));

// B starts each run in C's household. If an earlier run stopped after B
// joined A, use an ordinary invitation to move B back. Never reset a household
// owned by anyone outside this exact fixture set.
async function prepare(clients,accounts) {
  const [a,b,c] = clients;
  const [first,second,third] = await Promise.all(clients.map(bootstrap));
  if (first.role !== 'owner' || third.role !== 'owner' || first.household_id === third.household_id)
    throw Error('Invalid staging owners');
  if (second.household_id !== third.household_id) {
    if (second.role !== 'owner' && second.household_id !== first.household_id) throw Error('Unexpected membership');
    const {code} = await checked(c.rpc('itb_create_invite'));
    await checked(b.rpc('itb_join_household',{invite_code:code}));
  }
  for (const [i,client] of clients.entries()) {
    const row = await bootstrap(client);
    if (row.household_id !== (i===0 ? first : third).household_id) throw Error('Unexpected staging household');
    if (row.household.version > 3 || row.wellness.version) throw Error('Cannot reset upgraded data');
    if (row.role==='owner') {
      await checked(client.from('itb_household_state').update({
        data:householdDefaults(),revision:row.household_revision+1
      }).eq('household_id',row.household_id).eq('revision',row.household_revision).select('revision').single());
    }
    await checked(client.from('itb_wellness_state').update({
      data:privateDefaults(),revision:row.wellness_revision+1
    }).eq('user_id',accounts[i].id).eq('revision',row.wellness_revision).select('revision').single());
  }
}

async function withAccounts(test,phase) {
  phase('Check the three dedicated hosted test identities');
  const accounts = JSON.parse(process.env.ITB_STAGING_USERS);
  delete process.env.ITB_STAGING_USERS;
  if (accounts.length !== 3 || new Set(accounts.map(a=>a.id)).size !== 3) throw Error('Invalid fixture set');
  const clients = [];
  try {
    for (const account of accounts) clients.push(await connect(account));
    await prepare(clients,accounts);
    try { await test(accounts); }
    finally {
      await prepare(clients,accounts);
      console.log('Reset synthetic staging records');
    }
  } finally {
    await Promise.all(clients.map(c=>checked(c.auth.signOut({scope:'local'}))));
  }
}
module.exports = {url,withAccounts};
