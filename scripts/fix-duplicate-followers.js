// Supabase-dəki bütün profillərde mövcud duplikat followers/following-ları təmizlə
// İstifadə: node scripts/fix-duplicate-followers.js

import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://wqvtjpxrgqfzspdmxkkx.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6IndxdnRqcHhyZ3FmenNwZG14a2t4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDU3NzMzOTcsImV4cCI6MjA2MTM0OTM5N30.ZZYm-gDMk_rUHSMolmqCwDqk3D_ZBPulHp8dqDZqEI0';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

async function fixDuplicates() {
    console.log('Bütün profillər çəkilir...');
    const { data: profiles, error } = await supabase.from('profiles').select('id, followers, following');
    
    if (error) {
        console.error('Xəta:', error.message);
        return;
    }

    console.log(`${profiles.length} profil tapıldı.`);
    
    let fixedCount = 0;
    
    for (const profile of profiles) {
        const rawFollowers = Array.isArray(profile.followers) ? profile.followers : [];
        const rawFollowing = Array.isArray(profile.following) ? profile.following : [];
        
        const cleanFollowers = [...new Set(rawFollowers.filter(id => typeof id === 'string' && id.length > 0))];
        const cleanFollowing = [...new Set(rawFollowing.filter(id => typeof id === 'string' && id.length > 0))];
        
        const followersChanged = cleanFollowers.length !== rawFollowers.length;
        const followingChanged = cleanFollowing.length !== rawFollowing.length;
        
        if (followersChanged || followingChanged) {
            console.log(`Profil ${profile.id}: followers ${rawFollowers.length}→${cleanFollowers.length}, following ${rawFollowing.length}→${cleanFollowing.length}`);
            
            const { error: updateErr } = await supabase
                .from('profiles')
                .update({ followers: cleanFollowers, following: cleanFollowing })
                .eq('id', profile.id);
            
            if (updateErr) {
                console.error(`  Yeniləmə xətası: ${updateErr.message}`);
            } else {
                fixedCount++;
                console.log(`  ✅ Düzəldildi`);
            }
        }
    }
    
    console.log(`\nBitdi. ${fixedCount} profil düzəldildi.`);
}

fixDuplicates();
